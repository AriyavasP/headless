<?php
/**
 * Member coupons for the headless account.
 */

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

/**
 * Register member coupon routes.
 *
 * @return void
 */
function rea_member_coupons_register_routes() {
	register_rest_route(
		'rea/v1',
		'/customers/(?P<id>\d+)/coupons',
		array(
			'methods'             => 'GET',
			'callback'            => 'rea_member_coupons_get',
			'permission_callback' => array( 'REA_Auth', 'permission_callback' ),
		)
	);

	register_rest_route(
		'rea/v1',
		'/customers/(?P<id>\d+)/coupons/claim',
		array(
			'methods'             => 'POST',
			'callback'            => 'rea_member_coupons_claim',
			'permission_callback' => array( 'REA_Auth', 'permission_callback' ),
		)
	);
}
add_action( 'rest_api_init', 'rea_member_coupons_register_routes' );

/**
 * Handle GET /customers/(?P<id>\d+)/coupons.
 *
 * @param WP_REST_Request $request Request object.
 * @return WP_REST_Response|WP_Error
 */
function rea_member_coupons_get( WP_REST_Request $request ) {
	$user_id = (int) $request->get_param( 'id' );
	$user    = $user_id > 0 ? get_user_by( 'id', $user_id ) : false;

	if ( ! $user instanceof WP_User ) {
		return new WP_Error( 'rea_not_found', 'not_found', array( 'status' => 404 ) );
	}

	$response = new WP_REST_Response( rea_member_coupons_body( $user_id, $user ), 200 );
	$response->header( 'Cache-Control', 'no-store' );

	return $response;
}

/**
 * Handle POST /customers/(?P<id>\d+)/coupons/claim.
 *
 * @param WP_REST_Request $request Request object.
 * @return WP_REST_Response|WP_Error
 */
function rea_member_coupons_claim( WP_REST_Request $request ) {
	$user_id = (int) $request->get_param( 'id' );
	$user    = $user_id > 0 ? get_user_by( 'id', $user_id ) : false;

	if ( ! $user instanceof WP_User ) {
		return new WP_Error( 'rea_not_found', 'not_found', array( 'status' => 404 ) );
	}

	$type = $request->get_param( 'type' );
	if ( ! is_string( $type ) || ! in_array( $type, array( 'newuser', 'birthday' ), true ) ) {
		return new WP_Error( 'rea_invalid', 'invalid', array( 'status' => 400 ) );
	}

	global $wpdb;

	$lock_name = 'rea_claim_' . $user_id;
	$locked    = $wpdb->get_var( $wpdb->prepare( 'SELECT GET_LOCK(%s, 5)', $lock_name ) );

	if ( '1' !== (string) $locked ) {
		return new WP_Error( 'rea_busy', 'busy', array( 'status' => 409 ) );
	}

	try {
		clean_user_cache( $user_id );
		wp_cache_delete( $user_id, 'user_meta' );

		$user = get_user_by( 'id', $user_id );
		if ( ! $user instanceof WP_User ) {
			return new WP_Error( 'rea_not_found', 'not_found', array( 'status' => 404 ) );
		}

		$email       = (string) $user->user_email;
		$order_count = (int) wc_get_customer_order_count( $user_id );
		$granted     = false;

		if ( 'newuser' === $type ) {
			$state = rea_member_coupons_newuser_state( $user_id, $email, $order_count );

			if ( 'claimed' === $state['status'] ) {
				$granted = true;
			} elseif ( 'claimable' === $state['status'] ) {
				$coupon_id = rea_member_coupons_claim_newuser( $user_id, $email );
				$granted   = $coupon_id > 0;
			}
		} else {
			$month = rea_member_coupons_birth_month( $user_id );
			$state = rea_member_coupons_birthday_state( $user_id, $email, $order_count, $month );

			if ( 'claimed' === $state['status'] ) {
				$granted = true;
			} elseif ( 'claimable' === $state['status'] ) {
				$coupon_id = rea_member_coupons_claim_birthday( $user_id, $email, $month );
				$granted   = $coupon_id > 0;
			}
		}

		$response = new WP_REST_Response( rea_member_coupons_body( $user_id, $user, true, $granted ), 200 );
		$response->header( 'Cache-Control', 'no-store' );

		return $response;
	} finally {
		$wpdb->get_var( $wpdb->prepare( 'SELECT RELEASE_LOCK(%s)', $lock_name ) );
	}
}

