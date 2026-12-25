<?php
/**
 * Announcements admin screen.
 *
 * Shop staff with manage_woocommerce fill the form. The plugin posts it to the Go backend endpoint
 * POST /api/notifications/announce, which stores it as a notification for customers.
 *
 * @package REA_Auth
 */

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

/**
 * Add the announcements screen under the Backoffice menu.
 *
 * @return void
 */
function rea_announce_menu() {
	add_submenu_page(
		'rea-backoffice',
		'ประกาศถึงลูกค้า',
		'ประกาศ',
		'manage_woocommerce',
		'rea-announcements',
		'rea_announce_render_page'
	);
}
add_action( 'admin_menu', 'rea_announce_menu' );

/**
 * Announcement types grouped for the select.
 *
 * @return array
 */
function rea_announce_types(): array {
	return array(
		'campaign_new'        => array(
			'label' => 'แคมเปญใหม่',
			'group' => 'แคมเปญ',
		),
		'campaign_ending'     => array(
			'label' => 'แคมเปญใกล้หมดเวลา',
			'group' => 'แคมเปญ',
		),
		'coupon'              => array(
			'label' => 'คูปองใหม่',
			'group' => 'แคมเปญ',
		),
		'system_maintenance'  => array(
			'label' => 'แจ้งปิดปรับปรุงระบบ',
			'group' => 'ระบบ',
		),
		'system_security'     => array(
			'label' => 'แจ้งเตือนความปลอดภัย',
			'group' => 'ระบบ',
		),
		'system_update'       => array(
			'label' => 'อัปเดตระบบ',
			'group' => 'ระบบ',
		),
	);
}

/**
 * Whether an announcement type is a campaign type.
 *
 * @param string $type Announcement type.
 * @return bool
 */
function rea_announce_is_campaign_type( $type ): bool {
	return in_array( $type, array( 'campaign_new', 'campaign_ending', 'coupon' ), true );
}

/**
 * Read and validate segment filters from POST.
 *
 * @param string $type Announcement type.
 * @return array|null
 */
function rea_announce_read_segment_args( $type ) {
	$is_campaign = rea_announce_is_campaign_type( $type );

	$consent = false;
	if ( $is_campaign ) {
		$consent_raw = isset( $_POST['seg_consent'] ) && is_scalar( $_POST['seg_consent'] ) ? sanitize_key( wp_unslash( (string) $_POST['seg_consent'] ) ) : '';
		$consent = in_array( $consent_raw, array( '1', 'yes', 'true', 'on' ), true );
	}

	$orders = isset( $_POST['seg_orders'] ) && is_string( $_POST['seg_orders'] ) ? sanitize_key( wp_unslash( $_POST['seg_orders'] ) ) : '';
	if ( ! in_array( $orders, array( 'any', 'ordered', 'never', 'recent' ), true ) ) {
		return null;
	}

	$days = 30;
	if ( 'recent' === $orders ) {
		$days_raw = isset( $_POST['seg_days'] ) && is_scalar( $_POST['seg_days'] ) ? wp_unslash( (string) $_POST['seg_days'] ) : '';
		$days = absint( $days_raw );
		if ( 1 > $days || 365 < $days ) {
			return null;
		}
	}

	return array(
		'consent' => $consent,
		'orders'  => $orders,
		'days'    => $days,
	);
}

/**
 * Build a short Thai description of segment filters.
 *
 * @param string $type Announcement type.
 * @param bool   $consent Consent filter.
 * @param string $orders Order history filter.
 * @param int    $days Recent days.
 * @return string
 */
function rea_announce_segment_description( $type, $consent, $orders, $days ) {
	$parts = array();

	if ( rea_announce_is_campaign_type( $type ) && $consent ) {
		$parts[] = 'ยินยอมรับการตลาด';
	}

	if ( 'ordered' === $orders ) {
		$parts[] = 'เคยสั่งซื้อ';
	} elseif ( 'never' === $orders ) {
		$parts[] = 'ยังไม่เคยสั่งซื้อ';
	} elseif ( 'recent' === $orders ) {
		$parts[] = 'สั่งซื้อภายใน ' . absint( $days ) . ' วัน';
	}

	if ( empty( $parts ) ) {
		return 'ทั้งหมด';
	}

	return implode( ' + ', $parts );
}

/**
 * Resolve a customer segment into sorted unique positive user IDs.
 *
 * @param bool   $consent Whether to require marketing consent.
 * @param string $orders Order history filter.
 * @param int    $days Recent days.
 * @return array
 */
