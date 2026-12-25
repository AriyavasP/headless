<?php
/**
 * Monthly announcements dashboard for the Backoffice menu.
 *
 * @package REA_Auth
 */

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

/**
 * Add a single announcement log entry to monthly stats.
 *
 * @param array $stats Monthly stats array.
 * @param array $entry Announcement log entry.
 * @return void
 */
function rea_backoffice_monthly_add_entry( array &$stats, array $entry ) {
	$type = isset( $entry['type'] ) && is_string( $entry['type'] ) ? $entry['type'] : '';
	$time = isset( $entry['time'] ) && is_scalar( $entry['time'] ) ? (int) $entry['time'] : 0;
	$month = wp_date( 'Y-m', $time );
	$delivered = isset( $entry['delivered'] ) && is_scalar( $entry['delivered'] ) ? absint( $entry['delivered'] ) : 0;
	$failed = empty( $entry['ok'] ) ? 1 : 0;

	if ( ! isset( $stats[ $month ] ) || ! is_array( $stats[ $month ] ) ) {
		$stats[ $month ] = array();
	}

	if ( ! isset( $stats[ $month ][ $type ] ) || ! is_array( $stats[ $month ][ $type ] ) ) {
		$stats[ $month ][ $type ] = array(
			'announcements' => 0,
			'failed'        => 0,
			'delivered'     => 0,
		);
	}

	$current = $stats[ $month ][ $type ];
	$stats[ $month ][ $type ] = array(
		'announcements' => ( isset( $current['announcements'] ) && is_scalar( $current['announcements'] ) ? absint( $current['announcements'] ) : 0 ) + 1,
		'failed'        => ( isset( $current['failed'] ) && is_scalar( $current['failed'] ) ? absint( $current['failed'] ) : 0 ) + $failed,
		'delivered'     => ( isset( $current['delivered'] ) && is_scalar( $current['delivered'] ) ? absint( $current['delivered'] ) : 0 ) + $delivered,
	);
}

/**
 * Record a monthly announcement entry.
 *
 * @param array $entry Announcement log entry.
 * @return void
 */
function rea_backoffice_record_monthly( array $entry ): void {
	$stats = get_option( 'rea_announcement_monthly', null );

	if ( ! is_array( $stats ) ) {
		$stats = rea_backoffice_seed_monthly();
		update_option( 'rea_announcement_monthly', $stats, false );
		return;
	}

	rea_backoffice_monthly_add_entry( $stats, $entry );
	update_option( 'rea_announcement_monthly', $stats, false );
}

/**
 * Seed monthly stats from the current announcement log.
 *
 * @return array
 */
function rea_backoffice_seed_monthly(): array {
	$stats = array();
	$log = get_option( 'rea_announcement_log', array() );

	if ( is_array( $log ) ) {
		foreach ( $log as $entry ) {
			if ( ! is_array( $entry ) ) {
				continue;
			}

			rea_backoffice_monthly_add_entry( $stats, $entry );
		}
	}

	return $stats;
}

/**
 * Get monthly stats, seeding and saving them when needed.
 *
 * @return array
 */
function rea_backoffice_monthly_stats(): array {
	$stats = get_option( 'rea_announcement_monthly', null );

	if ( is_array( $stats ) ) {
		return $stats;
	}

	$stats = rea_backoffice_seed_monthly();
	update_option( 'rea_announcement_monthly', $stats, false );

	return $stats;
}

/**
 * Calculate totals for a month.
 *
 * @param array  $stats Monthly stats array.
 * @param string $month Month key in Y-m format.
 * @return array
 */
