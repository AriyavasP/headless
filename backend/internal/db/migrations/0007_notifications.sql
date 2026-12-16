CREATE TABLE IF NOT EXISTS rea_notifications (
    id bigserial PRIMARY KEY,
    user_id bigint NOT NULL,
    order_id bigint NOT NULL,
    order_number text NOT NULL,
    type text NOT NULL,
    total_minor bigint NOT NULL,
    tracking_provider text NOT NULL,
    tracking_number text NOT NULL,
    created_at timestamptz NOT NULL DEFAULT now(),
    read_at timestamptz,
    CONSTRAINT rea_notifications_order_id_type_key UNIQUE (order_id, type)
);

CREATE INDEX IF NOT EXISTS rea_notifications_user_id_id_idx ON rea_notifications (user_id, id DESC);
