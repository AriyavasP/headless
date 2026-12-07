-- Links a login at an OAuth/OIDC provider to the WooCommerce customer it belongs to.
-- WooCommerce owns the customer; we only store the reference (wp_user_id), never a copy
-- of their name, address or email.
CREATE TABLE rea_identities (
    id            bigserial PRIMARY KEY,
    provider      text        NOT NULL,            -- google, line, apple, ...
    subject       text        NOT NULL,            -- the provider's stable user id (OIDC "sub")
    wp_user_id    bigint      NOT NULL,            -- WooCommerce customer id
    created_at    timestamptz NOT NULL DEFAULT now(),
    last_login_at timestamptz,
    -- one provider account maps to exactly one customer ...
    CONSTRAINT rea_identities_provider_subject_key UNIQUE (provider, subject),
    -- ... and a customer has at most one account per provider
    CONSTRAINT rea_identities_provider_user_key UNIQUE (provider, wp_user_id)
);

CREATE INDEX rea_identities_wp_user_id_idx ON rea_identities (wp_user_id);