function rea_announce_resolve_segment( bool $consent, string $orders, int $days ): array {
	global $wpdb;

	$GLOBALS['rea_announce_segment_truncated'] = false;

	if ( ! in_array( $orders, array( 'any', 'ordered', 'never', 'recent' ), true ) ) {
		$orders = 'any';
	}
	if ( 1 > $days || 365 < $days ) {
		$days = 30;
	}

	$base_users = get_users(
		array(
			'role'   => 'customer',
			'fields' => 'ID',
		)
	);

	$base = array();
	foreach ( $base_users as $user_id ) {
		$user_id = absint( $user_id );
		if ( 0 < $user_id ) {
			$base[ $user_id ] = true;
		}
	}

	$hpos = class_exists( 'Automattic\WooCommerce\Utilities\OrderUtil' )
		&& is_callable( array( 'Automattic\WooCommerce\Utilities\OrderUtil', 'custom_orders_table_usage_is_enabled' ) )
		&& Automattic\WooCommerce\Utilities\OrderUtil::custom_orders_table_usage_is_enabled();

	$has_ordered = array();
	if ( in_array( $orders, array( 'ordered', 'never', 'recent' ), true ) ) {
		if ( $hpos ) {
			$orders_table = $wpdb->prefix . 'wc_orders';

			if ( 'recent' === $orders ) {
				$cutoff = gmdate( 'Y-m-d H:i:s', time() - ( $days * DAY_IN_SECONDS ) );
				$sql = $wpdb->prepare(
					"SELECT DISTINCT o.customer_id FROM {$orders_table} o WHERE o.type = 'shop_order' AND o.customer_id > %d AND o.status IN ('wc-processing','wc-completed','wc-on-hold','processing','completed','on-hold') AND o.date_created_gmt >= %s",
					0,
					$cutoff
				);
			} else {
				$sql = $wpdb->prepare(
					"SELECT DISTINCT o.customer_id FROM {$orders_table} o WHERE o.type = 'shop_order' AND o.customer_id > %d AND o.status IN ('wc-processing','wc-completed','wc-on-hold','processing','completed','on-hold')",
					0
				);
			}

			$rows = $wpdb->get_col( $sql );
		} else {
			$posts_table = $wpdb->posts;
			$postmeta_table = $wpdb->postmeta;

			if ( 'recent' === $orders ) {
				$cutoff = gmdate( 'Y-m-d H:i:s', time() - ( $days * DAY_IN_SECONDS ) );
				$sql = $wpdb->prepare(
					"SELECT DISTINCT cm.meta_value AS customer_id FROM {$posts_table} p INNER JOIN {$postmeta_table} cm ON cm.post_id = p.ID WHERE p.post_type = 'shop_order' AND p.post_status IN ('wc-processing','wc-completed','wc-on-hold') AND cm.meta_key = '_customer_user' AND cm.meta_value + 0 > %d AND p.post_date_gmt >= %s",
					0,
					$cutoff
				);
			} else {
				$sql = $wpdb->prepare(
					"SELECT DISTINCT cm.meta_value AS customer_id FROM {$posts_table} p INNER JOIN {$postmeta_table} cm ON cm.post_id = p.ID WHERE p.post_type = 'shop_order' AND p.post_status IN ('wc-processing','wc-completed','wc-on-hold') AND cm.meta_key = '_customer_user' AND cm.meta_value + 0 > %d",
					0
				);
			}

			$rows = $wpdb->get_col( $sql );
		}

		if ( is_array( $rows ) ) {
			foreach ( $rows as $customer_id ) {
				$customer_id = absint( $customer_id );
				if ( 0 < $customer_id ) {
					$has_ordered[ $customer_id ] = true;
				}
			}
		}
	}

	$result = array();
	if ( 'any' === $orders ) {
		$result = $base;
	} elseif ( 'ordered' === $orders || 'recent' === $orders ) {
		foreach ( $base as $user_id => $unused ) {
			if ( isset( $has_ordered[ $user_id ] ) ) {
				$result[ $user_id ] = true;
			}
		}
	} else {
		foreach ( $base as $user_id => $unused ) {
			if ( ! isset( $has_ordered[ $user_id ] ) ) {
				$result[ $user_id ] = true;
			}
		}
	}

	if ( $consent ) {
		if ( $hpos ) {
			$orders_table = $wpdb->prefix . 'wc_orders';
			$orders_meta_table = $wpdb->prefix . 'wc_orders_meta';
			$sql = $wpdb->prepare(
				"SELECT o.customer_id, o.id, o.date_created_gmt, m.meta_value AS opt_in FROM {$orders_table} o INNER JOIN {$orders_meta_table} m ON m.order_id = o.id WHERE o.type = 'shop_order' AND o.customer_id > %d AND m.meta_key = '_rea_marketing_opt_in' AND m.meta_value IN ('yes','no') ORDER BY o.date_created_gmt ASC, o.id ASC",
				0
			);
		} else {
			$posts_table = $wpdb->posts;
			$postmeta_table = $wpdb->postmeta;
			$sql = $wpdb->prepare(
				"SELECT cm.meta_value AS customer_id, p.ID AS order_id, p.post_date_gmt AS date_created_gmt, pm.meta_value AS opt_in FROM {$posts_table} p INNER JOIN {$postmeta_table} pm ON pm.post_id = p.ID INNER JOIN {$postmeta_table} cm ON cm.post_id = p.ID WHERE p.post_type = 'shop_order' AND pm.meta_key = '_rea_marketing_opt_in' AND pm.meta_value IN ('yes','no') AND cm.meta_key = '_customer_user' AND cm.meta_value + 0 > %d ORDER BY p.post_date_gmt ASC, p.ID ASC",
				0
			);
		}

		$rows = $wpdb->get_results( $sql );
		$latest = array();

		if ( is_array( $rows ) ) {
			foreach ( $rows as $row ) {
				$customer_id = isset( $row->customer_id ) ? absint( $row->customer_id ) : 0;
				if ( 0 >= $customer_id ) {
					continue;
				}

				$opt_in = isset( $row->opt_in ) ? (string) $row->opt_in : '';
				if ( 'yes' === $opt_in || 'no' === $opt_in ) {
					$latest[ $customer_id ] = ( 'yes' === $opt_in );
				}
			}
		}

		$consent_yes = array();
		foreach ( $latest as $customer_id => $is_yes ) {
			if ( $is_yes ) {
				$consent_yes[ $customer_id ] = true;
			}
		}

		foreach ( array_keys( $result ) as $user_id ) {
			if ( ! isset( $consent_yes[ $user_id ] ) ) {
				unset( $result[ $user_id ] );
			}
		}
	}

	$ids = array();
	foreach ( array_keys( $result ) as $user_id ) {
		$user_id = absint( $user_id );
		if ( 0 < $user_id ) {
			$ids[ $user_id ] = true;
		}
	}

	$ids = array_map( 'intval', array_keys( $ids ) );
	sort( $ids, SORT_NUMERIC );

	if ( 100000 < count( $ids ) ) {
		$GLOBALS['rea_announce_segment_truncated'] = true;
		$ids = array_slice( $ids, 0, 100000 );
	}

	return array_values( $ids );
}

/**
 * Redirect back to the announcements screen with an error reason.
 *
 * @param string $reason Error reason.
 * @param array  $extra Extra query args.
 * @return void
 */
function rea_announce_redirect_error( $reason, $extra = array() ) {
	$allowed = array( 'invalid_input', 'no_recipients', 'backend_unreachable', 'backend_rejected', 'partial', 'forbidden' );
	if ( ! in_array( $reason, $allowed, true ) ) {
		$reason = 'invalid_input';
	}

	$args = array(
		'status' => 'error',
		'reason' => $reason,
	);
	if ( is_array( $extra ) ) {
		$args = array_merge( $args, $extra );
	}

	wp_safe_redirect(
		add_query_arg(
			$args,
			admin_url( 'admin.php?page=rea-announcements' )
		)
	);
	exit;
}