/**
 * Build the shared response body.
 *
 * @param int     $user_id         User ID.
 * @param WP_User $user            User object.
 * @param bool    $include_claimed Whether to include the claimed field.
 * @param bool    $claimed         Claimed result.
 * @return array
 */
function rea_member_coupons_body( $user_id, $user, $include_claimed = false, $claimed = false ) {
	$email       = $user instanceof WP_User ? (string) $user->user_email : '';
	$order_count = (int) wc_get_customer_order_count( $user_id );
	$newuser     = rea_member_coupons_newuser_state( $user_id, $email, $order_count );
	$month       = rea_member_coupons_birth_month( $user_id );
	$birthday    = rea_member_coupons_birthday_state( $user_id, $email, $order_count, $month );

	$body = array(
		'items'    => rea_member_coupons_user_items( $user_id, $email ),
		'newUser'  => array(
			'status'   => $newuser['status'],
			'reason'   => $newuser['reason'],
			'amount'   => 50,
			'minSpend' => 1000,
		),
		'birthday' => array(
			'status'   => $birthday['status'],
			'reason'   => $birthday['reason'],
			'month'    => $month,
			'amount'   => 300,
			'minSpend' => 3000,
		),
	);

	if ( $include_claimed ) {
		$body['claimed'] = (bool) $claimed;
	}

	return $body;
}

/**
 * Get the user's personal coupons.
 *
 * @param int    $user_id    User ID.
 * @param string $user_email User email.
 * @return array
 */
function rea_member_coupons_user_items( $user_id, $user_email ) {
	if ( ! class_exists( 'WC_Coupon' ) ) {
		return array();
	}

	$email = (string) $user_email;
	if ( '' === $email ) {
		return array();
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
				array(
					'key'     => 'customer_email',
					'value'   => '"' . $email . '"',
					'compare' => 'LIKE',
				),
			),
		)
	);

	$now_ts = current_datetime()->getTimestamp();
	$items  = array();

	foreach ( $ids as $id ) {
		$coupon = new WC_Coupon( $id );

		$matched = false;
		$restrictions = $coupon->get_email_restrictions();
		if ( is_array( $restrictions ) ) {
			foreach ( $restrictions as $restriction ) {
				if ( is_string( $restriction ) && '' !== $restriction && 0 === strcasecmp( $restriction, $email ) ) {
					$matched = true;
					break;
				}
			}
		}
		if ( ! $matched ) {
			continue;
		}

		$expires = $coupon->get_date_expires();
		if ( $expires && $expires->getTimestamp() < $now_ts ) {
			continue;
		}

		$limit = (int) $coupon->get_usage_limit();
		if ( $limit > 0 && (int) $coupon->get_usage_count() >= $limit ) {
			continue;
		}

		$limit_per_user = (int) $coupon->get_usage_limit_per_user();
		if ( $limit_per_user > 0 ) {
			$uses    = 0;
			$used_by = $coupon->get_used_by();

			if ( is_array( $used_by ) ) {
				foreach ( $used_by as $used ) {
					if ( (string) $used === (string) $user_id ) {
						$uses++;
					} elseif ( is_string( $used ) && 0 === strcasecmp( $used, $email ) ) {
						$uses++;
					}
				}
			}

			if ( $uses >= $limit_per_user ) {
				continue;
			}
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
			'expiresAt'    => $expires ? wp_date( 'c', $expires->getTimestamp() ) : null,
		);

		if ( count( $items ) >= 30 ) {
			break;
		}
	}

	return $items;
}