function rea_backoffice_monthly_totals( array $stats, $month ) {
	$totals = array(
		'announcements' => 0,
		'failed'        => 0,
		'delivered'     => 0,
	);

	if ( ! isset( $stats[ $month ] ) || ! is_array( $stats[ $month ] ) ) {
		return $totals;
	}

	foreach ( $stats[ $month ] as $type_stats ) {
		if ( ! is_array( $type_stats ) ) {
			continue;
		}

		$totals['announcements'] += isset( $type_stats['announcements'] ) && is_scalar( $type_stats['announcements'] ) ? absint( $type_stats['announcements'] ) : 0;
		$totals['failed'] += isset( $type_stats['failed'] ) && is_scalar( $type_stats['failed'] ) ? absint( $type_stats['failed'] ) : 0;
		$totals['delivered'] += isset( $type_stats['delivered'] ) && is_scalar( $type_stats['delivered'] ) ? absint( $type_stats['delivered'] ) : 0;
	}

	return $totals;
}

/**
 * Register the monthly announcements Backoffice submenu.
 *
 * @return void
 */
function rea_backoffice_monthly_menu() {
	add_submenu_page( 'rea-backoffice', 'รายงานรายเดือน', 'รายงานรายเดือน', 'manage_woocommerce', 'rea-backoffice-monthly', 'rea_backoffice_monthly_render' );
}
add_action( 'admin_menu', 'rea_backoffice_monthly_menu', 10 );

/**
 * Render the monthly announcements report page.
 *
 * @return void
 */
