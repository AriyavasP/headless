<?php
/**
 * Plugin Name: API Gateway (GO)
 * Description: Connects WooCommerce to the API Gateway (GO): trusted login, registration and lookup endpoints, public coupons, and storefront settings.
 * Version: 1.10.0
 * Requires PHP: 7.4
 * Author: Mind Edge Innovation
 * License: GPL-2.0-or-later
 * Text Domain: rea-auth
 */

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

require_once __DIR__ . '/includes/landing-description.php';
require_once __DIR__ . '/includes/notifications.php';
require_once __DIR__ . '/includes/bank-accounts.php';
require_once __DIR__ . '/includes/product-video.php';
require_once __DIR__ . '/includes/guest-email.php';
require_once __DIR__ . '/includes/marketing-consent.php';
require_once __DIR__ . '/includes/popup.php';
require_once __DIR__ . '/includes/backoffice.php';
require_once __DIR__ . '/includes/backoffice-monthly.php';
require_once __DIR__ . '/includes/announcements.php';
require_once __DIR__ . '/includes/promotions.php';
require_once __DIR__ . '/includes/cart-identity.php';
require_once __DIR__ . '/includes/member-coupons.php';

/**
 * REST controller for trusted backend authentication.
 */
final class REA_Auth {

	const REST_NAMESPACE          = 'rea/v1';
	const MAX_PASSWORD_LENGTH     = 256;
	const SECRET_HEADER           = 'x-rea-secret';
	const REDEEM_OPTION           = 'rea_redeem_min_amount';
	const REDEEM_DEFAULT          = 2000;
	const OMISE_GATEWAY_ID        = 'rea_omise';
	const OMISE_CHARGE_META_KEY   = '_rea_omise_charge_id';
	const MAX_ORDER_KEY_LENGTH    = 128;
	const MAX_CHARGE_ID_LENGTH    = 69;
	const MAX_OUTCOME_LENGTH      = 16;
	const MAX_AMOUNT_MINOR        = 1000000000000;
	const MAX_PAYMENT_BODY_SIZE   = 4096;
	const MAX_PAYMENT_BODY_FIELDS = 8;

	/**
	 * Register hooks.
	 *
	 * @return void
	 */
	public static function init() {
		add_action( 'rest_api_init', array( __CLASS__, 'register_routes' ) );
		// The placeholder gateway must be registered after WooCommerce has loaded.
		add_action( 'plugins_loaded', 'rea_auth_register_omise_gateway', 20 );
		// WooCommerce > Settings > General gets the threshold field; WooCommerce saves it by its id.
		add_filter( 'woocommerce_general_settings', array( __CLASS__, 'add_settings_fields' ) );
		// The 1577shop theme reads this filter, so the old storefront and the new one use one number.
		add_filter( 'woocommerce_admin_settings_sanitize_option_' . self::REDEEM_OPTION, array( __CLASS__, 'sanitize_redeem_min_amount' ) );
		add_filter( 'glozin_child_marketing_bar_min_amount', array( __CLASS__, 'redeem_min_amount' ) );
		// After Omise's off-site flow, keep the customer on the headless storefront.
		add_filter( 'woocommerce_get_return_url', array( __CLASS__, 'frontend_return_url' ), 20, 2 );
		add_filter( 'woocommerce_get_checkout_order_received_url', array( __CLASS__, 'frontend_return_url' ), 20, 2 );
		add_filter( 'woocommerce_get_checkout_url', array( __CLASS__, 'frontend_checkout_url' ), 20 );
	}

	/**
	 * Validated storefront base URL without a trailing slash.
	 *
	 * @return string Base URL or empty string when it is not configured or invalid.
	 */
	private static function frontend_base_url(): string {
		if ( ! defined( 'REA_FRONTEND_URL' ) ) {
			return '';
		}

		$base = constant( 'REA_FRONTEND_URL' );
		if ( ! is_string( $base ) || '' === trim( $base ) ) {
			return '';
		}

		$base   = trim( $base );
		$scheme = wp_parse_url( $base, PHP_URL_SCHEME );
		if ( ! is_string( $scheme ) || ! in_array( strtolower( $scheme ), array( 'http', 'https' ), true ) ) {
			return '';
		}

		// wp_http_validate_url() is not used: it rejects localhost and non-standard ports, which the dev storefront needs.
		$host = wp_parse_url( $base, PHP_URL_HOST );
		if ( ! is_string( $host ) || '' === $host ) {
			return '';
		}

		return untrailingslashit( esc_url_raw( $base ) );
	}

	/**
	 * Send Omise orders to the headless storefront success page.
	 *
	 * @param string   $url   WooCommerce return URL.
	 * @param WC_Order $order Order object.
	 * @return string
	 */
	public static function frontend_return_url( $url, $order ) {
		$base = self::frontend_base_url();
		if ( '' === $base || ! $order instanceof WC_Order ) {
			return $url;
		}

		$payment_method = $order->get_payment_method();
		if ( 'omise_promptpay' === $payment_method || 0 !== strpos( $payment_method, 'omise' ) ) {
			return $url;
		}

		return $base . '/checkout/success/?order=' . (int) $order->get_id() . '&key=' . rawurlencode( $order->get_order_key() ) . '&pm=' . rawurlencode( $order->get_payment_method() );
	}

	/**
	 * Send failed Omise payments back to the headless checkout.
	 *
	 * @param string $url WooCommerce checkout URL.
	 * @return string
	 */
	public static function frontend_checkout_url( $url ) {
		$base = self::frontend_base_url();
		if ( '' === $base || ! self::is_omise_callback() ) {
			return $url;
		}

		return $base . '/checkout/';
	}

	/**
	 * Check whether the current request is an Omise callback.
	 *
	 * @return bool
	 */
	private static function is_omise_callback() {
		// Omise uses several callback endpoints: omise_callback, omise_mobilebanking_callback, omise_installment_callback and so on.
		$endpoint = '';
		if ( isset( $_GET['wc-api'] ) ) {
			$endpoint = sanitize_text_field( wp_unslash( $_GET['wc-api'] ) );
		} elseif ( function_exists( 'get_query_var' ) ) {
			$endpoint = (string) get_query_var( 'wc-api' );
		}

		return 1 === preg_match( '/^omise[a-z0-9_]*_callback$/', $endpoint ) || 'omise_callback' === $endpoint;
	}

	/**
	 * Add the redeem threshold field to WooCommerce > Settings > General.
	 *
	 * @param array $settings Existing fields.
	 * @return array
	 */
	public static function add_settings_fields( $settings ) {
		$settings[] = array(
			'title'             => 'API Gateway (GO)',
			'type'              => 'title',
			'id'                => 'rea_settings_section',
			'desc'              => 'Settings used by the headless storefront.',
		);
		$settings[] = array(
			'title'             => 'Redeem threshold (THB)',
			'desc'              => 'The cart (without redeem products, after coupons) must reach this amount to buy redeem products.',
			'desc_tip'          => true,
			'id'                => self::REDEEM_OPTION,
			'type'              => 'number',
			'default'           => (string) self::REDEEM_DEFAULT,
			'css'               => 'width:120px;',
			'custom_attributes' => array(
				'min'  => '0',
				'step' => '1',
			),
		);
		$settings[] = array(
			'type' => 'sectionend',
			'id'   => 'rea_settings_section',
		);
		return $settings;
	}

	/**
	 * Keep only a finite, non-negative number when the owner saves the setting.
	 *
	 * @param mixed $value Submitted value.
	 * @return float
	 */
	public static function sanitize_redeem_min_amount( $value ) {
		$number = is_numeric( $value ) ? (float) $value : NAN;
		return ( is_finite( $number ) && $number >= 0 ) ? $number : (float) self::REDEEM_DEFAULT;
	}

	/**
	 * The configured redeem threshold in baht (falls back to the default for empty or invalid values).
	 *
	 * @param mixed $fallback Ignored; present so this can be used as a filter callback.
	 * @return float
	 */
	public static function redeem_min_amount( $fallback = null ) {
		$value = get_option( self::REDEEM_OPTION, '' );
		if ( is_numeric( $value ) ) {
			$number = (float) $value;
			if ( is_finite( $number ) && $number >= 0 ) {
				return $number;
			}
		}
		return (float) self::REDEEM_DEFAULT;
	}

	/**
	 * Handle GET /settings: public, non-secret values the storefront needs.
	 *
	 * @return WP_REST_Response
	 */
	public static function handle_settings() {
		return new WP_REST_Response( array(
				'redeemMinAmount' => self::redeem_min_amount(),
				'bankAccounts'    => rea_public_bank_accounts(),
				'popup'           => rea_public_popup(),
			),
			200
		);
	}

