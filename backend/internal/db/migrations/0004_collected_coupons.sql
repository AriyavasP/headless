CREATE TABLE IF NOT EXISTS rea_collected_coupons (
    wp_user_id bigint NOT NULL,
    code text NOT NULL,
    created_at timestamptz NOT NULL DEFAULT now(),
    PRIMARY KEY (wp_user_id, code)
);
