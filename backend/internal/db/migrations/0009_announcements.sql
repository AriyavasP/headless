CREATE TABLE rea_announcements (
    id bigserial PRIMARY KEY,
    idempotency_key text,
    type text NOT NULL,
    title text NOT NULL,
    body text NOT NULL DEFAULT '',
    href text NOT NULL DEFAULT '',
    coupon_code text NOT NULL DEFAULT '',
    severity text NOT NULL DEFAULT '',
    audience_user_id bigint,
    expires_at timestamptz,
    created_at timestamptz NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX rea_announcements_idem_key ON rea_announcements (idempotency_key) WHERE idempotency_key IS NOT NULL;

ALTER TABLE rea_notifications
    ALTER COLUMN order_id DROP NOT NULL,
    ALTER COLUMN order_number DROP NOT NULL;

ALTER TABLE rea_notifications
    ADD COLUMN announcement_id bigint REFERENCES rea_announcements(id) ON DELETE CASCADE,
    ADD COLUMN title text NOT NULL DEFAULT '',
    ADD COLUMN body text NOT NULL DEFAULT '',
    ADD COLUMN href text NOT NULL DEFAULT '',
    ADD COLUMN coupon_code text NOT NULL DEFAULT '',
    ADD COLUMN severity text NOT NULL DEFAULT '',
    ADD COLUMN expires_at timestamptz;

CREATE UNIQUE INDEX rea_notifications_announcement_user_key ON rea_notifications (announcement_id, user_id) WHERE announcement_id IS NOT NULL;