	/**
	 * Register REST routes.
	 *
	 * @return void
	 */
	public static function register_routes() {
		register_rest_route(
			self::REST_NAMESPACE,
			'/login',
			array(
				'methods'             => 'POST',
				'callback'            => array( __CLASS__, 'handle_login' ),
				'permission_callback' => array( __CLASS__, 'permission_callback' ),
			)
		);

		register_rest_route(
			self::REST_NAMESPACE,
			'/register',
			array(
				'methods'             => 'POST',
				'callback'            => array( __CLASS__, 'handle_register' ),
				'permission_callback' => array( __CLASS__, 'permission_callback' ),
			)
		);

		register_rest_route(
			self::REST_NAMESPACE,
			'/signup',
			array(
				'methods'             => 'POST',
				'callback'            => array( __CLASS__, 'handle_signup' ),
				'permission_callback' => array( __CLASS__, 'permission_callback' ),
			)
		);

		register_rest_route(
			self::REST_NAMESPACE,
			'/signup/complete',
			array(
				'methods'             => 'POST',
				'callback'            => array( __CLASS__, 'handle_signup_complete' ),
				'permission_callback' => array( __CLASS__, 'permission_callback' ),
			)
		);

		register_rest_route(
			self::REST_NAMESPACE,
			'/lookup',
			array(
				'methods'             => 'POST',
				'callback'            => array( __CLASS__, 'handle_lookup' ),
				'permission_callback' => array( __CLASS__, 'permission_callback' ),
			)
		);

		// Public on purpose: the same data (codes included) the live shop already prints for every visitor, and the cart needs a code to apply a coupon.
		register_rest_route(
			self::REST_NAMESPACE,
			'/coupons',
			array(
				'methods'             => 'GET',
				'callback'            => array( __CLASS__, 'handle_coupons' ),
				'permission_callback' => '__return_true',
			)
		);

		register_rest_route(
			self::REST_NAMESPACE,
			'/settings',
			array(
				'methods'             => 'GET',
				'callback'            => array( __CLASS__, 'handle_settings' ),
				'permission_callback' => '__return_true',
			)
		);

		register_rest_route(
			self::REST_NAMESPACE,
			'/users/(?P<id>\d+)',
			array(
				'methods'             => 'GET',
				'callback'            => array( __CLASS__, 'handle_get_user' ),
				'permission_callback' => array( __CLASS__, 'permission_callback' ),
			)
		);

		register_rest_route(
			self::REST_NAMESPACE,
			'/orders/(?P<id>\d+)',
			array(
				'methods'             => 'GET',
				'callback'            => array( __CLASS__, 'handle_get_order' ),
				'permission_callback' => array( __CLASS__, 'permission_callback' ),
			)
		);

		register_rest_route(
			self::REST_NAMESPACE,
			'/orders/(?P<id>\d+)/payment',
			array(
				'methods'             => 'POST',
				'callback'            => array( __CLASS__, 'handle_order_payment' ),
				'permission_callback' => array( __CLASS__, 'permission_callback' ),
			)
		);

		// Customer account routes.
		register_rest_route(
			self::REST_NAMESPACE,
			'/customers/(?P<id>\d+)/orders',
			array(
				'methods'             => 'GET',
				'callback'            => array( __CLASS__, 'handle_customer_orders' ),
				'permission_callback' => array( __CLASS__, 'permission_callback' ),
			)
		);

		register_rest_route(
			self::REST_NAMESPACE,
			'/customers/(?P<id>\d+)/orders/(?P<order_id>\d+)',
			array(
				'methods'             => 'GET',
				'callback'            => array( __CLASS__, 'handle_customer_order' ),
				'permission_callback' => array( __CLASS__, 'permission_callback' ),
			)
		);

		register_rest_route(
			self::REST_NAMESPACE,
			'/customers/(?P<id>\d+)/addresses',
			array(
				'methods'             => 'GET',
				'callback'            => array( __CLASS__, 'handle_customer_addresses' ),
				'permission_callback' => array( __CLASS__, 'permission_callback' ),
			)
		);

		register_rest_route(
			self::REST_NAMESPACE,
			'/customers/(?P<id>\d+)/addresses',
			array(
				'methods'             => 'PUT',
				'callback'            => array( __CLASS__, 'handle_customer_address_update' ),
				'permission_callback' => array( __CLASS__, 'permission_callback' ),
			)
		);

		register_rest_route(
			self::REST_NAMESPACE,
			'/customers/(?P<id>\d+)/profile',
			array(
				'methods'             => 'GET',
				'callback'            => array( __CLASS__, 'handle_customer_profile' ),
				'permission_callback' => array( __CLASS__, 'permission_callback' ),
			)
		);

		register_rest_route(
			self::REST_NAMESPACE,
			'/customers/(?P<id>\d+)/profile',
			array(
				'methods'             => 'PUT',
				'callback'            => array( __CLASS__, 'handle_customer_profile_update' ),
				'permission_callback' => array( __CLASS__, 'permission_callback' ),
			)
		);
	}

	/**
	 * Shared permission callback for all routes.
	 *
	 * @param WP_REST_Request $request Request object.
	 * @return true|WP_Error
	 */
	public static function permission_callback( WP_REST_Request $request ) {
		if ( ! defined( 'REA_AUTH_SECRET' ) ) {
			return self::forbidden();
		}

		$expected = constant( 'REA_AUTH_SECRET' );

		if ( ! is_string( $expected ) || '' === $expected ) {
			return self::forbidden();
		}

		if ( function_exists( 'wp_get_environment_type' ) && 'production' === wp_get_environment_type() && ! is_ssl() ) {
			return self::forbidden();
		}

		$provided = $request->get_header( self::SECRET_HEADER );

		if ( ! is_string( $provided ) || '' === $provided || ! hash_equals( $expected, $provided ) ) {
			return self::forbidden();
		}

		return true;
	}

	/**
	 * Handle GET /coupons: published coupons that are not expired, not used up and not restricted to
	 * specific emails (the same "global" definition the 1577shop theme uses). Includes the code.
	 *
	 * @return WP_REST_Response
	 */
	public static function handle_coupons() {
		if ( ! class_exists( 'WC_Coupon' ) ) {
			return new WP_REST_Response( array( 'items' => array() ), 200 );
		}

		$ids = get_posts(
			array(
				'post_type'      => 'shop_coupon',
				'post_status'    => 'publish',
				'posts_per_page' => 200,
				'no_found_rows'  => true,
				'fields'         => 'ids',
				'orderby'        => 'date',
				'order'          => 'DESC',
				'meta_query'     => array(
					'relation' => 'AND',
					array(
						'relation' => 'OR',
						array(
							'key'     => 'date_expires',
							'compare' => 'NOT EXISTS',
						),
						array(
							'key'     => 'date_expires',
							'value'   => '',
							'compare' => '=',
						),
						array(
							'key'     => 'date_expires',
							'value'   => '0',
							'compare' => '=',
						),
						array(
							'key'     => 'date_expires',
							'value'   => time(),
							'compare' => '>',
							'type'    => 'NUMERIC',
						),
					),
					array(
						'relation' => 'OR',
						array(
							'key'     => 'customer_email',
							'compare' => 'NOT EXISTS',
						),
						array(
							'key'     => 'customer_email',
							'value'   => '',
							'compare' => '=',
						),
						array(
							'key'     => 'customer_email',
							'value'   => 'a:0:{}',
							'compare' => '=',
						),
					),
				),
			)
		);

		$now   = time();
		$items = array();

		foreach ( $ids as $id ) {
			$coupon = new WC_Coupon( $id );

			if ( count( array_filter( (array) $coupon->get_email_restrictions() ) ) > 0 ) {
				continue;
			}

			$expires = $coupon->get_date_expires();
			if ( $expires && $expires->getTimestamp() < $now ) {
				continue;
			}

			$limit = (int) $coupon->get_usage_limit();
			if ( $limit > 0 && (int) $coupon->get_usage_count() >= $limit ) {
				continue;
			}

			$name = $coupon->get_meta( 'coupon_name' );
			if ( ! is_string( $name ) || '' === $name ) {
				$name = (string) $coupon->get_description();
			}
			if ( '' === $name ) {
				$name = (string) $coupon->get_code();
			}

			$items[] = array(
				'id'           => (int) $id,
				'code'         => (string) $coupon->get_code(),
				'name'         => $name,
				'discountType' => (string) $coupon->get_discount_type(),
				'amount'       => (float) $coupon->get_amount(),
				'minSpend'     => (float) $coupon->get_minimum_amount(),
				'expiresAt'    => $expires ? gmdate( 'c', $expires->getTimestamp() ) : null,
			);

			if ( count( $items ) >= 30 ) {
				break;
			}
		}

		$response = new WP_REST_Response( array( 'items' => $items ), 200 );
		$response->header( 'Cache-Control', 'public, max-age=60' );
		return $response;
	}

