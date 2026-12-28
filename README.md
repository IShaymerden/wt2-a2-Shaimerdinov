# Ledger · Personal Finance Tracker

Web Technologies 2 · Assignment 3 · Variant 4 · Iskander Shaimerdinov · 253145 · SE-2524

Ledger records income and expenses in their original currencies and saves the KZT value at posting time. The Reports page shows balances, a currency converter and totals by category. The A2 pages and A1 calculator remain available.

![Report and converter](screenshots/finance.png)

## Run with an existing PostgreSQL server

Use Node.js 24+ and PostgreSQL 16+ with pg_trgm available. Create a dedicated empty database owned by the application user. The owner needs permission to create tables, the extension and temporary test schemas. If necessary, have the database administrator install pg_trgm first.

1. Run `npm install` including development dependencies.
2. Copy `.env.example` to `.env`. Replace DATABASE_URL with your database URL. Encode special characters in the password. The open exchange endpoint needs no API key.
3. Run `npm run db:setup`. Two node-pg-migrate migrations run db/schema.sql and db/seed.sql once. The ledger_migrations table tracks applied versions. Repeating setup preserves existing data. Add a new migration for future schema changes.
4. Run `npm start` and open [Ledger](http://localhost:3003). For automatic restarts use `npm run dev`.
5. Run `npm test` against this development database. The integration suite uses a randomly named schema, runs its own seed and removes only that schema. Provider failure tests use simulated responses.

### Optional Windows demo

With PostgreSQL 18 installed locally and no .env, run `npm install` and `npm run local`. This creates an isolated .ledger-db directory and a local .env with a generated password. It binds PostgreSQL to 127.0.0.1 on port 55443. Set PG_BIN to the PostgreSQL bin folder for a custom installation. Run the same command to restart the demo. Ctrl+C stops Node. Stop the demo database separately with pg_ctl stop -D pointing to LEDGER_PGDATA. Never commit .env or database files.

## Data model

```mermaid
erDiagram
  accounts ||--o{ transactions : records
  categories ||--o{ transactions : classifies
  transactions ||--o{ receipts : documents
  accounts {
    uuid id PK
    text name UK
    numeric balance_kzt
    timestamptz created_at
  }
  categories {
    uuid id PK
    text name UK
    text kind
    timestamptz created_at
  }
  transactions {
    uuid id PK
    uuid account_id FK
    uuid category_id FK
    numeric amount
    text type
    date date
    text currency
    varchar note
    numeric amount_kzt
    varchar reference UK
    timestamptz created_at
    timestamptz updated_at
  }
  receipts {
    uuid id PK
    uuid transaction_id FK
    varchar reference UK
    timestamptz created_at
  }
  api_cache {
    text key PK
    jsonb payload
    timestamptz fetched_at
  }
```

Each account and each category has a 1:N relationship to transactions. Transactions implement the M:N relationship between accounts and categories. A pair can recur because a user may buy groceries many times. Optional bank references prevent duplicate imports. A receipt is an extra supporting record with a unique reference. ON DELETE RESTRICT keeps accounts and categories with history, and preserves transactions with receipts. Each foreign key has an index. A trigram index supports substring searches on notes. The seed contains 5 accounts, 10 categories, 12 transactions and 5 receipts. Opening balances are 500,000 KZT before sample activity. Seed exchange values are illustrative.

## Architecture

The pg driver exposes PostgreSQL joins, row locks and transaction boundaries directly. One shared pool serves the application. SIGINT and SIGTERM close the HTTP server and the pool. All user values use parameters. A fixed map selects ORDER BY columns and a two-way choice selects direction.

The repository now performs search, pagination and persistence in SQL. The service still validates compatible types and categories, and requests a conversion for foreign currency. The A2 controller was extended for JSON metadata, Location, 201, PUT and 204. The existing EJS forms gained an account and optional bank reference. The detail view shows related records and the historical KZT amount. The calculator remains unchanged.

## API routes

| Method | Path | Successful response |
|---|---|---|
| GET | /api/transactions | 200 with data and meta.page, meta.limit, meta.total |
| GET | /api/transactions/:id | 200 with accountDetails, categoryDetails and receipts from one joined query |
| POST | /api/transactions | 201 with created record and Location |
| PUT | /api/transactions/:id | 200 with the replacement record |
| DELETE | /api/transactions/:id | 204 with no body |
| GET | /api/transactions/:id/receipts | 200 array |
| POST | /api/transactions/:id/receipts | 201 with receipt, body {"reference":"RC-100"} |
| GET | /api/accounts | 200 account list with balances |
| GET | /api/categories | 200 category list with kind |
| GET | /api/reports/categories?from=2026-12-01&to=2026-12-31 | 200 category totals, inclusive optional dates |
| GET | /api/external/rates?q=USD&amount=10 | 200 conversion, amount defaults to 1 |
| GET | /api/calculate | 200 deposit result with A1 parameters |

HTML routes include /, /about, /finance, /calculator and /transactions with new, detail, edit and delete actions. Successful forms redirect with 303.

Search with q, filter by type (expense or income), sort by date, amount, category or createdAt and choose order asc or desc. Pagination starts at page 1. The API defaults to 10 rows, HTML to 8, maximum 50. Amount sorting compares the original amounts. Reports use KZT.

Example transaction for POST or PUT with Content-Type application/json

```json
{"amount":3500,"currency":"KZT","type":"expense","category":"Dining","account":"Main","date":"2026-12-15","note":"Dinner","reference":"BANK-104"}
```

Use names returned by the lookup routes. Account defaults to Main. Omitting the note clears it and omitting the reference releases it. Invalid fields, bad UUIDs, failed CHECK constraints and unknown input references return 400. Missing UUIDs return 404. Duplicate references, incompatible categories and deleting a linked record return 409. Raw PostgreSQL errors stay in the server log.

## Atomic balance updates

The repository checks out one client, starts BEGIN, locks the affected accounts with SELECT FOR UPDATE in ID order, inserts the transaction, then updates the balance. A negative balance violates no_overdraft and triggers ROLLBACK. Otherwise COMMIT makes both writes visible. Edits reverse the old impact and apply the new one. Deletion reverses the original impact. An unchanged amount and currency retain the historical KZT value.

To demonstrate rollback, submit a Dining expense greater than the balance of Cash using a unique note. The API returns 400. Search for the note and check /api/accounts. Neither table has changed. The integration test also queries the database after the failed write.

## Category report

The INNER JOIN includes categories with matching entries. Grouping by type separates income and spending even for Other. Monetary totals are decimal strings to preserve precision.

```sql
SELECT c.name AS category,t.type,COUNT(*)::int AS count,
       SUM(t.amount_kzt)::text AS "totalKzt"
FROM transactions t JOIN categories c ON c.id=t.category_id
WHERE ($1::date IS NULL OR t.date >= $1)
  AND ($2::date IS NULL OR t.date <= $2)
GROUP BY c.name,t.type
ORDER BY SUM(t.amount_kzt) DESC,c.name,t.type;
```

## Exchange rates

services/exchange.client.js calls [ExchangeRate-API](https://www.exchangerate-api.com/) from the server with a five-second timeout. EXCHANGE_BASE_URL is the server-side prefix. Only the currency code is sent to the provider. The response contains currency, rateKzt, amount, amountKzt and cache. PostgreSQL computes and rounds the converted amount to two places. KZT is local. Errors map to 400 for input, 404 for missing rates, 502 for invalid responses or upstream failures and 504 for timeouts.

Successful rates are cached for ten minutes in memory and in api_cache. Try a fresh currency twice. The cache field changes from miss to memory. After a restart within the same window, postgres indicates a persistent hit. A different amount reuses the rate.

## Postman

Import both JSON files from postman and select Ledger local. Start the regular app on 3003 and, in a second terminal, run `npm run demo:failure`. This starts a separate instance on 3103 with an unreachable upstream URL for the 502 test. Adjust baseUrl and failureUrl if needed. Run the collection in order on a seeded development database with internet access. It creates a unique bank reference, stores itemId and removes the temporary purchase. It also attaches a new demonstration receipt to the first seed purchase on each run. The linked purchase remains protected.

[Transaction details](screenshots/transaction-a3.png) · [AI usage](AI_USAGE.md)
