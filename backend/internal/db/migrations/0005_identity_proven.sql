-- Existing identities are proven; unverified provider signups can set email_proven to false.
ALTER TABLE rea_identities ADD COLUMN IF NOT EXISTS email_proven boolean NOT NULL DEFAULT true;
CREATE INDEX IF NOT EXISTS rea_sessions_wp_user_id_idx ON rea_sessions (wp_user_id);