/**
 * Check whether the legacy new user coupon is active.
 *
 * @param int $user_id User ID.
 * @return bool
 */
function rea_member_coupons_legacy_newuser_active( $user_id ) {
	$legacy_date = get_user_meta( $user_id, 'get_code_first_date', true );
	if ( empty( $legacy_date ) || ! is_string( $legacy_date ) ) {
		return false;
	}

	$date_obj = DateTime::createFromFormat( 'd-m-Y', $legacy_date, wp_timezone() );
	if ( ! $date_obj ) {
		return false;
	}

	$legacy_year = (int) $date_obj->format( 'Y' );

	try {
		$expiry = new DateTimeImmutable( sprintf( '%04d-12-30 23:59:59', $legacy_year ), wp_timezone() );
	} catch ( Exception $e ) {
		return false;
	}

	return current_datetime()->getTimestamp() <= $expiry->getTimestamp();
}

/**
 * Get new user coupon state.
 *
 * @param int    $user_id     User ID.
 * @param string $user_email  User email.
 * @param int    $order_count Order count.
 * @return array
 */
function rea_member_coupons_newuser_state( $user_id, $user_email, $order_count ) {
	if ( rea_member_coupons_legacy_newuser_active( $user_id ) ) {
		return array( 'status' => 'ineligible', 'reason' => 'legacy_active' );
	}

	if ( (int) $order_count > 0 ) {
		return array( 'status' => 'ineligible', 'reason' => 'has_order' );
	}

	if ( '' === (string) $user_email ) {
		return array( 'status' => 'ineligible', 'reason' => 'no_email' );
	}

	$coupon_code = 'WELCOME_U' . $user_id;
	$meta        = get_user_meta( $user_id, '_coupon_newuser', true );
	$existing_id = is_array( $meta ) && ! empty( $meta['coupon_id'] ) ? (int) $meta['coupon_id'] : 0;
	if ( ! $existing_id ) {
		$existing_id = (int) wc_get_coupon_id_by_code( $coupon_code );
	}

	if ( ! empty( $meta ) && $existing_id && 'shop_coupon' === get_post_type( $existing_id ) ) {
		$coupon  = new WC_Coupon( $existing_id );
		$expires = $coupon->get_date_expires();

		if ( ! $expires || $expires->getTimestamp() >= current_datetime()->getTimestamp() ) {
			return array( 'status' => 'claimed', 'reason' => '' );
		}
	}

	return array( 'status' => 'claimable', 'reason' => '' );
}

/**
 * Get the birthday month.
 *
 * @param int $user_id User ID.
 * @return int
 */
function rea_member_coupons_birth_month( $user_id ) {
	$month = (int) get_user_meta( $user_id, 'month_of_birth', true );

	if ( 0 === $month ) {
		$month = (int) get_user_meta( $user_id, 'month-of-birth', true );
	}

	if ( 0 === $month ) {
		$birth_date = get_user_meta( $user_id, 'rea_birth_date', true );
		if ( is_string( $birth_date ) && 1 === preg_match( '/^\d{4}-(\d{2})-\d{2}$/', $birth_date, $matches ) ) {
			$month = (int) $matches[1];
		}
	}

	if ( $month < 1 || $month > 12 ) {
		return 0;
	}

	return $month;
}

/**
 * Get birthday coupon state.
 *
 * @param int    $user_id     User ID.
 * @param string $user_email  User email.
 * @param int    $order_count Order count.
 * @param int    $month       Birthday month.
 * @return array
 */
