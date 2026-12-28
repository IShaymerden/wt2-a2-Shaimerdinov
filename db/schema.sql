CREATE TABLE accounts (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 name text NOT NULL UNIQUE CHECK (btrim(name)<>''),
 balance_kzt numeric(22,2) NOT NULL DEFAULT 0 CONSTRAINT no_overdraft CHECK(balance_kzt>=0),
 created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE categories (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 name text NOT NULL UNIQUE,
 kind text NOT NULL CHECK (kind IN ('income','expense','both')),
 created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE transactions (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 account_id uuid NOT NULL REFERENCES accounts(id) ON DELETE RESTRICT,
 category_id uuid NOT NULL REFERENCES categories(id) ON DELETE RESTRICT,
 amount numeric(14,2) NOT NULL CHECK (amount>0),
 type text NOT NULL CHECK (type IN ('income','expense')),
 date date NOT NULL CHECK (date<=CURRENT_DATE),
 currency text NOT NULL CHECK (currency ~ '^[A-Z]{3}$'),
 note varchar(200) NOT NULL DEFAULT '',
 amount_kzt numeric(22,2) NOT NULL CHECK (amount_kzt>0),
 reference varchar(80) UNIQUE,
 created_at timestamptz NOT NULL DEFAULT now(),
 updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE receipts (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 transaction_id uuid NOT NULL REFERENCES transactions(id) ON DELETE RESTRICT,
 reference varchar(80) NOT NULL UNIQUE CHECK (btrim(reference)<>''),
 created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX transactions_account ON transactions(account_id);
CREATE INDEX transactions_category ON transactions(category_id);
CREATE INDEX transactions_date ON transactions(date DESC,id);
CREATE INDEX receipts_transaction ON receipts(transaction_id);
CREATE EXTENSION IF NOT EXISTS pg_trgm;
CREATE INDEX transactions_search ON transactions USING gin(note gin_trgm_ops);
CREATE TABLE api_cache (
 key text PRIMARY KEY,
 payload jsonb NOT NULL,
 fetched_at timestamptz NOT NULL DEFAULT now()
);