	/**
	 * Handle POST /login.
	 *
	 * @param WP_REST_Request $request Request object.
	 * @return WP_REST_Response|WP_Error
	 */
	public static function handle_login( WP_REST_Request $request ) {
		$email    = self::validate_email( $request->get_param( 'email' ) );
		$password = $request->get_param( 'password' );

		if ( '' === $email || ! self::is_valid_password( $password ) ) {
			return self::invalid_credentials();
		}

		$user = wp_authenticate( $email, $password );

		if ( is_wp_error( $user ) || ! $user instanceof WP_User ) {
			return self::invalid_credentials();
		}

		if ( self::is_elevated_user( $user ) ) {
			return self::invalid_credentials();
		}

		if ( strcasecmp( (string) $user->user_email, $email ) !== 0 ) {
			return self::invalid_credentials();
		}

		return new WP_REST_Response(
			array(
				'id'           => (int) $user->ID,
				'display_name' => (string) $user->display_name,
			),
			200
		);
	}

	/**
	 * Handle POST /register.
	 *
	 * @param WP_REST_Request $request Request object.
	 * @return WP_REST_Response|WP_Error
	 */
	public static function handle_register( WP_REST_Request $request ) {
		if ( ! function_exists( 'wc_create_new_customer' ) ) {
			return new WP_Error( 'rea_server_error', 'server_error', array( 'status' => 500 ) );
		}

		$email    = self::validate_email( $request->get_param( 'email' ) );
		$password = $request->get_param( 'password' );

		if ( '' === $email || ! self::is_valid_password( $password ) ) {
			return self::register_failed();
		}

		$email_verified = false;
		if ( $request->has_param( 'email_verified' ) ) {
			$email_verified = $request->get_param( 'email_verified' );
			if ( ! is_bool( $email_verified ) ) {
				return self::register_failed();
			}
		}

		$existing = get_user_by( 'email', $email );

		if ( $existing instanceof WP_User && self::is_elevated_user( $existing ) ) {
			return self::register_failed();
		}

		// The 1577shop theme verifies email on user_register, then redirects and exits.
		// Suspend it so this REST request can return JSON instead of dying with a 302.
		$email_verification_hooks = self::remove_email_verification_hooks();

		try {
			$user_id = wc_create_new_customer( $email, '', $password );
		} catch ( Throwable $e ) {
			return self::register_failed();
		} finally {
			self::restore_email_verification_hooks( $email_verification_hooks );
		}

		if ( is_wp_error( $user_id ) || (int) $user_id <= 0 ) {
			return self::register_failed();
		}

		$user = get_user_by( 'id', (int) $user_id );

		if ( ! $user instanceof WP_User || self::is_elevated_user( $user ) ) {
			return self::register_failed();
		}

		if ( true === $email_verified ) {
			update_user_meta( (int) $user_id, 'wc_email_verified', 1 );
		}

		return new WP_REST_Response(
			array(
				'id'           => (int) $user->ID,
				'display_name' => (string) $user->display_name,
			),
			200
		);
	}

	/**
	 * Handle POST /signup.
	 *
	 * @param WP_REST_Request $request Request object.
	 * @return WP_REST_Response|WP_Error
	 */
	public static function handle_signup( WP_REST_Request $request ) {
		$email = self::validate_email( $request->get_param( 'email' ) );

		if ( '' === $email ) {
			return self::register_failed();
		}

		$cooldown_key = 'rea_signup_' . md5( strtolower( $email ) );
		if ( false !== get_transient( $cooldown_key ) ) {
			return self::signup_sent();
		}

		$user = get_user_by( 'email', $email );

		if ( $user instanceof WP_User ) {
			if ( self::is_elevated_user( $user ) ) {
				return self::signup_sent();
			}

			$is_pending = metadata_exists( 'user', (int) $user->ID, 'rea_signup_pending' )
				|| '0' === (string) get_user_meta( (int) $user->ID, 'wc_email_verified', true );

			if ( ! $is_pending ) {
				return self::signup_sent();
			}
		} else {
			if ( ! function_exists( 'wc_create_new_customer' ) ) {
				return self::signup_sent();
			}

			$user = self::create_signup_customer( $email );
			if ( ! $user instanceof WP_User ) {
				return self::signup_sent();
			}
		}

		set_transient( $cooldown_key, 1, 60 );

		try {
			self::send_signup_link( $user );
		} catch ( Throwable $e ) {
			// A valid signup request must not expose account or mail state.
		}

		return self::signup_sent();
	}

	/**
	 * Handle POST /signup/complete.
	 *
	 * @param WP_REST_Request $request Request object.
	 * @return WP_REST_Response|WP_Error
	 */
	public static function handle_signup_complete( WP_REST_Request $request ) {
		$id       = $request->get_param( 'id' );
		$token    = $request->get_param( 'token' );
		$password = $request->get_param( 'password' );

		if ( ! is_int( $id ) || $id <= 0 || ! is_string( $token )
			|| 1 !== preg_match( '/^[a-f0-9]{40}$/D', $token )
			|| ! self::is_valid_password( $password ) ) {
			return self::signup_invalid_request();
		}

		$user = get_user_by( 'id', $id );

		if ( ! $user instanceof WP_User || self::is_elevated_user( $user ) ) {
			return self::signup_invalid_token();
		}

		$user_id    = (int) $user->ID;
		$is_pending = metadata_exists( 'user', $user_id, 'rea_signup_pending' )
			|| '0' === (string) get_user_meta( $user_id, 'wc_email_verified', true );

		if ( ! $is_pending ) {
			return self::signup_invalid_token();
		}

		$fail_key = 'rea_signup_fail_' . $user_id;
		$attempts = (int) get_transient( $fail_key );

		if ( $attempts >= 10 ) {
			return self::signup_invalid_token();
		}

		$stored_token = get_user_meta( $user_id, 'rea_signup_token', true );
		$expires      = get_user_meta( $user_id, 'rea_signup_expires', true );

		if ( ! metadata_exists( 'user', $user_id, 'rea_signup_token' )
			|| ! is_string( $stored_token ) || '' === $stored_token
			|| ! is_numeric( $expires ) || (int) $expires <= time()
			|| ! hash_equals( $stored_token, hash( 'sha256', $token ) ) ) {
			self::record_signup_failure( $user_id );
			return self::signup_invalid_token();
		}

		wp_set_password( $password, $user_id );
		update_user_meta( $user_id, 'wc_email_verified', 1 );
		delete_user_meta( $user_id, 'rea_signup_token' );
		delete_user_meta( $user_id, 'rea_signup_expires' );
		delete_user_meta( $user_id, 'rea_signup_pending' );
		update_user_meta( $user_id, 'wc_force_set_pass', 0 );
		delete_user_meta( $user_id, 'wc_verification_token' );
		delete_user_meta( $user_id, 'wc_verification_token_expiration' );
		delete_transient( $fail_key );

		return new WP_REST_Response(
			array(
				'id'           => $user_id,
				'display_name' => (string) $user->display_name,
			),
			200
		);
	}

	/**
	 * Handle POST /lookup.
	 *
	 * @param WP_REST_Request $request Request object.
	 * @return WP_REST_Response
	 */
	public static function handle_lookup( WP_REST_Request $request ) {
		$email = self::validate_email( $request->get_param( 'email' ) );

		if ( '' === $email ) {
			return new WP_REST_Response(
				array(
					'id'                => null,
					'auto_link_allowed' => false,
				),
				200
			);
		}

		$user = get_user_by( 'email', $email );

		if ( ! $user instanceof WP_User ) {
			return new WP_REST_Response(
				array(
					'id'                => null,
					'auto_link_allowed' => false,
				),
				200
			);
		}

		return new WP_REST_Response(
			array(
				'id'                => (int) $user->ID,
				'auto_link_allowed' => self::is_auto_link_allowed( $user ),
			),
			200
		);
	}

	/**
	 * Handle GET /users/(?P<id>\d+).
	 *
	 * @param WP_REST_Request $request Request object.
	 * @return WP_REST_Response|WP_Error
	 */
	public static function handle_get_user( WP_REST_Request $request ) {
		$user_id = (int) $request->get_param( 'id' );
		$user    = $user_id > 0 ? get_user_by( 'id', $user_id ) : false;

		if ( ! $user instanceof WP_User || self::is_elevated_user( $user ) ) {
			return new WP_Error( 'rea_not_found', 'not_found', array( 'status' => 404 ) );
		}

		return new WP_REST_Response(
			array(
				'display_name' => (string) $user->display_name,
			),
			200
		);
	}

