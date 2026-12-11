<?php
/**
 * Plugin Name: API Gateway (GO)
 * Description: Connects WooCommerce to the API Gateway (GO): trusted login, registration and lookup endpoints, public coupons, and storefront settings.
 * Version: 1.2.0
 * Requires PHP: 7.4
 * Author: Mind Edge Innovation
 * License: GPL-2.0-or-later
 * Text Domain: rea-auth
 */

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

/**
 * REST controller for trusted backend authentication.
 */
final class REA_Auth {

	const REST_NAMESPACE      = 'rea/v1';
	const MAX_PASSWORD_LENGTH = 256;
	const SECRET_HEADER       = 'x-rea-secret';
	const REDEEM_OPTION       = 'rea_redeem_min_amount';
	const REDEEM_DEFAULT      = 2000;

	/**
	 * Register hooks.
	 *
	 * @return void
	 */
	public static function init() {
		add_action( 'rest_api_init', array( __CLASS__, 'register_routes' ) );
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

		return $base . '/checkout/success/?order=' . (int) $order->get_id() . '&pm=' . rawurlencode( $order->get_payment_method() );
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
		return new WP_REST_Response( array( 'redeemMinAmount' => self::redeem_min_amount() ), 200 );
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
				'posts_per_page' => 50,
				'fields'         => 'ids',
				'orderby'        => 'date',
				'order'          => 'DESC',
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

			if ( count( $items ) >= 12 ) {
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

		$existing = get_user_by( 'email', $email );

		if ( $existing instanceof WP_User && self::is_elevated_user( $existing ) ) {
			return self::register_failed();
		}

		try {
			$user_id = wc_create_new_customer( $email, '', $password );
		} catch ( Throwable $e ) {
			return self::register_failed();
		}

		if ( is_wp_error( $user_id ) || (int) $user_id <= 0 ) {
			return self::register_failed();
		}

		$user = get_user_by( 'id', (int) $user_id );

		if ( ! $user instanceof WP_User || self::is_elevated_user( $user ) ) {
			return self::register_failed();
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

REA_Auth::init();