function rea_backoffice_monthly_render() {
	if ( ! current_user_can( 'manage_woocommerce' ) ) {
		wp_die( esc_html( 'คุณไม่มีสิทธิ์เข้าถึงหน้านี้' ) );
	}

	$stats = rea_backoffice_monthly_stats();
	$base_url = admin_url( 'admin.php?page=rea-backoffice-monthly' );

	$selected_month = '';
	if ( isset( $_GET['month'] ) && is_string( $_GET['month'] ) ) {
		$requested_month = sanitize_text_field( wp_unslash( $_GET['month'] ) );
		if ( preg_match( '/^\d{4}-(0[1-9]|1[0-2])$/', $requested_month ) ) {
			$selected_month = $requested_month;
		}
	}

	if ( '' === $selected_month ) {
		$data_months = array();

		foreach ( array_keys( $stats ) as $month_key ) {
			if ( ! is_string( $month_key ) || ! preg_match( '/^\d{4}-(0[1-9]|1[0-2])$/', $month_key ) ) {
				continue;
			}

			$month_totals = rea_backoffice_monthly_totals( $stats, $month_key );
			if ( 0 < $month_totals['announcements'] || 0 < $month_totals['failed'] || 0 < $month_totals['delivered'] ) {
				$data_months[] = $month_key;
			}
		}

		if ( ! empty( $data_months ) ) {
			sort( $data_months );
			$selected_month = $data_months[ count( $data_months ) - 1 ];
		} else {
			$selected_month = wp_date( 'Y-m', time() );
		}
	}

	$timezone = function_exists( 'wp_timezone' ) ? wp_timezone() : new DateTimeZone( 'UTC' );
	$base_month = new DateTimeImmutable( 'first day of this month', $timezone );
	$months = array();

	for ( $i = 11; $i >= 0; $i-- ) {
		$month_date = $base_month->modify( '-' . $i . ' months' );
		$months[] = $month_date->format( 'Y-m' );
	}

	$monthly_totals = array();
	$max_delivered = 0;

	foreach ( $months as $month ) {
		$totals = rea_backoffice_monthly_totals( $stats, $month );
		$monthly_totals[ $month ] = $totals;

		if ( $totals['delivered'] > $max_delivered ) {
			$max_delivered = $totals['delivered'];
		}
	}

	$types = function_exists( 'rea_announce_types' ) ? rea_announce_types() : array();
	if ( ! is_array( $types ) ) {
		$types = array();
	}

	$selected_data = isset( $stats[ $selected_month ] ) && is_array( $stats[ $selected_month ] ) ? $stats[ $selected_month ] : array();
	$detail_rows = array();
	$detail_totals = array(
		'announcements' => 0,
		'failed'        => 0,
		'delivered'     => 0,
	);

	foreach ( $selected_data as $type_key => $type_stats ) {
		if ( ! is_array( $type_stats ) ) {
			continue;
		}

		$row = array(
			'type'          => is_string( $type_key ) ? $type_key : (string) $type_key,
			'announcements' => isset( $type_stats['announcements'] ) && is_scalar( $type_stats['announcements'] ) ? absint( $type_stats['announcements'] ) : 0,
			'failed'        => isset( $type_stats['failed'] ) && is_scalar( $type_stats['failed'] ) ? absint( $type_stats['failed'] ) : 0,
			'delivered'     => isset( $type_stats['delivered'] ) && is_scalar( $type_stats['delivered'] ) ? absint( $type_stats['delivered'] ) : 0,
		);

		if ( 0 === $row['announcements'] && 0 === $row['failed'] && 0 === $row['delivered'] ) {
			continue;
		}

		$detail_rows[] = $row;
		$detail_totals['announcements'] += $row['announcements'];
		$detail_totals['failed'] += $row['failed'];
		$detail_totals['delivered'] += $row['delivered'];
	}

	usort(
		$detail_rows,
		function ( $a, $b ) {
			if ( $a['delivered'] === $b['delivered'] ) {
				return 0;
			}
			return ( $a['delivered'] < $b['delivered'] ) ? 1 : -1;
		}
	);
	?>
	<div class="wrap rea-bm">
		<style>
			.rea-bm .rea-bm-chart {
				display: flex;
				align-items: flex-end;
				gap: 8px;
				margin: 16px 0 24px;
				padding: 16px 8px 8px;
				background: #fff;
				border: 1px solid #ccd0d4;
				overflow-x: auto;
			}
			.rea-bm .rea-bm-bar-link {
				flex: 1 1 0;
				min-width: 48px;
				display: flex;
				flex-direction: column;
				align-items: center;
				color: #1d2327;
				text-decoration: none;
			}
			.rea-bm .rea-bm-bar-link:hover,
			.rea-bm .rea-bm-bar-link:focus {
				color: #2271b1;
			}
			.rea-bm .rea-bm-bar-value {
				margin-bottom: 4px;
				font-size: 11px;
				line-height: 1.2;
			}
			.rea-bm .rea-bm-bar-track {
				width: 100%;
				height: 160px;
				display: flex;
				align-items: flex-end;
				justify-content: center;
			}
			.rea-bm .rea-bm-bar {
				width: 100%;
				max-width: 36px;
				background: #a7c5e6;
				border-radius: 2px 2px 0 0;
			}
			.rea-bm .rea-bm-bar.is-selected {
				background: #2271b1;
			}
			.rea-bm .rea-bm-bar-month {
				margin-top: 6px;
				font-size: 11px;
				color: #646970;
			}
		</style>

		<h1 class="wp-heading-inline"><?php echo esc_html( 'รายงานรายเดือน' ); ?></h1>
		<p class="description"><?php echo esc_html( 'เริ่มนับจากประกาศที่อยู่ในบันทึกตอนเปิดใช้รายงาน และสะสมต่อทุกครั้งที่ส่ง' ); ?></p>

		<h2><?php echo esc_html( 'จำนวนข้อความที่ส่ง' ); ?></h2>
		<div class="rea-bm-chart">
			<?php foreach ( $months as $month ) : ?>
				<?php
				$month_url = add_query_arg( 'month', $month, $base_url );
				$delivered = $monthly_totals[ $month ]['delivered'];
				$height = 0;

				if ( $max_delivered > 0 ) {
					$height = round( ( $delivered / $max_delivered ) * 100, 2 );
				}

				$height_style = $height . '%';
				$bar_class = 'rea-bm-bar';
				if ( $month === $selected_month ) {
					$bar_class .= ' is-selected';
				}
				?>
				<a class="rea-bm-bar-link" href="<?php echo esc_url( $month_url ); ?>">
					<span class="rea-bm-bar-value"><?php echo esc_html( (string) $delivered ); ?></span>
					<div class="rea-bm-bar-track">
						<div class="<?php echo esc_attr( $bar_class ); ?>" style="height: <?php echo esc_attr( $height_style ); ?>;"></div>
					</div>
					<span class="rea-bm-bar-month"><?php echo esc_html( $month ); ?></span>
				</a>
			<?php endforeach; ?>
		</div>

		<h2><?php echo esc_html( 'สรุปรายเดือน' ); ?></h2>
		<table class="widefat striped">
			<thead>
				<tr>
					<th><?php echo esc_html( 'เดือน' ); ?></th>
					<th><?php echo esc_html( 'จำนวนประกาศ' ); ?></th>
					<th><?php echo esc_html( 'ไม่สำเร็จ' ); ?></th>
					<th><?php echo esc_html( 'จำนวนข้อความที่ส่ง' ); ?></th>
				</tr>
			</thead>
			<tbody>
				<?php foreach ( array_reverse( $months ) as $month ) : ?>
					<?php
					$month_url = add_query_arg( 'month', $month, $base_url );
					$totals = $monthly_totals[ $month ];
					?>
					<tr>
						<td><a href="<?php echo esc_url( $month_url ); ?>"><?php echo esc_html( $month ); ?></a></td>
						<td><?php echo esc_html( (string) $totals['announcements'] ); ?></td>
						<td><?php echo esc_html( (string) $totals['failed'] ); ?></td>
						<td><?php echo esc_html( (string) $totals['delivered'] ); ?></td>
					</tr>
				<?php endforeach; ?>
			</tbody>
		</table>

		<h2><?php echo esc_html( 'เดือน ' . $selected_month . ': ส่งประกาศอะไรบ้าง' ); ?></h2>
		<table class="widefat striped">
			<thead>
				<tr>
					<th><?php echo esc_html( 'ชนิด' ); ?></th>
					<th><?php echo esc_html( 'จำนวนประกาศ' ); ?></th>
					<th><?php echo esc_html( 'ไม่สำเร็จ' ); ?></th>
					<th><?php echo esc_html( 'จำนวนข้อความที่ส่ง' ); ?></th>
				</tr>
			</thead>
			<tbody>
				<?php if ( empty( $detail_rows ) ) : ?>
					<tr>
						<td colspan="4"><?php echo esc_html( 'ยังไม่มีประกาศในเดือนนี้' ); ?></td>
					</tr>
				<?php else : ?>
					<?php foreach ( $detail_rows as $row ) : ?>
						<?php
						$type_label = $row['type'];
						$type_group = '';

						if ( isset( $types[ $row['type'] ] ) && is_array( $types[ $row['type'] ] ) ) {
							if ( isset( $types[ $row['type'] ]['label'] ) && is_string( $types[ $row['type'] ]['label'] ) ) {
								$type_label = $types[ $row['type'] ]['label'];
							}
							if ( isset( $types[ $row['type'] ]['group'] ) && is_string( $types[ $row['type'] ]['group'] ) ) {
								$type_group = $types[ $row['type'] ]['group'];
							}
						}
						?>
						<tr>
							<td>
								<?php echo esc_html( $type_label ); ?>
								<?php if ( '' !== $type_group ) : ?>
									<br /><small style="color: #666;"><?php echo esc_html( $type_group ); ?></small>
								<?php endif; ?>
							</td>
							<td><?php echo esc_html( (string) $row['announcements'] ); ?></td>
							<td><?php echo esc_html( (string) $row['failed'] ); ?></td>
							<td><?php echo esc_html( (string) $row['delivered'] ); ?></td>
						</tr>
					<?php endforeach; ?>
					<tr>
						<td><strong><?php echo esc_html( 'รวม' ); ?></strong></td>
						<td><strong><?php echo esc_html( (string) $detail_totals['announcements'] ); ?></strong></td>
						<td><strong><?php echo esc_html( (string) $detail_totals['failed'] ); ?></strong></td>
						<td><strong><?php echo esc_html( (string) $detail_totals['delivered'] ); ?></strong></td>
					</tr>
				<?php endif; ?>
			</tbody>
		</table>
	</div>
	<?php
}