	/**
	 * Handle GET /orders/(?P<id>\d+).
	 *
	 * @param WP_REST_Request $request Request object.
	 * @return WP_REST_Response
	 */
	public static function handle_get_order( WP_REST_Request $request ) {
		$order = self::find_order( $request->get_param( 'id' ), $request->get_param( 'order_key' ) );

		if ( ! $order instanceof WC_Order ) {
			return self::order_not_found();
		}

		$charge_id = $order->get_meta( self::OMISE_CHARGE_META_KEY, true );
		if ( ! is_string( $charge_id ) ) {
			$charge_id = '';
		}

		$date_created = $order->get_date_created();
		$items        = array();
		$subtotal     = 0.0;

		foreach ( $order->get_items() as $item ) {
			$subtotal += (float) $item->get_subtotal();

			$product  = $item->get_product();
			$image_id = $product ? (int) $product->get_image_id() : 0;
			$image    = $image_id > 0 ? wp_get_attachment_image_url( $image_id, 'thumbnail' ) : '';

			$items[] = array(
				'name'        => (string) $item->get_name(),
				'quantity'    => (int) $item->get_quantity(),
				'total_minor' => self::money_minor( $item->get_total() ),
				'image'       => (string) $image,
			);
		}

		$shipping_title = '';
		foreach ( $order->get_items( 'shipping' ) as $shipping_item ) {
			$shipping_title = (string) $shipping_item->get_name();
			break;
		}

		$billing = self::order_billing_party( $order );

		return new WP_REST_Response(
			array(
				'id'             => (int) $order->get_id(),
				'number'         => (string) $order->get_order_number(),
				'status'         => self::order_status( $order ),
				'payment_method' => (string) $order->get_payment_method(),
				'currency'       => (string) $order->get_currency(),
				'total_minor'    => self::order_total_minor( $order ),
				'charge_id'      => $charge_id,
				'detail'         => array(
					'date'            => $date_created ? (string) wp_date( 'c', $date_created->getTimestamp(), new DateTimeZone( 'Asia/Bangkok' ) ) : '',
					'items'           => $items,
					'subtotal_minor'  => self::money_minor( $subtotal ),
					'discount_minor'  => self::money_minor( $order->get_total_discount() ),
					'shipping_minor'  => self::money_minor( $order->get_shipping_total() ),
					'shipping_title'  => $shipping_title,
					'billing'         => $billing,
					'shipping'        => self::order_shipping_party( $order, $billing ),
				),
			),
			200
		);
	}

	/**
	 * Handle POST /orders/(?P<id>\d+)/payment.
	 *
	 * @param WP_REST_Request $request Request object.
	 * @return WP_REST_Response
	 */
	public static function handle_order_payment( WP_REST_Request $request ) {
		$body = self::payment_body( $request );

		if ( null === $body ) {
			return self::invalid_request();
		}

		$order_key = array_key_exists( 'order_key', $body ) ? $body['order_key'] : null;
		$order     = self::find_order( $request->get_param( 'id' ), $order_key );

		if ( ! $order instanceof WC_Order ) {
			return self::order_not_found();
		}

		$outcome = array_key_exists( 'outcome', $body ) ? $body['outcome'] : null;
		if ( ! self::is_valid_outcome( $outcome ) ) {
			return self::invalid_request();
		}

		$has_charge_id = array_key_exists( 'charge_id', $body );
		$charge_id     = $has_charge_id ? $body['charge_id'] : null;
		if ( $has_charge_id && ! self::is_valid_charge_id( $charge_id ) ) {
			return self::invalid_request();
		}

		$has_amount_minor = array_key_exists( 'amount_minor', $body );
		$amount_minor     = $has_amount_minor ? $body['amount_minor'] : null;
		if ( $has_amount_minor && ! self::is_valid_amount_minor( $amount_minor ) ) {
			return self::invalid_request();
		}

		if ( 'paid' === $outcome && ! $has_amount_minor ) {
			return self::invalid_request();
		}

		$stored_charge_id = $order->get_meta( self::OMISE_CHARGE_META_KEY, true );
		if ( ! is_string( $stored_charge_id ) ) {
			$stored_charge_id = '';
		}

		if ( $has_charge_id && 'paid' === $outcome && '' !== $stored_charge_id && $stored_charge_id !== $charge_id ) {
			return self::api_error( 'charge_mismatch', 409 );
		}

		if ( 'paid' === $outcome && self::order_total_minor( $order ) !== $amount_minor ) {
			return self::api_error( 'amount_mismatch', 409 );
		}

		$effective_charge_id = $has_charge_id ? $charge_id : $stored_charge_id;
		$order_changed       = false;

		if ( $has_charge_id && $stored_charge_id !== $charge_id ) {
			$order->update_meta_data( self::OMISE_CHARGE_META_KEY, $charge_id );
			$order_changed = true;
		}

		$payment_method = (string) $order->get_payment_method();
		if ( '' === $payment_method || self::OMISE_GATEWAY_ID === $payment_method ) {
			if ( self::OMISE_GATEWAY_ID !== $payment_method || 'Omise' !== (string) $order->get_payment_method_title() ) {
				$order->set_payment_method( self::OMISE_GATEWAY_ID );
				$order->set_payment_method_title( 'Omise' );
				$order_changed = true;
			}
		}

		if ( $order_changed ) {
			$order->save();
		}

		if ( 'pending' === $outcome ) {
			if ( '' !== $effective_charge_id ) {
				$note = sprintf( 'Omise charge %s pending.', $effective_charge_id );
			} else {
				$note = 'Omise payment pending via the API Gateway (GO).';
			}
			$order->add_order_note( $note );
		} elseif ( 'paid' === $outcome ) {
			$status = self::order_status( $order );
			if ( in_array( $status, array( 'pending', 'on-hold', 'failed' ), true ) ) {
				$order->payment_complete( $effective_charge_id );
			}
			$order->add_order_note( sprintf( 'Omise charge %s paid.', $effective_charge_id ) );
		} elseif ( 'failed' === $outcome ) {
			$status = self::order_status( $order );
			if ( in_array( $status, array( 'pending', 'on-hold' ), true ) ) {
				$order->update_status( 'failed', sprintf( 'Omise charge %s failed.', $effective_charge_id ) );
			}
		}

		return new WP_REST_Response(
			array(
				'id'     => (int) $order->get_id(),
				'status' => self::order_status( $order ),
			),
			200
		);
	}

	/**
	 * Handle GET /customers/(?P<id>\d+)/orders.
	 *
	 * @param WP_REST_Request $request Request object.
	 * @return WP_REST_Response|WP_Error
	 */
	public static function handle_customer_orders( WP_REST_Request $request ) {
		$user = self::get_customer( $request->get_param( 'id' ) );
		if ( is_wp_error( $user ) ) {
			return $user;
		}

		$page     = max( 1, (int) $request->get_param( 'page' ) );
		$per_page = max( 1, min( 100, (int) $request->get_param( 'per_page' ) ) );
		if ( $per_page <= 0 ) {
			$per_page = 10;
		}
		if ( $page <= 0 ) {
			$page = 1;
		}

		$statuses = array_keys( wc_get_order_statuses() );
		$statuses = array_filter(
			$statuses,
			static function ( $status ) {
				return ! in_array( $status, array( 'trash', 'checkout-draft' ), true );
			}
		);

		$orders = wc_get_orders(
			array(
				'customer_id' => (int) $user->ID,
				'paginate'    => true,
				'limit'       => $per_page,
				'paged'       => $page,
				'orderby'     => 'date',
				'order'       => 'DESC',
				'status'      => $statuses,
			)
		);

		$items = array();
		foreach ( $orders->orders as $order ) {
			$date = $order->get_date_created();
			$items[] = array(
				'id'           => (int) $order->get_id(),
				'number'       => (string) $order->get_order_number(),
				'date'         => $date ? wp_date( 'c', $date->getTimestamp(), new DateTimeZone( 'Asia/Bangkok' ) ) : '',
				'status'       => self::order_status( $order ),
				'status_label' => wc_get_order_status_name( $order->get_status() ),
				'item_count'   => (int) $order->get_item_count(),
				'total_minor'  => self::order_total_minor( $order ),
				'currency'     => (string) $order->get_currency(),
			);
		}

		return new WP_REST_Response(
			array(
				'items'       => $items,
				'total'       => (int) $orders->total,
				'total_pages' => (int) $orders->max_num_pages,
			),
			200
		);
	}

