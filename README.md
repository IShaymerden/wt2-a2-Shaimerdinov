# Ledger · Personal Finance Tracker

Web Technologies 2 · Assignment 2 · Variant 4  
Iskander Shaimerdinov · 253145 · SE-2524

Ledger tracks income and expenses in their original currencies. The deposit calculator projects savings with monthly top-ups and optional compound interest.

## Run locally

Use Node.js 24 LTS or newer with npm. From the project directory run

    npm ci
    npm test
    npm start

Open [localhost:3000](http://localhost:3000). Use `npm run dev` for automatic restarts. The server reads PORT and defaults to 3000. No database or API key is needed.

## HTML pages

| Method | URL | Result |
| --- | --- | --- |
| GET | / | Home and navigation |
| GET | /about | Student and domain |
| GET | /transactions | Searchable list, 400 on invalid filters |
| GET | /transactions/new | Empty form |
| POST | /transactions | Create and redirect to details with 303 |
| GET | /transactions/:id | Details or 404 |
| GET | /transactions/:id/edit | Filled form or 404 |
| POST | /transactions/:id | Update and redirect with 303 or return 404 |
| POST | /transactions/:id/delete | Browser confirmation, 303 to list or 404 |
| GET | /calculator | A1 form and monthly schedule, 400 on invalid input |

Create and edit return the submitted form with field messages on 400 or 409.

## Read-only JSON

| Method | URL | Result |
| --- | --- | --- |
| GET | /api/transactions | Array of transactions or 400 |
| GET | /api/transactions/:id | Transaction or 404 with error and message |
| GET | /api/calculate | A1 input, result and calculatedAt or 400 |

Try [filtered expenses](http://localhost:3000/transactions?q=market&type=expense&sort=amount&order=desc&page=1&limit=5) or [a deposit projection](http://localhost:3000/api/calculate?initialAmount=100000&monthlyTopUp=10000&annualRate=12&months=12&capitalization=monthly).

Both lists search note, category, type, currency and date with case-insensitive `q`. Filter by `type` (income or expense). Sort by date, amount, category or createdAt with asc or desc. Amount sorting compares the recorded numbers without currency conversion. The default is newest date first. Pages start at 1 and limit accepts 1–100. HTML shows eight per page. JSON returns all matches unless pagination is requested.

## Business rule and storage

Amount must be positive with up to two decimal places. Dates cannot exceed the server's local date. Supported ISO currency codes come from Node's Intl API. Notes can contain up to 200 characters.

The transaction service checks the type and category together. Salary, Freelance and Gift require income. Groceries, Dining, Transport, Housing, Education and Health require expense. Other allows either. For example, submitting Salary with expense returns 409 and keeps the form values.

Routers select middleware and controllers. HTML and JSON share controllers and services. Only the repository accesses data/transactions.json. It queues writes in a single Node process and replaces the file after writing a temporary copy. The initial file contains 12 sample records. Run one server process per file.

## Verification

The original six A1 tests exercise lib/calculator.js. Eleven additional tests use node:test and Supertest with a temporary data file. They cover API responses, invalid requests, filtering, pagination, concurrent writes, CRUD, conflicts and escaping.

For a browser check, create an expense with category Dining and enter `<script>alert(1)</script>` in Note. The details view prints the literal text. No dialog opens. EJS escapes user data with `<%= %>`.

## Screenshots

### Filtered transactions
![Expenses ordered by amount](screenshots/list.png)

### Invalid amount
![Form with a server error and retained values](screenshots/errors.png)

### Transaction details
![Housing expense](screenshots/details.png)

### Missing page
![404 page](screenshots/404.png)

### Escaped note
![Script displayed as plain text](screenshots/escape.png)

[Mobile transaction list](screenshots/mobile.png)
