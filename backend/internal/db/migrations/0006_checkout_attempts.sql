CREATE TABLE IF NOT EXISTS rea_checkout_attempts (
    session text PRIMARY KEY,
    holder text NOT NULL DEFAULT '',
    lease_until timestamptz NOT NULL,
    fingerprint text NOT NULL DEFAULT '',
    response bytea,
    completed_at timestamptz
);