	/**
	 * Handle GET /customers/(?P<id>\d+)/orders/(?P<order_id>\d+).
	 *
	 * @param WP_REST_Request $request Request object.
	 * @return WP_REST_Response|WP_Error
	 */
	public static function handle_customer_order( WP_REST_Request $request ) {
		$user = self::get_customer( $request->get_param( 'id' ) );
		if ( is_wp_error( $user ) ) {
			return $user;
		}

		$order_id = (int) $request->get_param( 'order_id' );
		$order    = wc_get_order( $order_id );

		if ( ! $order instanceof WC_Order || (int) $order->get_customer_id() !== (int) $user->ID ) {
			return new WP_Error( 'rea_not_found', 'not_found', array( 'status' => 404 ) );
		}

		$date  = $order->get_date_created();
		$lines = array();
		foreach ( $order->get_items() as $item ) {
			$product  = $item->get_product();
			$image_id = $product ? (int) $product->get_image_id() : 0;
			$image    = $image_id > 0 ? wp_get_attachment_image_url( $image_id, 'thumbnail' ) : null;

			$lines[] = array(
				'name'        => (string) $item->get_name(),
				'quantity'    => (int) $item->get_quantity(),
				'total_minor' => self::money_minor( $item->get_total() ),
				'image'       => $image,
			);
		}

		$billing  = self::format_order_address( $order, 'billing' );
		$shipping = self::format_order_address( $order, 'shipping' );

		return new WP_REST_Response(
			array(
				'id'                   => (int) $order->get_id(),
				'number'               => (string) $order->get_order_number(),
				'date'                 => $date ? wp_date( 'c', $date->getTimestamp(), new DateTimeZone( 'Asia/Bangkok' ) ) : '',
				'status'               => self::order_status( $order ),
				'status_label'         => wc_get_order_status_name( $order->get_status() ),
				'item_count'           => (int) $order->get_item_count(),
				'total_minor'          => self::order_total_minor( $order ),
				'currency'             => (string) $order->get_currency(),
				'lines'                => $lines,
				'billing'              => $billing,
				'shipping'             => $shipping,
				'payment_method_title' => (string) $order->get_payment_method_title(),
				'pay_key'              => ( 'pending' === self::order_status( $order ) && self::OMISE_GATEWAY_ID === (string) $order->get_payment_method() && '' !== (string) $order->get_meta( self::OMISE_CHARGE_META_KEY, true ) ) ? $order->get_order_key() : null,
			),
			200
		);
	}

	/**
	 * Handle GET /customers/(?P<id>\d+)/addresses.
	 *
	 * @param WP_REST_Request $request Request object.
	 * @return WP_REST_Response|WP_Error
	 */
	public static function handle_customer_addresses( WP_REST_Request $request ) {
		$user = self::get_customer( $request->get_param( 'id' ) );
		if ( is_wp_error( $user ) ) {
			return $user;
		}

		return new WP_REST_Response(
			array(
				'billing'  => self::format_customer_address( $user->ID, 'billing' ),
				'shipping' => self::format_customer_address( $user->ID, 'shipping' ),
			),
			200
		);
	}

	/**
	 * Handle PUT /customers/(?P<id>\d+)/addresses.
	 *
	 * @param WP_REST_Request $request Request object.
	 * @return WP_REST_Response|WP_Error
	 */
	public static function handle_customer_address_update( WP_REST_Request $request ) {
		$user = self::get_customer( $request->get_param( 'id' ) );
		if ( is_wp_error( $user ) ) {
			return $user;
		}

		$kind = $request->get_param( 'kind' );
		if ( ! in_array( $kind, array( 'billing', 'shipping' ), true ) ) {
			return new WP_Error( 'rea_invalid', 'invalid', array( 'status' => 422, 'field' => 'kind' ) );
		}

		$address = $request->get_param( 'address' );
		if ( ! is_array( $address ) ) {
			return new WP_Error( 'rea_invalid', 'invalid', array( 'status' => 422, 'field' => 'address' ) );
		}

		$error_field = self::validate_address( $address, $kind );
		if ( null !== $error_field ) {
			return new WP_Error( 'rea_invalid', 'invalid', array( 'status' => 422, 'field' => $error_field ) );
		}

		self::save_customer_address( $user->ID, $kind, $address );

		$billing  = self::format_customer_address( $user->ID, 'billing' );
		$shipping = self::format_customer_address( $user->ID, 'shipping' );

		return new WP_REST_Response(
			array(
				'billing'  => $billing,
				'shipping' => $shipping,
			),
			200
		);
	}

	/**
	 * Handle GET /customers/(?P<id>\d+)/profile.
	 *
	 * @param WP_REST_Request $request Request object.
	 * @return WP_REST_Response|WP_Error
	 */
	public static function handle_customer_profile( WP_REST_Request $request ) {
		$user = self::get_customer( $request->get_param( 'id' ) );
		if ( is_wp_error( $user ) ) {
			return $user;
		}

		$birth_date = get_user_meta( $user->ID, 'rea_birth_date', true );
		if ( ! is_string( $birth_date ) || '' === $birth_date ) {
			$birth_date = null;
		}

		return new WP_REST_Response(
			array(
				'first_name'   => (string) $user->first_name,
				'last_name'    => (string) $user->last_name,
				'display_name' => (string) $user->display_name,
				'email'        => (string) $user->user_email,
				'birth_date'   => $birth_date,
			),
			200
		);
	}

	/**
	 * Handle PUT /customers/(?P<id>\d+)/profile.
	 *
	 * @param WP_REST_Request $request Request object.
	 * @return WP_REST_Response|WP_Error
	 */
	public static function handle_customer_profile_update( WP_REST_Request $request ) {
		$user = self::get_customer( $request->get_param( 'id' ) );
		if ( is_wp_error( $user ) ) {
			return $user;
		}

		$first_name       = $request->get_param( 'first_name' );
		$last_name        = $request->get_param( 'last_name' );
		$display_name     = $request->get_param( 'display_name' );
		$email            = self::validate_email( $request->get_param( 'email' ) );
		$birth_date       = $request->get_param( 'birth_date' );
		$current_password = $request->get_param( 'current_password' );
		$new_password     = $request->get_param( 'new_password' );

		if ( ! is_string( $first_name ) || '' === trim( $first_name ) ) {
			return self::invalid_field( 'first_name' );
		}
		if ( ! is_string( $last_name ) || '' === trim( $last_name ) ) {
			return self::invalid_field( 'last_name' );
		}
		if ( ! is_string( $display_name ) || '' === trim( $display_name ) ) {
			return self::invalid_field( 'display_name' );
		}
		if ( '' === $email ) {
			return self::invalid_field( 'email' );
		}

		$existing_email_user = get_user_by( 'email', $email );
		if ( $existing_email_user instanceof WP_User && (int) $existing_email_user->ID !== (int) $user->ID ) {
			return new WP_Error( 'rea_email_taken', 'email_taken', array( 'status' => 409 ) );
		}

		if ( null !== $birth_date && '' !== $birth_date ) {
			if ( ! is_string( $birth_date ) || 1 !== preg_match( '/^\d{4}-\d{2}-\d{2}$/D', $birth_date ) ) {
				return self::invalid_field( 'birth_date' );
			}

			$date_parts = explode( '-', $birth_date );
			$year       = (int) $date_parts[0];
			$month      = (int) $date_parts[1];
			$day        = (int) $date_parts[2];

			if ( $year < 1900 || ! checkdate( $month, $day, $year ) || $birth_date > current_time( 'Y-m-d' ) ) {
				return self::invalid_field( 'birth_date' );
			}
		}

		if ( null !== $new_password && '' !== $new_password ) {
			if ( ! is_string( $current_password ) || '' === $current_password || ! wp_check_password( $current_password, $user->user_pass, $user->ID ) ) {
				return new WP_Error( 'rea_wrong_password', 'wrong_password', array( 'status' => 403 ) );
			}
			if ( ! self::is_valid_password( $new_password ) ) {
				return self::invalid_field( 'new_password' );
			}
			wp_set_password( $new_password, $user->ID );
		}

		wp_update_user(
			array(
				'ID'           => $user->ID,
				'first_name'   => $first_name,
				'last_name'    => $last_name,
				'display_name' => $display_name,
				'user_email'   => $email,
			)
		);

		if ( null === $birth_date || '' === $birth_date ) {
			delete_user_meta( $user->ID, 'rea_birth_date' );
		} else {
			update_user_meta( $user->ID, 'rea_birth_date', $birth_date );

			$existing_month = get_user_meta( $user->ID, 'month_of_birth', true );
			$birth_month    = (int) substr( $birth_date, 5, 2 );
			if ( empty( $existing_month ) && $birth_month >= 1 && $birth_month <= 12 ) {
				update_user_meta( $user->ID, 'month_of_birth', $birth_month );
			}
		}

		$updated_user = get_user_by( 'id', $user->ID );
		$birth_date   = get_user_meta( $user->ID, 'rea_birth_date', true );
		if ( ! is_string( $birth_date ) || '' === $birth_date ) {
			$birth_date = null;
		}

		return new WP_REST_Response(
			array(
				'first_name'   => (string) $updated_user->first_name,
				'last_name'    => (string) $updated_user->last_name,
				'display_name' => (string) $updated_user->display_name,
				'email'        => (string) $updated_user->user_email,
				'birth_date'   => $birth_date,
			),
			200
		);
	}

