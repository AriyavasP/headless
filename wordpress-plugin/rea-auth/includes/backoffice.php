<?php
/**
 * Backoffice admin menu for the headless storefront.
 *
 * @package REA_Auth
 */

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

/**
 * Register the Backoffice admin menu.
 *
 * @return void
 */
function rea_backoffice_menu() {
	add_menu_page( 'Backoffice', 'Backoffice', 'manage_woocommerce', 'rea-backoffice', 'rea_backoffice_render_page', 'dashicons-store', 56 );
	add_submenu_page( 'rea-backoffice', 'ภาพรวม', 'ภาพรวม', 'manage_woocommerce', 'rea-backoffice', 'rea_backoffice_render_page' );
}
add_action( 'admin_menu', 'rea_backoffice_menu', 9 );

/**
 * Render the Backoffice overview page.
 *
 * @return void
 */
function rea_backoffice_render_page() {
	if ( ! current_user_can( 'manage_woocommerce' ) ) {
		wp_die( esc_html( 'คุณไม่มีสิทธิ์เข้าถึงหน้านี้' ) );
	}

	$announcements_url = admin_url( 'admin.php?page=rea-announcements' );

	$types = function_exists( 'rea_announce_types' ) ? rea_announce_types() : array();
	if ( ! is_array( $types ) ) {
		$types = array();
	}

	$log = get_option( 'rea_announcement_log', array() );
	if ( ! is_array( $log ) ) {
		$log = array();
	}

	$entries = array();
	foreach ( $log as $entry ) {
		if ( ! is_array( $entry ) ) {
			continue;
		}

		$entry_type = isset( $entry['type'] ) && is_string( $entry['type'] ) ? $entry['type'] : '';
		$entry_time = isset( $entry['time'] ) && is_scalar( $entry['time'] ) ? (int) $entry['time'] : 0;
		$entry_admin_id = isset( $entry['admin_id'] ) && is_scalar( $entry['admin_id'] ) ? absint( $entry['admin_id'] ) : 0;
		$entry_title = isset( $entry['title'] ) && is_string( $entry['title'] ) ? $entry['title'] : '';
		$entry_audience = isset( $entry['audience'] ) && is_string( $entry['audience'] ) ? $entry['audience'] : 'all';
		$entry_user_id = isset( $entry['user_id'] ) && is_scalar( $entry['user_id'] ) ? absint( $entry['user_id'] ) : 0;
		$entry_segment_description = isset( $entry['segment_description'] ) && is_string( $entry['segment_description'] ) ? $entry['segment_description'] : '';
		$entry_segment_count = isset( $entry['segment_count'] ) && is_scalar( $entry['segment_count'] ) ? absint( $entry['segment_count'] ) : 0;
		$entry_delivered = isset( $entry['delivered'] ) && is_scalar( $entry['delivered'] ) ? absint( $entry['delivered'] ) : 0;
		$entry_ok = ! empty( $entry['ok'] );

		$recipient_group = 'ลูกค้าทุกคน';
		if ( 'user' === $entry_audience ) {
			$recipient_group = 'ลูกค้าเฉพาะราย';
		} elseif ( 'segment' === $entry_audience ) {
			$recipient_group = 'กลุ่ม: ' . $entry_segment_description;
		}

		$entries[] = array(
			'time'                => $entry_time,
			'admin_id'            => $entry_admin_id,
			'type'                => $entry_type,
			'title'               => $entry_title,
			'audience'            => $entry_audience,
			'user_id'             => $entry_user_id,
			'segment_description' => $entry_segment_description,
			'segment_count'       => $entry_segment_count,
			'delivered'           => $entry_delivered,
			'ok'                  => $entry_ok,
			'group'               => $recipient_group,
		);
	}

	$total_announcements = count( $entries );
	$success_count = 0;
	$failed_count = 0;
	$total_delivered = 0;
	$group_stats = array();

	foreach ( $entries as $entry ) {
		if ( $entry['ok'] ) {
			$success_count++;
		} else {
			$failed_count++;
		}

		$total_delivered += $entry['delivered'];

		$group_key = $entry['group'];
		if ( ! isset( $group_stats[ $group_key ] ) ) {
			$group_stats[ $group_key ] = array(
				'count'     => 0,
				'delivered' => 0,
			);
		}
		$group_stats[ $group_key ]['count']++;
		$group_stats[ $group_key ]['delivered'] += $entry['delivered'];
	}

	uasort(
		$group_stats,
		function ( $a, $b ) {
			if ( $a['count'] === $b['count'] ) {
				return 0;
			}
			return ( $a['count'] < $b['count'] ) ? 1 : -1;
		}
	);
	?>
	<div class="wrap rea-bo">
		<style>
			.rea-bo .rea-bo-summary {
				display: flex;
				flex-wrap: wrap;
				gap: 16px;
				margin: 16px 0 24px;
			}
			.rea-bo .rea-bo-card {
				flex: 1 1 180px;
				box-sizing: border-box;
				background: #fff;
				border: 1px solid #ccd0d4;
				border-radius: 4px;
				padding: 16px;
			}
			.rea-bo .rea-bo-card-label {
				margin: 0 0 8px;
				color: #646970;
				font-size: 13px;
			}
			.rea-bo .rea-bo-card-value {
				margin: 0;
				font-size: 24px;
				font-weight: 600;
			}
		</style>

		<h1 class="wp-heading-inline"><?php echo esc_html( 'ภาพรวม' ); ?></h1>
		<a href="<?php echo esc_url( $announcements_url ); ?>" class="button button-primary"><?php echo esc_html( 'ส่งประกาศใหม่' ); ?></a>

		<div class="rea-bo-summary">
			<div class="rea-bo-card">
				<p class="rea-bo-card-label"><?php echo esc_html( 'ประกาศทั้งหมด' ); ?></p>
				<p class="rea-bo-card-value"><?php echo esc_html( (string) $total_announcements ); ?></p>
			</div>
			<div class="rea-bo-card">
				<p class="rea-bo-card-label"><?php echo esc_html( 'ส่งสำเร็จ' ); ?></p>
				<p class="rea-bo-card-value"><?php echo esc_html( (string) $success_count ); ?></p>
			</div>
			<div class="rea-bo-card">
				<p class="rea-bo-card-label"><?php echo esc_html( 'ไม่สำเร็จ' ); ?></p>
				<p class="rea-bo-card-value"><?php echo esc_html( (string) $failed_count ); ?></p>
			</div>
			<div class="rea-bo-card">
				<p class="rea-bo-card-label"><?php echo esc_html( 'จำนวนข้อความที่ส่ง' ); ?></p>
				<p class="rea-bo-card-value"><?php echo esc_html( (string) $total_delivered ); ?></p>
			</div>
		</div>

		<h2><?php echo esc_html( 'ส่งถึงกลุ่มไหนบ้าง' ); ?></h2>
		<table class="widefat striped">
			<thead>
				<tr>
					<th><?php echo esc_html( 'กลุ่มผู้รับ' ); ?></th>
					<th><?php echo esc_html( 'จำนวนประกาศ' ); ?></th>
					<th><?php echo esc_html( 'ส่งถึง' ); ?></th>
				</tr>
			</thead>
			<tbody>
				<?php if ( empty( $group_stats ) ) : ?>
					<tr>
						<td colspan="3"><?php echo esc_html( 'ยังไม่มีประกาศ' ); ?></td>
					</tr>
				<?php else : ?>
					<?php foreach ( $group_stats as $group_label => $group_stat ) : ?>
						<tr>
							<td><?php echo esc_html( $group_label ); ?></td>
							<td><?php echo esc_html( (string) $group_stat['count'] ); ?></td>
							<td><?php echo esc_html( (string) $group_stat['delivered'] ); ?></td>
						</tr>
					<?php endforeach; ?>
				<?php endif; ?>
			</tbody>
		</table>

		<h2><?php echo esc_html( 'ประกาศล่าสุด' ); ?></h2>
		<?php $latest_entries = array_slice( $entries, 0, 10 ); ?>
		<table class="widefat striped">
			<thead>
				<tr>
					<th><?php echo esc_html( 'เวลา' ); ?></th>
					<th><?php echo esc_html( 'ชนิด' ); ?></th>
					<th><?php echo esc_html( 'หัวข้อ' ); ?></th>
					<th><?php echo esc_html( 'ส่งถึงกลุ่ม' ); ?></th>
					<th><?php echo esc_html( 'ส่งถึง' ); ?></th>
					<th><?php echo esc_html( 'ผู้ส่ง' ); ?></th>
					<th><?php echo esc_html( 'ผล' ); ?></th>
				</tr>
			</thead>
			<tbody>
				<?php if ( empty( $latest_entries ) ) : ?>
					<tr>
						<td colspan="7"><?php echo esc_html( 'ยังไม่มีประกาศ' ); ?></td>
					</tr>
				<?php else : ?>
					<?php foreach ( $latest_entries as $entry ) : ?>
						<?php
						$type_label = $entry['type'];
						$type_group = '';
						if ( isset( $types[ $entry['type'] ] ) && is_array( $types[ $entry['type'] ] ) ) {
							if ( isset( $types[ $entry['type'] ]['label'] ) && is_string( $types[ $entry['type'] ]['label'] ) ) {
								$type_label = $types[ $entry['type'] ]['label'];
							}
							if ( isset( $types[ $entry['type'] ]['group'] ) && is_string( $types[ $entry['type'] ]['group'] ) ) {
								$type_group = $types[ $entry['type'] ]['group'];
							}
						}

						if ( 'user' === $entry['audience'] ) {
							$recipient_label = 'ผู้ใช้ #' . $entry['user_id'];
						} elseif ( 'segment' === $entry['audience'] ) {
							$recipient_label = 'กลุ่ม: ' . $entry['segment_description'] . ' (' . $entry['segment_count'] . ' คน)';
						} else {
							$recipient_label = 'ลูกค้าทุกคน';
						}

						$sender_name = '-';
						if ( 0 < $entry['admin_id'] ) {
							$sender = get_userdata( $entry['admin_id'] );
							if ( $sender && isset( $sender->display_name ) && is_string( $sender->display_name ) && '' !== $sender->display_name ) {
								$sender_name = $sender->display_name;
							}
						}
						?>
						<tr>
							<td><?php echo esc_html( (string) wp_date( 'Y-m-d H:i', $entry['time'] ) ); ?></td>
							<td>
								<?php echo esc_html( $type_label ); ?>
								<?php if ( '' !== $type_group ) : ?>
									<br /><small style="color: #666;"><?php echo esc_html( $type_group ); ?></small>
								<?php endif; ?>
							</td>
							<td><?php echo esc_html( $entry['title'] ); ?></td>
							<td><?php echo esc_html( $recipient_label ); ?></td>
							<td><?php echo esc_html( (string) $entry['delivered'] ); ?></td>
							<td><?php echo esc_html( $sender_name ); ?></td>
							<td>
								<?php if ( $entry['ok'] ) : ?>
									<?php echo esc_html( 'สำเร็จ' ); ?>
								<?php else : ?>
									<span style="color: #b32d2e;"><?php echo esc_html( 'ไม่สำเร็จ' ); ?></span>
								<?php endif; ?>
							</td>
						</tr>
					<?php endforeach; ?>
				<?php endif; ?>
			</tbody>
		</table>

		<p>
			<a href="<?php echo esc_url( $announcements_url ); ?>"><?php echo esc_html( 'ดูทั้งหมดในหน้าประกาศ' ); ?></a>
		</p>

		<p class="description"><?php echo esc_html( 'แสดงข้อมูลจากบันทึก 30 รายการล่าสุด' ); ?></p>
	</div>
	<?php
}
