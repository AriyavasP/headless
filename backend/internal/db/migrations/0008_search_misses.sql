CREATE TABLE search_misses (
    term text PRIMARY KEY,
    hits bigint NOT NULL DEFAULT 1,
    last_seen timestamptz NOT NULL DEFAULT now()
);