function rea_member_coupons_birthday_state( $user_id, $user_email, $order_count, $month ) {
	$birthday_meta = get_user_meta( $user_id, '_coupon_birthday', true );
	if ( is_array( $birthday_meta ) ) {
		$last_collected_ts = isset( $birthday_meta['timestamp'] ) ? (int) $birthday_meta['timestamp'] : 0;
	} else {
		$last_collected_ts = (int) $birthday_meta;
	}

	$current_year = (int) current_datetime()->format( 'Y' );
	if ( $last_collected_ts && (int) wp_date( 'Y', $last_collected_ts ) === $current_year ) {
		return array( 'status' => 'claimed', 'reason' => '' );
	}

	if ( (int) $order_count <= 0 ) {
		return array( 'status' => 'ineligible', 'reason' => 'no_order' );
	}

	if ( 0 === (int) $month ) {
		return array( 'status' => 'ineligible', 'reason' => 'no_birth_date' );
	}

	$current_month = (int) current_datetime()->format( 'n' );
	if ( (int) $month !== $current_month ) {
		return array( 'status' => 'ineligible', 'reason' => 'not_birth_month' );
	}

	if ( '' === (string) $user_email ) {
		return array( 'status' => 'ineligible', 'reason' => 'no_email' );
	}

	return array( 'status' => 'claimable', 'reason' => '' );
}

/**
 * Claim the new user coupon.
 *
 * @param int    $user_id    User ID.
 * @param string $user_email User email.
 * @return int Coupon ID or 0 on failure.
 */
function rea_member_coupons_claim_newuser( $user_id, $user_email ) {
	$coupon_code = 'WELCOME_U' . $user_id;
	$meta        = get_user_meta( $user_id, '_coupon_newuser', true );
	$existing_id = is_array( $meta ) && ! empty( $meta['coupon_id'] ) ? (int) $meta['coupon_id'] : 0;
	if ( ! $existing_id ) {
		$existing_id = (int) wc_get_coupon_id_by_code( $coupon_code );
	}

	if ( $existing_id && 'shop_coupon' === get_post_type( $existing_id ) ) {
		$coupon  = new WC_Coupon( $existing_id );
		$expires = $coupon->get_date_expires();

		if ( ! $expires || $expires->getTimestamp() >= current_datetime()->getTimestamp() ) {
			rea_member_coupons_add_to_user_list( $user_id, $existing_id );
			update_user_meta( $user_id, '_coupon_newuser', array(
				'timestamp' => time(),
				'coupon_id' => $existing_id,
			) );
			delete_user_meta( $user_id, 'get_code_first_date' );
			rea_member_coupons_clear_theme_cache();

			return $existing_id;
		}
	}

	$expires_ts = time() + ( 30 * DAY_IN_SECONDS );
	$coupon_id  = rea_member_coupons_create_or_update(
		$existing_id,
		$coupon_code,
		50,
		1000,
		'ส่วนลดพิเศษสมาชิกใหม่',
		'คูปองลูกค้าใหม่',
		$expires_ts,
		$user_email
	);

	if ( ! $coupon_id ) {
		return 0;
	}

	rea_member_coupons_add_to_user_list( $user_id, $coupon_id );
	update_user_meta( $user_id, '_coupon_newuser', array(
		'timestamp' => time(),
		'coupon_id' => $coupon_id,
	) );
	delete_user_meta( $user_id, 'get_code_first_date' );
	rea_member_coupons_clear_theme_cache();

	return $coupon_id;
}

/**
 * Claim the birthday coupon.
 *
 * @param int    $user_id    User ID.
 * @param string $user_email User email.
 * @param int    $month      Birthday month.
 * @return int Coupon ID or 0 on failure.
 */