/**
 * Append an entry to the announcement log, newest first, capped at 30 entries.
 *
 * @param array $entry Log entry.
 * @return void
 */
function rea_announce_append_log( $entry ) {
	$log = get_option( 'rea_announcement_log', array() );
	if ( ! is_array( $log ) ) {
		$log = array();
	}

	array_unshift( $log, $entry );
	$log = array_slice( $log, 0, 30 );
	update_option( 'rea_announcement_log', $log, false );

	if ( function_exists( 'rea_backoffice_record_monthly' ) && is_array( $entry ) ) {
		rea_backoffice_record_monthly( $entry );
	}
}

/**
 * POST a payload to the backend announcement endpoint.
 *
 * @param array $payload Request payload.
 * @return array
 */
function rea_announce_post_payload( $payload ) {
	$response = wp_remote_post(
		untrailingslashit( REA_BACKEND_URL ) . '/api/notifications/announce',
		array(
			'timeout'     => 20,
			'redirection' => 0,
			'headers'     => array(
				'Content-Type' => 'application/json',
				'X-REA-Secret' => REA_AUTH_SECRET,
			),
			'body'        => wp_json_encode( $payload ),
		)
	);

	if ( is_wp_error( $response ) ) {
		return array( 'error' => 'backend_unreachable' );
	}

	$status_code = (int) wp_remote_retrieve_response_code( $response );
	if ( 200 > $status_code || 300 <= $status_code ) {
		return array(
			'error' => 'backend_rejected',
			'http'  => $status_code,
		);
	}

	$data = json_decode( wp_remote_retrieve_body( $response ), true );
	$delivered = 0;
	$created = false;
	if ( is_array( $data ) ) {
		if ( isset( $data['delivered'] ) && is_numeric( $data['delivered'] ) ) {
			$delivered = (int) $data['delivered'];
		}
		if ( isset( $data['created'] ) ) {
			$created = (bool) $data['created'];
		}
	}

	return array(
		'ok'        => true,
		'delivered' => $delivered,
		'created'   => $created,
	);
}

/**
 * AJAX handler for counting segment recipients.
 *
 * @return void
 */
function rea_announce_preview() {
	if ( ! current_user_can( 'manage_woocommerce' ) ) {
		wp_send_json_error( array( 'message' => 'forbidden' ), 403 );
	}

	check_ajax_referer( 'rea_announce_preview', 'nonce' );

	$type = isset( $_POST['type'] ) && is_string( $_POST['type'] ) ? sanitize_key( wp_unslash( $_POST['type'] ) ) : '';
	$types = rea_announce_types();
	if ( ! isset( $types[ $type ] ) ) {
		wp_send_json_error( array( 'message' => 'invalid_input' ), 400 );
	}

	$segment = rea_announce_read_segment_args( $type );
	if ( null === $segment ) {
		wp_send_json_error( array( 'message' => 'invalid_input' ), 400 );
	}

	$ids = rea_announce_resolve_segment( $segment['consent'], $segment['orders'], $segment['days'] );
	wp_send_json_success( array( 'count' => count( $ids ) ) );
}
add_action( 'wp_ajax_rea_announce_preview', 'rea_announce_preview' );

/**
 * Render the announcements admin page.
 *
 * @return void
 */