	/**
	 * Get a non-elevated customer by ID or a 404 error.
	 *
	 * @param mixed $id User ID.
	 * @return WP_User|WP_Error
	 */
	private static function get_customer( $id ) {
		$user_id = (int) $id;
		$user    = $user_id > 0 ? get_user_by( 'id', $user_id ) : false;

		if ( ! $user instanceof WP_User || self::is_elevated_user( $user ) ) {
			return new WP_Error( 'rea_not_found', 'not_found', array( 'status' => 404 ) );
		}

		return $user;
	}

	/**
	 * Format a customer address as the API address shape.
	 *
	 * @param int    $user_id User ID.
	 * @param string $kind    'billing' or 'shipping'.
	 * @return array
	 */
	private static function format_customer_address( $user_id, $kind ) {
		$prefix  = 'billing' === $kind ? 'billing_' : 'shipping_';
		$country = get_user_meta( $user_id, $prefix . 'country', true );
		if ( ! is_string( $country ) || '' === $country ) {
			$country = 'TH';
		}
		$state_code  = get_user_meta( $user_id, $prefix . 'state', true );
		$state_label = self::state_code_to_label( $country, $state_code );

		return array(
			'first_name' => (string) get_user_meta( $user_id, $prefix . 'first_name', true ),
			'last_name'  => (string) get_user_meta( $user_id, $prefix . 'last_name', true ),
			'address_1'  => (string) get_user_meta( $user_id, $prefix . 'address_1', true ),
			'address_2'  => (string) get_user_meta( $user_id, $prefix . 'address_2', true ),
			'city'       => (string) get_user_meta( $user_id, $prefix . 'city', true ),
			'state'      => $state_label,
			'postcode'   => (string) get_user_meta( $user_id, $prefix . 'postcode', true ),
			'phone'      => (string) get_user_meta( $user_id, $prefix . 'phone', true ),
			'email'      => (string) get_user_meta( $user_id, $prefix . 'email', true ),
		);
	}

	/**
	 * Format an order address as the API address shape.
	 *
	 * @param WC_Order $order Order object.
	 * @param string   $kind  'billing' or 'shipping'.
	 * @return array
	 */
	private static function format_order_address( $order, $kind ) {
		$getter = 'billing' === $kind ? 'get_billing_' : 'get_shipping_';
		$country = $order->{$getter . 'country'}();
		$state_code = $order->{$getter . 'state'}();
		$state_label = self::state_code_to_label( $country, $state_code );

		$phone = '';
		$email = '';
		if ( 'shipping' === $kind ) {
			$phone = method_exists( $order, 'get_shipping_phone' ) ? (string) $order->get_shipping_phone() : '';
			$email = method_exists( $order, 'get_shipping_email' ) ? (string) $order->get_shipping_email() : '';
		} else {
			$phone = (string) $order->get_billing_phone();
			$email = (string) $order->get_billing_email();
		}

		return array(
			'first_name' => (string) $order->{$getter . 'first_name'}(),
			'last_name'  => (string) $order->{$getter . 'last_name'}(),
			'address_1'  => (string) $order->{$getter . 'address_1'}(),
			'address_2'  => (string) $order->{$getter . 'address_2'}(),
			'city'       => (string) $order->{$getter . 'city'}(),
			'state'      => $state_label,
			'postcode'   => (string) $order->{$getter . 'postcode'}(),
			'phone'      => $phone,
			'email'      => $email,
		);
	}

	/**
	 * Validate an address array for the given kind.
	 *
	 * @param array  $address Address data.
	 * @param string $kind    'billing' or 'shipping'.
	 * @return string|null Error field name or null when valid.
	 */
	private static function validate_address( $address, $kind ) {
		$required = array( 'first_name', 'last_name', 'address_1', 'city', 'state', 'postcode' );
		if ( 'billing' === $kind ) {
			$required[] = 'phone';
			$required[] = 'email';
		}

		foreach ( $required as $field ) {
			if ( ! isset( $address[ $field ] ) || ! is_string( $address[ $field ] ) || '' === trim( $address[ $field ] ) ) {
				return $field;
			}
		}

		if ( 'billing' === $kind && '' === self::validate_email( $address['email'] ) ) {
			return 'email';
		}

		if ( ! preg_match( '/^\d{5}$/', $address['postcode'] ) ) {
			return 'postcode';
		}

		return null;
	}

	/**
	 * Save a customer address.
	 *
	 * @param int    $user_id User ID.
	 * @param string $kind    'billing' or 'shipping'.
	 * @param array  $address Address data.
	 * @return void
	 */
	private static function save_customer_address( $user_id, $kind, $address ) {
		$prefix = 'billing' === $kind ? 'billing_' : 'shipping_';
		$fields = array( 'first_name', 'last_name', 'address_1', 'address_2', 'city', 'state', 'postcode', 'phone', 'email' );

		foreach ( $fields as $field ) {
			$value = isset( $address[ $field ] ) ? $address[ $field ] : '';
			if ( 'state' === $field ) {
				$value = self::state_label_to_code( $value );
			}
			update_user_meta( $user_id, $prefix . $field, $value );
		}

		// Keep the user's main name fields in sync.
		update_user_meta( $user_id, 'first_name', $address['first_name'] );
		update_user_meta( $user_id, 'last_name', $address['last_name'] );
	}

	/**
	 * Convert a state code to its label (Thai province name).
	 *
	 * @param string $country Country code.
	 * @param string $state   State code.
	 * @return string
	 */
	private static function state_code_to_label( $country, $state ) {
		$state = (string) $state;
		if ( '' === $state ) {
			return '';
		}

		$states = array();
		if ( function_exists( 'WC' ) && WC()->countries ) {
			$states = WC()->countries->get_states( (string) $country );
		}

		if ( is_array( $states ) && isset( $states[ $state ] ) ) {
			return (string) $states[ $state ];
		}

		return $state;
	}

	/**
	 * Convert a state label (Thai province name) to its code.
	 *
	 * @param string $label State label.
	 * @return string
	 */
	private static function state_label_to_code( $label ) {
		$label = (string) $label;
		if ( '' === $label ) {
			return '';
		}

		$states = array();
		if ( function_exists( 'WC' ) && WC()->countries ) {
			$states = WC()->countries->get_states( 'TH' );
		}

		if ( is_array( $states ) ) {
			foreach ( $states as $code => $state_label ) {
				if ( function_exists( 'mb_strtolower' ) ) {
					if ( mb_strtolower( $state_label ) === mb_strtolower( $label ) ) {
						return $code;
					}
				} elseif ( strtolower( $state_label ) === strtolower( $label ) ) {
					return $code;
				}
			}
		}

		// Fallback: store the provided label as is.
		return $label;
	}

	/**
	 * Create a field validation error response.
	 *
	 * @param string $field Field name.
	 * @return WP_Error
	 */
	private static function invalid_field( $field ) {
		return new WP_Error( 'rea_invalid', 'invalid', array( 'status' => 422, 'field' => $field ) );
	}

	/**
	 * Create a customer for email-first signup without theme verification redirects
	 * or the default WooCommerce new account email.
	 *
	 * @param string $email Validated email address.
	 * @return WP_User|null
	 */
	private static function create_signup_customer( $email ) {
		$email_verification_hooks  = self::remove_email_verification_hooks();
		$disable_new_account_email = static function () {
			return false;
		};

		add_filter( 'woocommerce_email_enabled_customer_new_account', $disable_new_account_email );

		try {
			$user_id = wc_create_new_customer( $email, '', wp_generate_password( 32 ) );
		} catch ( Throwable $e ) {
			$user_id = 0;
		} finally {
			remove_filter( 'woocommerce_email_enabled_customer_new_account', $disable_new_account_email );
			self::restore_email_verification_hooks( $email_verification_hooks );
		}

		if ( is_wp_error( $user_id ) || (int) $user_id <= 0 ) {
			return null;
		}

		$user = get_user_by( 'id', (int) $user_id );
		if ( ! $user instanceof WP_User ) {
			return null;
		}

		update_user_meta( (int) $user_id, 'wc_email_verified', 0 );
		update_user_meta( (int) $user_id, 'rea_signup_pending', 1 );

		return $user;
	}

	/**
	 * Issue a fresh email verification and password setup link.
	 *
	 * @param WP_User $user User object.
	 * @return void
	 */
	private static function send_signup_link( WP_User $user ) {
		$user_id = (int) $user->ID;
		$token   = bin2hex( random_bytes( 20 ) );

		update_user_meta( $user_id, 'rea_signup_token', hash( 'sha256', $token ) );
		update_user_meta( $user_id, 'rea_signup_expires', time() + DAY_IN_SECONDS );

		$base = self::frontend_base_url();
		if ( '' === $base ) {
			return;
		}

		$link  = $base . '/register/verify/?id=' . $user_id . '&token=' . rawurlencode( $token );
		$email = (string) $user->user_email;

		$blogname = wp_specialchars_decode( get_option( 'blogname' ), ENT_QUOTES );
		$subject  = 'ยืนยันอีเมลและตั้งรหัสผ่านสำหรับ 1577Shop';
		$message  = sprintf(
			"สวัสดีจาก %s\n\nเปิดลิงก์นี้เพื่อยืนยันอีเมลและสร้างรหัสผ่าน:\n%s\n\nลิงก์นี้มีอายุ 24 ชั่วโมง\nหากคุณไม่ได้ขอสมัครสมาชิก สามารถเพิกเฉยต่ออีเมลนี้ได้\n",
			$blogname,
			$link
		);

		$send = apply_filters( 'rea_auth_signup_mail', true, $email, $link );

		if ( false === $send ) {
			do_action( 'rea_auth_signup_link_issued', $email, $link );
			return;
		}

		wp_mail( $email, $subject, $message );
	}

