CREATE TABLE IF NOT EXISTS rea_wishlist (
    wp_user_id bigint NOT NULL,
    product_id bigint NOT NULL,
    created_at timestamptz NOT NULL DEFAULT now(),
    PRIMARY KEY (wp_user_id, product_id)
);