function rea_member_coupons_claim_birthday( $user_id, $user_email, $month ) {
	$now_dt         = current_datetime();
	$current_year   = (int) $now_dt->format( 'Y' );
	$current_month  = (int) $now_dt->format( 'n' );
	$last_day       = (int) $now_dt->format( 't' );
	$coupon_code    = 'HBD' . $current_year . '_U' . $user_id;
	$birthday_meta  = get_user_meta( $user_id, '_coupon_birthday', true );
	$existing_id    = is_array( $birthday_meta ) && ! empty( $birthday_meta['coupon_id'] ) ? (int) $birthday_meta['coupon_id'] : 0;
	if ( ! $existing_id ) {
		$existing_id = (int) wc_get_coupon_id_by_code( $coupon_code );
	}

	$expiry = new DateTimeImmutable(
		sprintf( '%04d-%02d-%02d 23:59:59', $current_year, $current_month, $last_day ),
		wp_timezone()
	);

	$coupon_id = rea_member_coupons_create_or_update(
		$existing_id,
		$coupon_code,
		300,
		3000,
		'ส่วนลดพิเศษเดือนเกิด',
		'คูปองเดือนเกิด',
		$expiry->getTimestamp(),
		$user_email
	);

	if ( ! $coupon_id ) {
		return 0;
	}

	rea_member_coupons_add_to_user_list( $user_id, $coupon_id );
	update_user_meta( $user_id, '_coupon_birthday', array(
		'timestamp' => time(),
		'coupon_id' => $coupon_id,
	) );

	$stored_month = get_user_meta( $user_id, 'month_of_birth', true );
	if ( empty( $stored_month ) ) {
		update_user_meta( $user_id, 'month_of_birth', (int) $month );
	}

	rea_member_coupons_clear_theme_cache();

	return $coupon_id;
}

/**
 * Add a coupon ID to the user's coupons list.
 *
 * @param int $user_id   User ID.
 * @param int $coupon_id Coupon ID.
 * @return void
 */
function rea_member_coupons_add_to_user_list( $user_id, $coupon_id ) {
	$coupons_list = get_user_meta( $user_id, 'coupons_list', true );
	if ( ! is_array( $coupons_list ) ) {
		$coupons_list = array();
	}

	if ( ! in_array( $coupon_id, $coupons_list ) ) {
		$coupons_list[] = $coupon_id;
		update_user_meta( $user_id, 'coupons_list', $coupons_list );
	}
}

/**
 * Create or update a user coupon.
 *
 * @param int    $existing_id  Existing coupon ID.
 * @param string $coupon_code Coupon code.
 * @param float  $amount       Discount amount.
 * @param float  $min_amount   Minimum spend.
 * @param string $desc         Description.
 * @param string $coupon_name  Coupon name meta.
 * @param int    $expires_ts   Expiry timestamp.
 * @param string $user_email   User email.
 * @return int Coupon ID.
 */
function rea_member_coupons_create_or_update( $existing_id, $coupon_code, $amount, $min_amount, $desc, $coupon_name, $expires_ts, $user_email ) {
	if ( $existing_id && 'shop_coupon' === get_post_type( $existing_id ) ) {
		$coupon = new WC_Coupon( $existing_id );
	} else {
		$coupon = new WC_Coupon();
		$coupon->set_code( $coupon_code );
	}

	$coupon->set_discount_type( 'fixed_cart' );
	$coupon->set_amount( $amount );
	$coupon->set_minimum_amount( $min_amount );
	$coupon->set_usage_limit( 1 );
	$coupon->set_usage_limit_per_user( 1 );
	$coupon->set_individual_use( true );
	$coupon->set_description( $desc );
	$coupon->set_date_expires( $expires_ts );

	if ( ! empty( $user_email ) ) {
		$coupon->set_email_restrictions( array( $user_email ) );
	}

	$coupon->add_meta_data( 'coupon_name', $coupon_name, true );
	$coupon->save();

	return (int) $coupon->get_id();
}

/**
 * Clear the theme coupon cache when the theme is active.
 *
 * @return void
 */
function rea_member_coupons_clear_theme_cache() {
	if ( class_exists( 'theme1577shop\WooCommerce\Shop_Coupon_Manager' ) ) {
		\theme1577shop\WooCommerce\Shop_Coupon_Manager::clear_transient_cache();
	}
}