function rea_announce_render_page() {
	if ( ! current_user_can( 'manage_woocommerce' ) ) {
		wp_die( esc_html( 'คุณไม่มีสิทธิ์เข้าถึงหน้านี้' ), '', array( 'response' => 403 ) );
	}

	$status = '';
	if ( isset( $_GET['status'] ) && is_string( $_GET['status'] ) ) {
		$status = sanitize_key( wp_unslash( $_GET['status'] ) );
	}

	$truncated_notice = false;
	if ( isset( $_GET['truncated'] ) && is_scalar( $_GET['truncated'] ) ) {
		$truncated_notice = 1 === absint( wp_unslash( $_GET['truncated'] ) );
	}

	$types = rea_announce_types();

	$backend_ready = defined( 'REA_BACKEND_URL' )
		&& is_string( REA_BACKEND_URL )
		&& '' !== REA_BACKEND_URL
		&& defined( 'REA_AUTH_SECRET' )
		&& is_string( REA_AUTH_SECRET )
		&& '' !== REA_AUTH_SECRET;
	?>
	<div class="wrap">
		<h1><?php echo esc_html( 'ประกาศถึงลูกค้า' ); ?></h1>
		<?php
		if ( 'ok' === $status ) {
			$delivered = 0;
			if ( isset( $_GET['delivered'] ) && is_scalar( $_GET['delivered'] ) ) {
				$delivered = absint( wp_unslash( $_GET['delivered'] ) );
			}
			$created = 1;
			if ( isset( $_GET['created'] ) && is_scalar( $_GET['created'] ) ) {
				$created = (int) wp_unslash( $_GET['created'] );
			}

			if ( 0 === $created ) {
				?>
				<div class="notice notice-info is-dismissible"><p><?php echo esc_html( 'ประกาศนี้เคยส่งไปแล้ว ไม่ส่งซ้ำ' ); ?></p></div>
				<?php
			} else {
				?>
				<div class="notice notice-success is-dismissible"><p><?php echo esc_html( 'ส่งประกาศแล้ว ถึง ' . $delivered . ' คน' ); ?></p></div>
				<?php
			}
		} elseif ( 'error' === $status ) {
			$reason = '';
			if ( isset( $_GET['reason'] ) && is_string( $_GET['reason'] ) ) {
				$reason = sanitize_key( wp_unslash( $_GET['reason'] ) );
			}

			$reasons = array(
				'invalid_input'       => 'ข้อมูลที่กรอกไม่ถูกต้อง',
				'no_recipients'       => 'ไม่พบผู้รับในกลุ่มนี้',
				'backend_unreachable' => 'ติดต่อระบบหลังบ้านไม่ได้',
				'backend_rejected'    => 'ระบบหลังบ้านปฏิเสธคำขอ',
				'partial'             => 'ส่งได้บางส่วนก่อนเกิดข้อผิดพลาด ลองกดส่งซ้ำ ผู้ที่ได้รับแล้วจะไม่ได้รับซ้ำ',
				'forbidden'           => 'ไม่มีสิทธิ์ส่งประกาศ',
			);

			if ( isset( $reasons[ $reason ] ) ) {
				$message = 'ส่งประกาศไม่สำเร็จ: ' . $reasons[ $reason ];

				if ( 'partial' === $reason && isset( $_GET['delivered'] ) && is_scalar( $_GET['delivered'] ) ) {
					$delivered = absint( wp_unslash( $_GET['delivered'] ) );
					$message .= ' (ส่งแล้ว ' . $delivered . ' คน)';
				}

				if ( 'backend_rejected' === $reason && isset( $_GET['http'] ) && is_scalar( $_GET['http'] ) ) {
					$http_status = absint( wp_unslash( $_GET['http'] ) );
					$message .= ' (HTTP ' . $http_status . ')';
				}
				?>
				<div class="notice notice-error is-dismissible"><p><?php echo esc_html( $message ); ?></p></div>
				<?php
			}
		}

		if ( $truncated_notice ) {
			?>
			<div class="notice notice-warning is-dismissible"><p><?php echo esc_html( 'กลุ่มมีผู้รับเกิน 100,000 คน ระบบส่งเฉพาะ 100,000 คนแรก' ); ?></p></div>
			<?php
		}

		if ( ! $backend_ready ) {
			?>
			<div class="notice notice-error"><p><?php echo esc_html( 'ยังไม่ได้ตั้งค่า REA_BACKEND_URL หรือ REA_AUTH_SECRET ใน wp-config.php' ); ?></p></div>
			<?php
		} else {
			$idempotency_key = wp_generate_uuid4();
			if ( isset( $_GET['retry_key'] ) && is_string( $_GET['retry_key'] ) ) {
				$retry_key = sanitize_text_field( wp_unslash( $_GET['retry_key'] ) );
				if ( 1 === preg_match( '/^[A-Za-z0-9_-]{8,64}$/', $retry_key ) ) {
					$idempotency_key = $retry_key;
				}
			}

			$groups = array();
			foreach ( $types as $type_value => $type_info ) {
				$group_name = $type_info['group'];
				if ( ! isset( $groups[ $group_name ] ) ) {
					$groups[ $group_name ] = array();
				}
				$groups[ $group_name ][ $type_value ] = $type_info['label'];
			}
			?>
			<form method="post" action="<?php echo esc_url( admin_url( 'admin-post.php' ) ); ?>" id="rea-announce-form">
				<input type="hidden" name="action" value="rea_send_announcement" />
				<?php wp_nonce_field( 'rea_send_announcement' ); ?>
				<input type="hidden" name="idempotency_key" value="<?php echo esc_attr( $idempotency_key ); ?>" />
				<table class="form-table" role="presentation">
					<tr>
						<th scope="row"><label for="rea-announce-type"><?php echo esc_html( 'ชนิดประกาศ' ); ?></label></th>
						<td>
							<select id="rea-announce-type" name="type" required>
								<?php foreach ( $groups as $group_name => $group_types ) : ?>
									<optgroup label="<?php echo esc_attr( $group_name ); ?>">
										<?php foreach ( $group_types as $value => $label ) : ?>
											<option value="<?php echo esc_attr( $value ); ?>"><?php echo esc_html( $label ); ?></option>
										<?php endforeach; ?>
									</optgroup>
								<?php endforeach; ?>
							</select>
						</td>
					</tr>
					<tr>
						<th scope="row"><?php echo esc_html( 'ผู้รับ' ); ?></th>
						<td>
							<fieldset>
								<label><input type="radio" name="audience" value="all" checked="checked" /> <?php echo esc_html( 'ลูกค้าทุกคน' ); ?></label><br />
								<label><input type="radio" name="audience" value="segment" /> <?php echo esc_html( 'ลูกค้าตามกลุ่ม' ); ?></label><br />
								<label><input type="radio" name="audience" value="user" /> <?php echo esc_html( 'ลูกค้าเฉพาะราย' ); ?></label>
								<p>
									<label for="rea-announce-user-id"><?php echo esc_html( 'WordPress user ID' ); ?></label>
									<input type="number" id="rea-announce-user-id" name="user_id" min="1" step="1" disabled="disabled" />
								</p>
							</fieldset>
							<p id="rea-announce-all-warning" style="display: none; color: #b32d2e;"><?php echo esc_html( 'ส่งถึงทุกคนโดยไม่กรองความยินยอม ควรเลือก ลูกค้าตามกลุ่ม แล้วติ๊ก เฉพาะผู้ที่ยินยอมรับการตลาด' ); ?></p>
						</td>
					</tr>
					<tr id="rea-announce-segment-row" style="display: none;">
						<th scope="row"><?php echo esc_html( 'กลุ่มลูกค้า' ); ?></th>
						<td>
							<div id="rea-announce-seg-consent-wrap" style="display: none;">
								<label><input type="checkbox" id="rea-announce-seg-consent" name="seg_consent" value="1" checked="checked" /> <?php echo esc_html( 'เฉพาะผู้ที่ยินยอมรับการตลาด' ); ?></label>
							</div>
							<p>
								<label for="rea-announce-seg-orders"><?php echo esc_html( 'ประวัติการสั่งซื้อ' ); ?></label>
								<select id="rea-announce-seg-orders" name="seg_orders">
									<option value="any"><?php echo esc_html( 'ทั้งหมด' ); ?></option>
									<option value="ordered"><?php echo esc_html( 'เคยสั่งซื้อแล้ว' ); ?></option>
									<option value="never"><?php echo esc_html( 'ยังไม่เคยสั่งซื้อ' ); ?></option>
									<option value="recent"><?php echo esc_html( 'สั่งซื้อภายในช่วงเวลาที่กำหนด' ); ?></option>
								</select>
							</p>
							<p id="rea-announce-seg-days-wrap" style="display: none;">
								<label for="rea-announce-seg-days"><?php echo esc_html( 'ภายใน (วัน)' ); ?></label>
								<input type="number" id="rea-announce-seg-days" name="seg_days" min="1" max="365" step="1" value="30" />
							</p>
							<p class="description"><?php echo esc_html( 'ความยินยอมถูกบันทึกตอนสั่งซื้อ จึงไม่มีข้อมูลสำหรับคนที่ยังไม่เคยสั่งซื้อ.' ); ?></p>
							<p>
								<button type="button" class="button" id="rea-announce-preview-btn"><?php echo esc_html( 'นับจำนวนผู้รับ' ); ?></button>
								<span id="rea-announce-preview-result" aria-live="polite"></span>
							</p>
						</td>
					</tr>
					<tr>
						<th scope="row"><label for="rea-announce-title"><?php echo esc_html( 'หัวข้อ' ); ?></label></th>
						<td>
							<input type="text" id="rea-announce-title" name="title" maxlength="120" required class="regular-text" />
						</td>
					</tr>
					<tr>
						<th scope="row"><label for="rea-announce-body"><?php echo esc_html( 'เนื้อหา' ); ?></label></th>
						<td>
							<textarea id="rea-announce-body" name="body" maxlength="500" rows="5" class="large-text"></textarea>
						</td>
					</tr>
					<tr>
						<th scope="row"><label for="rea-announce-href"><?php echo esc_html( 'ลิงก์' ); ?></label></th>
						<td>
							<input type="text" id="rea-announce-href" name="href" maxlength="200" placeholder="/products/" class="regular-text" />
							<p class="description"><?php echo esc_html( 'ลิงก์ภายในร้านเท่านั้น ต้องขึ้นต้นด้วย /' ); ?></p>
						</td>
					</tr>
					<tr id="rea-announce-coupon-row" style="display: none;">
						<th scope="row"><label for="rea-announce-coupon-code"><?php echo esc_html( 'รหัสคูปอง' ); ?></label></th>
						<td>
							<input type="text" id="rea-announce-coupon-code" name="coupon_code" maxlength="40" class="regular-text" disabled="disabled" />
							<p class="description"><?php echo esc_html( 'ตัวอักษรอังกฤษ ตัวเลข _ - เท่านั้น' ); ?></p>
						</td>
					</tr>
					<tr id="rea-announce-severity-row" style="display: none;">
						<th scope="row"><label for="rea-announce-severity"><?php echo esc_html( 'ระดับความสำคัญ' ); ?></label></th>
						<td>
							<select id="rea-announce-severity" name="severity" disabled="disabled">
								<option value="info"><?php echo esc_html( 'ข้อมูล' ); ?></option>
								<option value="warning"><?php echo esc_html( 'โปรดทราบ' ); ?></option>
								<option value="critical"><?php echo esc_html( 'สำคัญ' ); ?></option>
							</select>
						</td>
					</tr>
					<tr id="rea-announce-expires-row">
						<th scope="row"><label for="rea-announce-expires-at"><?php echo esc_html( 'เวลาหมดอายุ' ); ?></label></th>
						<td>
							<input type="datetime-local" id="rea-announce-expires-at" name="expires_at" />
							<p class="description"><?php echo esc_html( 'เวลาตามเขตเวลาของไซต์' ); ?></p>
						</td>
					</tr>
					<tr>
						<th scope="row"></th>
						<td>
							<button type="submit" class="button button-primary"><?php echo esc_html( 'ส่งประกาศ' ); ?></button>
						</td>
					</tr>
				</table>
			</form>
			<script>
			(function () {
				var form = document.getElementById('rea-announce-form');
				if (!form) {
					return;
				}
				var typeSelect = document.getElementById('rea-announce-type');
				var couponRow = document.getElementById('rea-announce-coupon-row');
				var couponInput = document.getElementById('rea-announce-coupon-code');
				var severityRow = document.getElementById('rea-announce-severity-row');
				var severityInput = document.getElementById('rea-announce-severity');
				var expiresRow = document.getElementById('rea-announce-expires-row');
				var expiresInput = document.getElementById('rea-announce-expires-at');
				var userInput = document.getElementById('rea-announce-user-id');
				var audienceInputs = form.querySelectorAll('input[name="audience"]');
				var segmentRow = document.getElementById('rea-announce-segment-row');
				var segConsentWrap = document.getElementById('rea-announce-seg-consent-wrap');
				var segConsent = document.getElementById('rea-announce-seg-consent');
				var segOrders = document.getElementById('rea-announce-seg-orders');
				var segDaysWrap = document.getElementById('rea-announce-seg-days-wrap');
				var segDays = document.getElementById('rea-announce-seg-days');
				var previewBtn = document.getElementById('rea-announce-preview-btn');
				var previewResult = document.getElementById('rea-announce-preview-result');
				var allWarning = document.getElementById('rea-announce-all-warning');
				var previewUrl = <?php echo wp_json_encode( admin_url( 'admin-ajax.php' ) ); ?>;
				var previewNonce = <?php echo wp_json_encode( wp_create_nonce( 'rea_announce_preview' ) ); ?>;
				var lastCount = null;

				function getAudience() {
					var selected = form.querySelector('input[name="audience"]:checked');
					return selected ? selected.value : 'all';
				}

				function updateFields() {
					var type = typeSelect.value;
					var isCoupon = 'coupon' === type;
					var isSystem = 0 === type.indexOf('system_');
					var isCampaign = ('campaign_new' === type || 'campaign_ending' === type || 'coupon' === type);
					var isEnding = 'campaign_ending' === type;
					var audience = getAudience();
					var isSegment = 'segment' === audience;
					var isRecent = 'recent' === segOrders.value;

					couponRow.style.display = isCoupon ? '' : 'none';
					couponInput.disabled = !isCoupon;

					severityRow.style.display = isSystem ? '' : 'none';
					severityInput.disabled = !isSystem;

					expiresRow.style.display = isSystem ? 'none' : '';
					expiresInput.disabled = isSystem;
					expiresInput.required = isEnding;

					userInput.disabled = 'user' !== audience;
					userInput.required = 'user' === audience;

					segmentRow.style.display = isSegment ? '' : 'none';
					segOrders.disabled = !isSegment;

					segDaysWrap.style.display = (isSegment && isRecent) ? '' : 'none';
					segDays.disabled = !(isSegment && isRecent);

					var showConsent = isSegment && isCampaign;
					segConsentWrap.style.display = showConsent ? '' : 'none';
					segConsent.disabled = !showConsent;

					previewBtn.disabled = !isSegment;

					allWarning.style.display = (!isSegment && 'all' === audience && isCampaign) ? '' : 'none';
				}

				previewBtn.addEventListener('click', function () {
					if (previewBtn.disabled) {
						return;
					}

					var formData = new FormData();
					formData.append('action', 'rea_announce_preview');
					formData.append('nonce', previewNonce);
					formData.append('type', typeSelect.value);
					formData.append('seg_consent', segConsent.checked ? '1' : '0');
					formData.append('seg_orders', segOrders.value);
					formData.append('seg_days', segDays.value);

					previewBtn.disabled = true;
					previewResult.textContent = 'กำลังนับ...';

					fetch(previewUrl, {
						method: 'POST',
						credentials: 'same-origin',
						body: formData
					}).then(function (response) {
						return response.json();
					}).then(function (json) {
						if (json && json.success && json.data && typeof json.data.count !== 'undefined') {
							var count = parseInt(json.data.count, 10);
							if (isNaN(count) || count < 0) {
								count = 0;
							}
							lastCount = count;
							previewResult.textContent = count > 0 ? 'ผู้รับประมาณ ' + count + ' คน' : 'ไม่พบผู้รับ';
						} else {
							lastCount = null;
							previewResult.textContent = 'ไม่สามารถนับจำนวนได้';
						}
						previewBtn.disabled = false;
					}).catch(function () {
						lastCount = null;
						previewResult.textContent = 'ไม่สามารถนับจำนวนได้';
						previewBtn.disabled = false;
					});
				});

				typeSelect.addEventListener('change', function () {
					lastCount = null;
					previewResult.textContent = '';
					updateFields();
				});

				Array.prototype.forEach.call(audienceInputs, function (input) {
					input.addEventListener('change', updateFields);
				});

				segConsent.addEventListener('change', function () {
					lastCount = null;
					previewResult.textContent = '';
				});

				segOrders.addEventListener('change', function () {
					lastCount = null;
					previewResult.textContent = '';
					updateFields();
				});

				segDays.addEventListener('input', function () {
					lastCount = null;
					previewResult.textContent = '';
				});

				form.addEventListener('submit', function (event) {
					var audience = getAudience();
					if ('all' === audience) {
						if (!window.confirm('ส่งประกาศนี้ถึงลูกค้าทุกคนใช่หรือไม่')) {
							event.preventDefault();
						}
					} else if ('segment' === audience) {
						var message = lastCount !== null
							? 'ส่งประกาศนี้ถึงประมาณ ' + lastCount + ' คนใช่หรือไม่'
							: 'ส่งประกาศนี้ถึงลูกค้าตามกลุ่มใช่หรือไม่';
						if (!window.confirm(message)) {
							event.preventDefault();
						}
					}
				});

				updateFields();
			})();
			</script>
			<?php
		}
		?>

		<h2><?php echo esc_html( 'ประกาศล่าสุด' ); ?></h2>
		<?php
		$log = get_option( 'rea_announcement_log', array() );
		if ( ! is_array( $log ) ) {
			$log = array();
		}
		?>
		<table class="widefat striped">
			<thead>
				<tr>
					<th><?php echo esc_html( 'เวลา' ); ?></th>
					<th><?php echo esc_html( 'หมวด/ชนิด' ); ?></th>
					<th><?php echo esc_html( 'หัวข้อ' ); ?></th>
					<th><?php echo esc_html( 'ผู้รับ' ); ?></th>
					<th><?php echo esc_html( 'ส่งถึง' ); ?></th>
					<th><?php echo esc_html( 'ผล' ); ?></th>
				</tr>
			</thead>
			<tbody>
				<?php if ( empty( $log ) ) : ?>
					<tr>
						<td colspan="6"><?php echo esc_html( 'ยังไม่มีประกาศ' ); ?></td>
					</tr>
				<?php else : ?>
					<?php foreach ( $log as $entry ) : ?>
						<?php
						if ( ! is_array( $entry ) ) {
							continue;
						}

						$entry_type = isset( $entry['type'] ) && is_string( $entry['type'] ) ? $entry['type'] : '';
						$type_label = isset( $types[ $entry_type ]['label'] ) ? $types[ $entry_type ]['label'] : $entry_type;
						$entry_time = isset( $entry['time'] ) ? (int) $entry['time'] : 0;
						$entry_title = isset( $entry['title'] ) && is_string( $entry['title'] ) ? $entry['title'] : '';
						$entry_audience = isset( $entry['audience'] ) && is_string( $entry['audience'] ) ? $entry['audience'] : 'all';
						$entry_user_id = isset( $entry['user_id'] ) && is_scalar( $entry['user_id'] ) ? absint( $entry['user_id'] ) : 0;
						$entry_delivered = isset( $entry['delivered'] ) && is_scalar( $entry['delivered'] ) ? absint( $entry['delivered'] ) : 0;
						$entry_ok = ! empty( $entry['ok'] );

						if ( 'user' === $entry_audience ) {
							$recipient = 'ผู้ใช้ #' . $entry_user_id;
						} elseif ( 'segment' === $entry_audience ) {
							$segment_description = isset( $entry['segment_description'] ) && is_string( $entry['segment_description'] ) ? $entry['segment_description'] : '';
							$segment_count = isset( $entry['segment_count'] ) && is_scalar( $entry['segment_count'] ) ? absint( $entry['segment_count'] ) : 0;
							$recipient = 'กลุ่ม: ' . $segment_description . ' (' . $segment_count . ' คน)';
						} else {
							$recipient = 'ทุกคน';
						}

						$result = $entry_ok ? 'สำเร็จ' : 'ไม่สำเร็จ';
						?>
						<tr>
							<td><?php echo esc_html( (string) wp_date( 'Y-m-d H:i', $entry_time ) ); ?></td>
							<td><?php echo esc_html( $type_label ); ?></td>
							<td><?php echo esc_html( $entry_title ); ?></td>
							<td><?php echo esc_html( $recipient ); ?></td>
							<td><?php echo esc_html( (string) $entry_delivered ); ?></td>
							<td><?php echo esc_html( $result ); ?></td>
						</tr>
					<?php endforeach; ?>
				<?php endif; ?>
			</tbody>
		</table>
	</div>
	<?php
}