	/**
	 * Remove 1577shop email verification callbacks from user_register.
	 *
	 * @return array Removed callbacks with their priorities and accepted args.
	 */
	private static function remove_email_verification_hooks() {
		$removed = array();

		global $wp_filter;

		if ( ! isset( $wp_filter['user_register'] ) || ! is_object( $wp_filter['user_register'] ) ) {
			return $removed;
		}

		$hook = $wp_filter['user_register'];
		if ( ! isset( $hook->callbacks ) || ! is_array( $hook->callbacks ) ) {
			return $removed;
		}

		$matches = array();
		foreach ( $hook->callbacks as $priority => $callbacks ) {
			if ( ! is_array( $callbacks ) ) {
				continue;
			}
			foreach ( $callbacks as $callback ) {
				if ( ! isset( $callback['function'] ) || ! is_array( $callback['function'] ) ) {
					continue;
				}

				$callable = $callback['function'];
				if ( ! array_key_exists( 1, $callable ) || 'wc_register_email_verification' !== $callable[1] ) {
					continue;
				}

				$matches[] = array(
					'function'      => $callable,
					'priority'      => $priority,
					'accepted_args' => isset( $callback['accepted_args'] ) ? (int) $callback['accepted_args'] : 1,
				);
			}
		}

		foreach ( $matches as $match ) {
			if ( remove_action( 'user_register', $match['function'], $match['priority'] ) ) {
				$removed[] = $match;
			}
		}

		return $removed;
	}

	/**
	 * Restore callbacks removed by remove_email_verification_hooks().
	 *
	 * @param array $hooks Removed callback data.
	 * @return void
	 */
	private static function restore_email_verification_hooks( $hooks ) {
		foreach ( $hooks as $hook ) {
			add_action( 'user_register', $hook['function'], $hook['priority'], $hook['accepted_args'] );
		}
	}

	/**
	 * Determine if a user has an elevated role or capability.
	 *
	 * @param WP_User $user User object.
	 * @return bool
	 */
	private static function is_elevated_user( WP_User $user ) {
		$blocked_roles = array( 'administrator', 'shop_manager' );

		foreach ( (array) $user->roles as $role ) {
			if ( in_array( $role, $blocked_roles, true ) ) {
				return true;
			}
		}

		if ( user_can( $user, 'manage_options' ) || user_can( $user, 'manage_woocommerce' ) ) {
			return true;
		}

		return false;
	}

	/**
	 * Determine whether the user is safe to auto-link.
	 *
	 * @param WP_User $user User object.
	 * @return bool
	 */
	private static function is_auto_link_allowed( WP_User $user ) {
		if ( self::is_elevated_user( $user ) ) {
			return false;
		}

		$roles = array_values(
			array_filter(
				(array) $user->roles,
				static function ( $role ) {
					return is_string( $role ) && '' !== $role;
				}
			)
		);

		if ( 1 !== count( $roles ) ) {
			return false;
		}

		return in_array( $roles[0], array( 'customer', 'subscriber' ), true );
	}

	/**
	 * Validate and sanitize an email address.
	 *
	 * @param mixed $value Raw input.
	 * @return string Sanitized email or empty string.
	 */
	private static function validate_email( $value ) {
		if ( ! is_string( $value ) ) {
			return '';
		}

		$email = sanitize_email( $value );

		if ( ! is_email( $email ) ) {
			return '';
		}

		return $email;
	}

	/**
	 * Check the password input.
	 *
	 * @param mixed $value Raw input.
	 * @return bool
	 */
	private static function is_valid_password( $value ) {
		return is_string( $value ) && '' !== $value && strlen( $value ) <= self::MAX_PASSWORD_LENGTH;
	}

	/**
	 * Read and validate the bounded JSON payment body.
	 *
	 * @param WP_REST_Request $request Request object.
	 * @return array|null
	 */
	private static function payment_body( WP_REST_Request $request ) {
		$raw = $request->get_body();

		if ( ! is_string( $raw ) || '' === $raw || strlen( $raw ) > self::MAX_PAYMENT_BODY_SIZE ) {
			return null;
		}

		$body = json_decode( $raw, true, 8 );

		if ( JSON_ERROR_NONE !== json_last_error() || ! is_array( $body ) || count( $body ) > self::MAX_PAYMENT_BODY_FIELDS ) {
			return null;
		}

		$allowed = array( 'order_key', 'outcome', 'charge_id', 'amount_minor' );

		foreach ( $body as $key => $value ) {
			if ( ! is_string( $key ) || ! in_array( $key, $allowed, true ) ) {
				return null;
			}

			if ( is_array( $value ) || is_object( $value ) ) {
				return null;
			}
		}

		return $body;
	}

	/**
	 * Find an order by ID and verify its key without leaking which part failed.
	 *
	 * @param mixed  $order_id  Order ID.
	 * @param mixed  $order_key Order key.
	 * @return WC_Order|null
	 */
	private static function find_order( $order_id, $order_key ) {
		if ( ! is_string( $order_key ) || '' === $order_key || strlen( $order_key ) > self::MAX_ORDER_KEY_LENGTH ) {
			return null;
		}

		$order_id = (int) $order_id;
		if ( $order_id <= 0 || ! function_exists( 'wc_get_order' ) ) {
			return null;
		}

		$order = wc_get_order( $order_id );
		if ( ! $order instanceof WC_Order ) {
			return null;
		}

		$expected = $order->get_order_key();
		if ( ! is_string( $expected ) || '' === $expected || ! hash_equals( $expected, $order_key ) ) {
			return null;
		}

		return $order;
	}

	/**
	 * Check the outcome input.
	 *
	 * @param mixed $value Raw input.
	 * @return bool
	 */
	private static function is_valid_outcome( $value ) {
		return is_string( $value )
			&& strlen( $value ) <= self::MAX_OUTCOME_LENGTH
			&& in_array( $value, array( 'pending', 'paid', 'failed' ), true );
	}

	/**
	 * Check the optional Omise charge ID.
	 *
	 * @param mixed $value Raw input.
	 * @return bool
	 */
	private static function is_valid_charge_id( $value ) {
		return is_string( $value )
			&& strlen( $value ) <= self::MAX_CHARGE_ID_LENGTH
			&& 1 === preg_match( '/^chrg_[A-Za-z0-9_]{6,64}$/D', $value );
	}

	/**
	 * Check the amount in minor units.
	 *
	 * @param mixed $value Raw input.
	 * @return bool
	 */
	private static function is_valid_amount_minor( $value ) {
		return is_int( $value ) && $value >= 0 && $value <= self::MAX_AMOUNT_MINOR;
	}

	/**
	 * Money amount in minor units.
	 *
	 * @param mixed $amount Decimal amount.
	 * @return int
	 */
	private static function money_minor( $amount ) {
		return (int) round( (float) $amount * 100 );
	}

	/**
	 * Order total in minor units.
	 *
	 * @param WC_Order $order Order object.
	 * @return int
	 */
	private static function order_total_minor( $order ) {
		return self::money_minor( $order->get_total() );
	}

	/**
	 * Billing name, address lines and contact details.
	 *
	 * @param WC_Order $order Order object.
	 * @return array
	 */
	private static function order_billing_party( $order ) {
		return array(
			'name'   => self::order_person_name( $order->get_billing_first_name(), $order->get_billing_last_name() ),
			'lines'  => self::order_address_lines(
				$order->get_billing_address_1(),
				$order->get_billing_address_2(),
				$order->get_billing_city(),
				self::order_state_label( $order->get_billing_country(), $order->get_billing_state() ),
				$order->get_billing_postcode()
			),
			'fields' => array(
				'address_1' => (string) $order->get_billing_address_1(),
				'address_2' => (string) $order->get_billing_address_2(),
				'city'      => (string) $order->get_billing_city(),
				'state'     => (string) self::order_state_label( $order->get_billing_country(), $order->get_billing_state() ),
				'postcode'  => (string) $order->get_billing_postcode(),
			),
			'phone'  => (string) $order->get_billing_phone(),
			'email'  => (string) $order->get_billing_email(),
		);
	}

