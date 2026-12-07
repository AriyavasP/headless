-- Sessions store only a SHA-256 hash of the bearer token (no personal data).
CREATE TABLE rea_sessions (
    token_hash bytea PRIMARY KEY,
    wp_user_id bigint NOT NULL,
    created_at timestamptz NOT NULL DEFAULT now(),
    expires_at timestamptz NOT NULL
);

CREATE INDEX rea_sessions_expires_at_idx ON rea_sessions (expires_at);