/**
 * Handle the announcement form submission.
 *
 * @return void
 */
function rea_announce_handle_submit() {
	if ( ! current_user_can( 'manage_woocommerce' ) ) {
		rea_announce_redirect_error( 'forbidden' );
	}

	check_admin_referer( 'rea_send_announcement' );

	$type = isset( $_POST['type'] ) && is_string( $_POST['type'] ) ? sanitize_key( wp_unslash( $_POST['type'] ) ) : '';
	$types = rea_announce_types();
	if ( ! isset( $types[ $type ] ) ) {
		rea_announce_redirect_error( 'invalid_input' );
	}

	$audience = isset( $_POST['audience'] ) && is_string( $_POST['audience'] ) ? sanitize_key( wp_unslash( $_POST['audience'] ) ) : '';
	if ( ! in_array( $audience, array( 'all', 'segment', 'user' ), true ) ) {
		rea_announce_redirect_error( 'invalid_input' );
	}

	$user_id = 0;
	if ( 'user' === $audience ) {
		$user_id_raw = isset( $_POST['user_id'] ) && is_scalar( $_POST['user_id'] ) ? wp_unslash( $_POST['user_id'] ) : '';
		$user_id = absint( $user_id_raw );
		if ( 1 > $user_id || false === get_userdata( $user_id ) ) {
			rea_announce_redirect_error( 'invalid_input' );
		}
	}

	$segment = null;
	if ( 'segment' === $audience ) {
		$segment = rea_announce_read_segment_args( $type );
		if ( null === $segment ) {
			rea_announce_redirect_error( 'invalid_input' );
		}
	}

	$title_raw = isset( $_POST['title'] ) && is_string( $_POST['title'] ) ? wp_unslash( $_POST['title'] ) : '';
	$title = trim( sanitize_text_field( $title_raw ) );
	$title_length = mb_strlen( $title );
	if ( 1 > $title_length || 120 < $title_length ) {
		rea_announce_redirect_error( 'invalid_input' );
	}

	$body_raw = isset( $_POST['body'] ) && is_string( $_POST['body'] ) ? wp_unslash( $_POST['body'] ) : '';
	$body = sanitize_textarea_field( $body_raw );
	if ( 500 < mb_strlen( $body ) ) {
		rea_announce_redirect_error( 'invalid_input' );
	}

	$href_raw = isset( $_POST['href'] ) && is_string( $_POST['href'] ) ? wp_unslash( $_POST['href'] ) : '';
	$href = trim( sanitize_text_field( $href_raw ) );
	if ( '' !== $href ) {
		$href_length = strlen( $href );
		if ( 200 < $href_length || '/' !== substr( $href, 0, 1 ) || '//' === substr( $href, 0, 2 ) || false !== strpos( $href, '://' ) || false !== strpos( $href, '\\' ) ) {
			rea_announce_redirect_error( 'invalid_input' );
		}
	}

	$coupon_code = '';
	if ( 'coupon' === $type ) {
		$coupon_raw = isset( $_POST['coupon_code'] ) && is_string( $_POST['coupon_code'] ) ? wp_unslash( $_POST['coupon_code'] ) : '';
		$coupon_code = sanitize_text_field( $coupon_raw );
		if ( '' !== $coupon_code && 1 !== preg_match( '/^[A-Za-z0-9_-]{1,40}$/', $coupon_code ) ) {
			rea_announce_redirect_error( 'invalid_input' );
		}
	}

	$is_system = 0 === strpos( $type, 'system_' );
	$severity = '';
	if ( $is_system ) {
		$severity_raw = isset( $_POST['severity'] ) && is_string( $_POST['severity'] ) ? wp_unslash( $_POST['severity'] ) : '';
		$severity = sanitize_key( $severity_raw );
		if ( '' === $severity ) {
			// Same defaults as the backend: security notices are a warning, the rest are info.
			$severity = 'system_security' === $type ? 'warning' : 'info';
		}
		if ( ! in_array( $severity, array( 'info', 'warning', 'critical' ), true ) ) {
			rea_announce_redirect_error( 'invalid_input' );
		}
	}

	$expires_at = '';
	if ( ! $is_system ) {
		$expires_raw = isset( $_POST['expires_at'] ) && is_string( $_POST['expires_at'] ) ? trim( sanitize_text_field( wp_unslash( $_POST['expires_at'] ) ) ) : '';
		if ( '' === $expires_raw ) {
			if ( 'campaign_ending' === $type ) {
				rea_announce_redirect_error( 'invalid_input' );
			}
		} else {
			try {
				$expires_dt = new DateTimeImmutable( $expires_raw, wp_timezone() );
			} catch ( Exception $e ) {
				rea_announce_redirect_error( 'invalid_input' );
			}

			if ( time() >= $expires_dt->getTimestamp() ) {
				rea_announce_redirect_error( 'invalid_input' );
			}

			$expires_utc = $expires_dt->setTimezone( new DateTimeZone( 'UTC' ) );
			$expires_at = gmdate( 'Y-m-d\TH:i:s\Z', $expires_utc->getTimestamp() );
		}
	}

	$idempotency_key = isset( $_POST['idempotency_key'] ) && is_string( $_POST['idempotency_key'] ) ? sanitize_text_field( wp_unslash( $_POST['idempotency_key'] ) ) : '';
	if ( 1 !== preg_match( '/^[A-Za-z0-9_-]{8,64}$/', $idempotency_key ) ) {
		rea_announce_redirect_error( 'invalid_input' );
	}

	$segment_ids = array();
	$segment_description = '';
	$segment_count = 0;
	$segment_truncated = false;
	if ( 'segment' === $audience ) {
		$segment_ids = rea_announce_resolve_segment( $segment['consent'], $segment['orders'], $segment['days'] );
		$segment_truncated = ! empty( $GLOBALS['rea_announce_segment_truncated'] );
		$segment_count = count( $segment_ids );
		if ( 0 === $segment_count ) {
			rea_announce_redirect_error( 'no_recipients' );
		}
		$segment_description = rea_announce_segment_description( $type, $segment['consent'], $segment['orders'], $segment['days'] );
	}

	if ( ! defined( 'REA_BACKEND_URL' ) || ! is_string( REA_BACKEND_URL ) || '' === REA_BACKEND_URL || ! defined( 'REA_AUTH_SECRET' ) || ! is_string( REA_AUTH_SECRET ) || '' === REA_AUTH_SECRET ) {
		rea_announce_redirect_error( 'backend_unreachable' );
	}

	$base_payload = array(
		'type'  => $type,
		'title' => $title,
	);
	if ( '' !== $body ) {
		$base_payload['body'] = $body;
	}
	if ( '' !== $href ) {
		$base_payload['href'] = $href;
	}
	if ( 'coupon' === $type && '' !== $coupon_code ) {
		$base_payload['coupon_code'] = $coupon_code;
	}
	if ( $is_system && '' !== $severity ) {
		$base_payload['severity'] = $severity;
	}
	if ( '' !== $expires_at ) {
		$base_payload['expires_at'] = $expires_at;
	}

	if ( 'segment' === $audience ) {
		$chunks = array_chunk( $segment_ids, 2000 );
		$delivered_sum = 0;
		$all_ok = true;
		$all_created_false = true;
		$failed = array();
		$chunk_number = 0;

		$key_base = $idempotency_key;
		if ( 56 < strlen( $key_base ) ) {
			$key_base = substr( $key_base, 0, 56 );
		}

		foreach ( $chunks as $chunk ) {
			$chunk_number++;
			$payload = array(
				'audience' => 'users',
				'user_ids' => array_values( array_map( 'intval', $chunk ) ),
			);
			$payload = array_merge( $payload, $base_payload );
			$payload['idempotency_key'] = $key_base . '-' . $chunk_number;

			$result = rea_announce_post_payload( $payload );
			if ( ! empty( $result['error'] ) ) {
				$all_ok = false;
				$failed = $result;
				$failed['chunk'] = $chunk_number;
				break;
			}

			if ( isset( $result['delivered'] ) && is_numeric( $result['delivered'] ) ) {
				$delivered_sum += (int) $result['delivered'];
			}
			if ( ! empty( $result['created'] ) ) {
				$all_created_false = false;
			}
		}

		rea_announce_append_log(
			array(
				'time'                => time(),
				'admin_id'            => get_current_user_id(),
				'type'                => $type,
				'title'               => $title,
				'audience'            => 'segment',
				'segment_description' => $segment_description,
				'segment_count'       => $segment_count,
				'delivered'           => $delivered_sum,
				'ok'                  => $all_ok,
			)
		);

		if ( ! $all_ok ) {
			$extra = array();
			if ( $segment_truncated ) {
				$extra['truncated'] = 1;
			}

			if ( isset( $failed['chunk'] ) && 1 === (int) $failed['chunk'] ) {
				if ( isset( $failed['error'] ) && 'backend_rejected' === $failed['error'] ) {
					if ( isset( $failed['http'] ) && is_numeric( $failed['http'] ) ) {
						$extra['http'] = absint( $failed['http'] );
					}
					rea_announce_redirect_error( 'backend_rejected', $extra );
				}
				rea_announce_redirect_error( 'backend_unreachable', $extra );
			}

			$extra['delivered'] = $delivered_sum;
			$extra['retry_key'] = $idempotency_key;
			rea_announce_redirect_error( 'partial', $extra );
		}

		$extra = array(
			'delivered' => $delivered_sum,
			'created'   => $all_created_false ? 0 : 1,
		);
		if ( $segment_truncated ) {
			$extra['truncated'] = 1;
		}

		wp_safe_redirect(
			add_query_arg(
				array_merge(
					array( 'status' => 'ok' ),
					$extra
				),
				admin_url( 'admin.php?page=rea-announcements' )
			)
		);
		exit;
	}

	$payload = array(
		'audience' => $audience,
	);
	if ( 'user' === $audience ) {
		$payload['user_id'] = $user_id;
	}
	$payload = array_merge( $payload, $base_payload );
	$payload['idempotency_key'] = $idempotency_key;

	$result = rea_announce_post_payload( $payload );

	if ( ! empty( $result['error'] ) ) {
		rea_announce_append_log(
			array(
				'time'      => time(),
				'admin_id'  => get_current_user_id(),
				'type'      => $type,
				'title'     => $title,
				'audience'  => $audience,
				'user_id'   => $user_id,
				'delivered' => 0,
				'ok'        => false,
			)
		);

		if ( isset( $result['error'] ) && 'backend_rejected' === $result['error'] ) {
			$extra = array();
			if ( isset( $result['http'] ) && is_numeric( $result['http'] ) ) {
				$extra['http'] = absint( $result['http'] );
			}
			rea_announce_redirect_error( 'backend_rejected', $extra );
		}
		rea_announce_redirect_error( 'backend_unreachable' );
	}

	$delivered = 0;
	$created = false;
	if ( isset( $result['delivered'] ) && is_numeric( $result['delivered'] ) ) {
		$delivered = (int) $result['delivered'];
	}
	if ( isset( $result['created'] ) ) {
		$created = (bool) $result['created'];
	}

	rea_announce_append_log(
		array(
			'time'      => time(),
			'admin_id'  => get_current_user_id(),
			'type'      => $type,
			'title'     => $title,
			'audience'  => $audience,
			'user_id'   => $user_id,
			'delivered' => $delivered,
			'ok'        => true,
		)
	);

	wp_safe_redirect(
		add_query_arg(
			array(
				'status'    => 'ok',
				'delivered' => $delivered,
				'created'   => $created ? 1 : 0,
			),
			admin_url( 'admin.php?page=rea-announcements' )
		)
	);
	exit;
}
add_action( 'admin_post_rea_send_announcement', 'rea_announce_handle_submit' );