	/**
	 * Shipping name, address lines and contact details, falling back to billing
	 * when no shipping address was entered.
	 *
	 * @param WC_Order $order   Order object.
	 * @param array    $billing Billing party from order_billing_party().
	 * @return array
	 */
	private static function order_shipping_party( $order, $billing ) {
		$name  = self::order_person_name( $order->get_shipping_first_name(), $order->get_shipping_last_name() );
		$lines = self::order_address_lines(
			$order->get_shipping_address_1(),
			$order->get_shipping_address_2(),
			$order->get_shipping_city(),
			self::order_state_label( $order->get_shipping_country(), $order->get_shipping_state() ),
			$order->get_shipping_postcode()
		);

		if ( empty( $lines ) ) {
			return $billing;
		}

		$phone = method_exists( $order, 'get_shipping_phone' ) ? (string) $order->get_shipping_phone() : '';
		$email = method_exists( $order, 'get_shipping_email' ) ? (string) $order->get_shipping_email() : (string) $billing['email'];

		return array(
			'name'   => $name,
			'lines'  => $lines,
			'fields' => array(
				'address_1' => (string) $order->get_shipping_address_1(),
				'address_2' => (string) $order->get_shipping_address_2(),
				'city'      => (string) $order->get_shipping_city(),
				'state'     => (string) self::order_state_label( $order->get_shipping_country(), $order->get_shipping_state() ),
				'postcode'  => (string) $order->get_shipping_postcode(),
			),
			'phone'  => $phone,
			'email'  => $email,
		);
	}

	/**
	 * Full name from first and last name.
	 *
	 * @param string $first First name.
	 * @param string $last  Last name.
	 * @return string
	 */
	private static function order_person_name( $first, $last ) {
		return trim( (string) $first . ' ' . (string) $last );
	}

	/**
	 * Non-empty address lines in display order.
	 *
	 * @param string $address_1 Street address.
	 * @param string $address_2 Additional address.
	 * @param string $city      City.
	 * @param string $state     State label.
	 * @param string $postcode  Postcode.
	 * @return string[]
	 */
	private static function order_address_lines( $address_1, $address_2, $city, $state, $postcode ) {
		$lines = array();

		foreach ( array( $address_1, $address_2, $city, $state, $postcode ) as $line ) {
			$line = (string) $line;
			if ( '' !== trim( $line ) ) {
				$lines[] = $line;
			}
		}

		return $lines;
	}

	/**
	 * State label for an order address, falling back to the raw code.
	 *
	 * @param string $country Country code.
	 * @param string $state   State code.
	 * @return string
	 */
	private static function order_state_label( $country, $state ) {
		$state = (string) $state;
		if ( '' === $state ) {
			return '';
		}

		$states = array();
		if ( function_exists( 'WC' ) && WC()->countries ) {
			$states = WC()->countries->get_states( (string) $country );
		}

		if ( is_array( $states ) && isset( $states[ $state ] ) ) {
			return (string) $states[ $state ];
		}

		return $state;
	}

	/**
	 * Order status without the internal wc- prefix.
	 *
	 * @param WC_Order $order Order object.
	 * @return string
	 */
	private static function order_status( $order ) {
		$status = (string) $order->get_status();

		return 0 === strpos( $status, 'wc-' ) ? substr( $status, 3 ) : $status;
	}

	/**
	 * Record a failed signup token attempt.
	 *
	 * @param int $user_id User ID.
	 * @return void
	 */
	private static function record_signup_failure( $user_id ) {
		$key      = 'rea_signup_fail_' . (int) $user_id;
		$attempts = (int) get_transient( $key );

		set_transient( $key, $attempts + 1, 15 * MINUTE_IN_SECONDS );
	}

	/**
	 * Generic accepted signup response.
	 *
	 * @return WP_REST_Response
	 */
	private static function signup_sent() {
		return new WP_REST_Response( array( 'status' => 'sent' ), 200 );
	}

	/**
	 * Generic invalid signup completion request.
	 *
	 * @return WP_Error
	 */
	private static function signup_invalid_request() {
		return new WP_Error( 'invalid_request', 'invalid_request', array( 'status' => 400 ) );
	}

	/**
	 * Generic invalid signup token response.
	 *
	 * @return WP_Error
	 */
	private static function signup_invalid_token() {
		return new WP_Error( 'invalid_token', 'invalid_token', array( 'status' => 400 ) );
	}

	/**
	 * Generic error response for the trusted order endpoints.
	 *
	 * @param string $error  Error code.
	 * @param int    $status HTTP status.
	 * @return WP_REST_Response
	 */
	private static function api_error( $error, $status ) {
		return new WP_REST_Response( array( 'error' => (string) $error ), (int) $status );
	}

	/**
	 * Generic order not found response.
	 *
	 * @return WP_REST_Response
	 */
	private static function order_not_found() {
		return self::api_error( 'not_found', 404 );
	}

	/**
	 * Generic invalid request response.
	 *
	 * @return WP_REST_Response
	 */
	private static function invalid_request() {
		return self::api_error( 'invalid_request', 400 );
	}

	/**
	 * Generic forbidden response.
	 *
	 * @return WP_Error
	 */
	private static function forbidden() {
		return new WP_Error( 'rea_forbidden', 'forbidden', array( 'status' => 403 ) );
	}

	/**
	 * Generic login failure.
	 *
	 * @return WP_Error
	 */
	private static function invalid_credentials() {
		return new WP_Error( 'invalid_credentials', 'invalid_credentials', array( 'status' => 401 ) );
	}

	/**
	 * Generic registration failure.
	 *
	 * @return WP_Error
	 */
	private static function register_failed() {
		return new WP_Error( 'register_failed', 'register_failed', array( 'status' => 400 ) );
	}
}

/**
 * Define and register the Store API only Omise gateway.
 *
 * @return void
 */
function rea_auth_register_omise_gateway() {
	if ( ! class_exists( 'WC_Payment_Gateway' ) ) {
		return;
	}

	if ( ! class_exists( 'REA_Omise_Gateway' ) ) {
		/**
		 * Placeholder gateway used only by the WooCommerce Store API.
		 */
		class REA_Omise_Gateway extends WC_Payment_Gateway {

			/**
			 * Gateway constructor.
			 */
			public function __construct() {
				$this->id           = 'rea_omise';
				$this->method_title = 'Omise (API Gateway GO)';
				$this->title        = 'Omise';
				$this->has_fields   = false;

				$this->init_form_fields();
				$this->init_settings();

				$this->enabled = $this->get_option( 'enabled', 'yes' );

				add_action( 'woocommerce_update_options_payment_gateways_' . $this->id, array( $this, 'process_admin_options' ) );
			}

			/**
			 * Define the minimal settings form.
			 *
			 * @return void
			 */
			public function init_form_fields() {
				$this->form_fields = array(
					'enabled' => array(
						'title'   => __( 'Enable/Disable', 'rea-auth' ),
						'type'    => 'checkbox',
						'label'   => __( 'Enable Omise (API Gateway GO)', 'rea-auth' ),
						'default' => 'yes',
					),
				);
			}

			/**
			 * Only expose the gateway to Store API requests.
			 *
			 * @return bool
			 */
			public function is_available() {
				if ( 'yes' !== $this->enabled ) {
					return false;
				}

				if ( ! defined( 'REST_REQUEST' ) || ! REST_REQUEST ) {
					return false;
				}

				$request_uri = isset( $_SERVER['REQUEST_URI'] ) && is_string( $_SERVER['REQUEST_URI'] )
					? (string) wp_unslash( $_SERVER['REQUEST_URI'] )
					: '';

				$path = wp_parse_url( $request_uri, PHP_URL_PATH );

				return is_string( $path ) && false !== strpos( $path, '/wc/store/' );
			}

			/**
			 * Keep the order pending until the Go backend reports the charge outcome.
			 *
			 * @param int $order_id Order ID.
			 * @return array
			 */
			public function process_payment( $order_id ) {
				$order = wc_get_order( $order_id );

				if ( ! $order ) {
					return array(
						'result'   => 'failure',
						'redirect' => '',
					);
				}

				$order->add_order_note( 'Awaiting online payment through the API Gateway (GO).' );

				if ( 'pending' !== $order->get_status() ) {
					$order->update_status( 'pending' );
				}

				return array(
					'result'   => 'success',
					'redirect' => '',
				);
			}
		}
	}

	add_filter( 'woocommerce_payment_gateways', 'rea_auth_add_omise_gateway' );
}

/**
 * Add the gateway class to WooCommerce.
 *
 * @param array $gateways Registered gateway class names.
 * @return array
 */
function rea_auth_add_omise_gateway( $gateways ) {
	if ( class_exists( 'REA_Omise_Gateway' ) ) {
		$gateways[] = 'REA_Omise_Gateway';
	}

	return $gateways;
}

REA_Auth::init();
