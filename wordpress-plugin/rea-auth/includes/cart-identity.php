<?php
/**
 * Member identity for headless Store API cart requests.
 *
 * Trust model: the headless backend shares REA_AUTH_SECRET and signs the member
 * id, and this identity is accepted only on Store API requests with a valid
 * guest Cart-Token, so website sessions and saved carts are never used.
 */

defined( 'ABSPATH' ) || exit;

/**
 * Return the signed-in member ID for a trusted Store API cart request.
 *
 * @return int Member ID or 0 when the request is not a trusted member cart request.
 */
function rea_cart_identity_user_id(): int {
	static $checking = false;
	if ( $checking ) {
		return 0;
	}
	$checking = true;

	try {
		$is_store_api = false;
		if ( isset( $_SERVER['REQUEST_URI'] ) && is_string( $_SERVER['REQUEST_URI'] ) ) {
			$path = wp_parse_url( wp_unslash( $_SERVER['REQUEST_URI'] ), PHP_URL_PATH );
			if ( is_string( $path ) && false !== strpos( $path, '/' . rest_get_url_prefix() . '/wc/store/' ) ) {
				$is_store_api = true;
			}
		}

		if ( ! $is_store_api && isset( $_GET['rest_route'] ) && is_string( $_GET['rest_route'] ) ) {
			if ( 0 === strpos( wp_unslash( $_GET['rest_route'] ), '/wc/store/' ) ) {
				$is_store_api = true;
			}
		}

		if ( ! $is_store_api ) {
			return 0;
		}

		if ( ! defined( 'REA_AUTH_SECRET' ) ) {
			return 0;
		}

		$secret = constant( 'REA_AUTH_SECRET' );
		if ( ! is_string( $secret ) || '' === $secret ) {
			return 0;
		}

		$provided_secret = isset( $_SERVER['HTTP_X_REA_SECRET'] ) && is_string( $_SERVER['HTTP_X_REA_SECRET'] )
			? wp_unslash( $_SERVER['HTTP_X_REA_SECRET'] )
			: '';
		if ( '' === $provided_secret || ! hash_equals( $secret, $provided_secret ) ) {
			return 0;
		}

		$customer_header = isset( $_SERVER['HTTP_X_REA_CUSTOMER'] ) && is_string( $_SERVER['HTTP_X_REA_CUSTOMER'] )
			? $_SERVER['HTTP_X_REA_CUSTOMER']
			: '';
		if ( 1 !== preg_match( '/^[1-9][0-9]{0,18}$/', $customer_header ) ) {
			return 0;
		}

		$cart_token = isset( $_SERVER['HTTP_CART_TOKEN'] ) && is_string( $_SERVER['HTTP_CART_TOKEN'] )
			? $_SERVER['HTTP_CART_TOKEN']
			: '';
		if ( '' === $cart_token ) {
			return 0;
		}

		if ( ! class_exists( 'Automattic\\WooCommerce\\StoreApi\\Utilities\\CartTokenUtils' ) ) {
			return 0;
		}

		if ( ! \Automattic\WooCommerce\StoreApi\Utilities\CartTokenUtils::validate_cart_token( $cart_token ) ) {
			return 0;
		}

		$payload = \Automattic\WooCommerce\StoreApi\Utilities\CartTokenUtils::get_cart_token_payload( $cart_token );
		if ( ! is_array( $payload )
			|| ! isset( $payload['user_id'] )
			|| ! is_string( $payload['user_id'] )
			|| 0 !== strpos( $payload['user_id'], 't_' ) ) {
			return 0;
		}

		$user_id = (int) $customer_header;
		if ( $user_id <= 0 ) {
			return 0;
		}

		$user = get_userdata( $user_id );
		if ( ! $user || user_can( $user, 'manage_woocommerce' ) || user_can( $user, 'manage_options' ) ) {
			return 0;
		}

		return $user_id;
	} finally {
		$checking = false;
	}
}

/**
 * Use the trusted member ID for the current request when present.
 *
 * @param int|false $user_id Current user ID from earlier filters.
 * @return int|false
 */
function rea_cart_identity_determine_current_user( $user_id ) {
	$member_id = rea_cart_identity_user_id();
	if ( $member_id > 0 ) {
		return $member_id;
	}

	return $user_id;
}
add_filter( 'determine_current_user', 'rea_cart_identity_determine_current_user', 30 );

/**
 * Disable the persistent cart for trusted headless member cart requests.
 *
 * @param bool $enabled Whether the persistent cart is enabled.
 * @return bool
 */
function rea_cart_identity_persistent_cart_enabled( $enabled ) {
	// The headless cart must not merge with or overwrite the cart the member saved on the website.
	if ( rea_cart_identity_user_id() > 0 ) {
		return false;
	}

	return $enabled;
}
add_filter( 'woocommerce_persistent_cart_enabled', 'rea_cart_identity_persistent_cart_enabled' );
