<?php
/**
 * Product video meta box and Store API data.
 */

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

function rea_video_max_bytes(): int {
	return 50 * 1024 * 1024;
}

function rea_video_is_valid_mp4_url( string $url ): bool {
	$parts = wp_parse_url( $url );
	if ( ! is_array( $parts ) ) {
		return false;
	}

	$scheme = isset( $parts['scheme'] ) ? strtolower( (string) $parts['scheme'] ) : '';
	if ( ! in_array( $scheme, array( 'http', 'https' ), true ) ) {
		return false;
	}

	if ( empty( $parts['host'] ) ) {
		return false;
	}

	$path = isset( $parts['path'] ) ? (string) $parts['path'] : '';
	if ( '' === $path ) {
		return false;
	}

	return (bool) preg_match( '/\.mp4$/i', $path );
}

function rea_video_notice_key(): string {
	return 'rea_video_notice_' . get_current_user_id();
}

function rea_video_set_admin_notice( string $message ): void {
	set_transient( rea_video_notice_key(), $message, 60 );
}

function rea_video_admin_notices(): void {
	$key = rea_video_notice_key();
	$notice = get_transient( $key );
	if ( ! is_string( $notice ) || '' === $notice ) {
		return;
	}

	delete_transient( $key );
	echo '<div class="notice notice-error is-dismissible"><p>' . esc_html( $notice ) . '</p></div>';
}
add_action( 'admin_notices', 'rea_video_admin_notices' );

function rea_video_add_meta_box(): void {
	add_meta_box(
		'rea_video_meta_box',
		'วิดีโอสินค้า',
		'rea_video_render_meta_box',
		'product',
		'normal',
		'default'
	);
}
add_action( 'add_meta_boxes', 'rea_video_add_meta_box' );

function rea_video_enqueue_admin_assets( string $hook_suffix ): void {
	if ( 'post.php' !== $hook_suffix && 'post-new.php' !== $hook_suffix ) {
		return;
	}

	$screen = get_current_screen();
	if ( ! $screen || 'product' !== $screen->post_type ) {
		return;
	}

	wp_enqueue_media();
}
add_action( 'admin_enqueue_scripts', 'rea_video_enqueue_admin_assets' );

function rea_video_get_local_size_warning( string $url ): string {
	if ( '' === $url ) {
		return '';
	}

	$attachment_id = attachment_url_to_postid( $url );
	if ( ! $attachment_id ) {
		return '';
	}

	$file = get_attached_file( $attachment_id );
	if ( ! $file || ! file_exists( $file ) ) {
		return '';
	}

	$size = filesize( $file );
	if ( false === $size || $size <= rea_video_max_bytes() ) {
		return '';
	}

	$mb = number_format_i18n( $size / ( 1024 * 1024 ), 2 );
	return 'ไฟล์วิดีโอนี้มีขนาด ' . $mb . ' MB ซึ่งเกิน 50 MB แนะนำให้ใช้ไฟล์ไม่เกิน 50 MB';
}

function rea_video_render_meta_box( $post ): void {
	$video_url = (string) get_post_meta( $post->ID, '_rea_video_url', true );
	$poster_id = absint( get_post_meta( $post->ID, '_rea_video_poster_id', true ) );
	$poster_preview = $poster_id ? wp_get_attachment_image_url( $poster_id, 'thumbnail' ) : '';
	$size_warning = rea_video_get_local_size_warning( $video_url );

	wp_nonce_field( 'rea_video_save_meta', 'rea_video_meta_nonce' );
	?>
	<div class="rea-video-meta-box">
		<p>
			<label for="rea-video-url"><strong>URL วิดีโอ</strong></label><br />
			<input type="text" id="rea-video-url" name="rea_video_url" value="<?php echo esc_attr( $video_url ); ?>" class="regular-text" />
			<button type="button" class="button" id="rea-video-select">เลือกวิดีโอ</button>
			<button type="button" class="button" id="rea-video-remove">ลบวิดีโอ</button>
		</p>
		<p class="description">รองรับเฉพาะ MP4 (H.264) แนะนำไฟล์ไม่เกิน 50 MB หากไม่ได้เลือกภาพปก ระบบจะใช้ภาพสินค้าหลักแทน</p>

		<div id="rea-video-size-warning" class="notice notice-warning inline" style="margin:8px 0;padding:8px 12px;<?php echo $size_warning ? '' : 'display:none;'; ?>">
			<?php echo esc_html( $size_warning ); ?>
		</div>

		<p>
			<label><strong>ภาพปกวิดีโอ</strong></label><br />
			<input type="hidden" id="rea-video-poster-id" name="rea_video_poster_id" value="<?php echo esc_attr( $poster_id ? $poster_id : '' ); ?>" />
			<button type="button" class="button" id="rea-video-poster-select">เลือกภาพปก</button>
			<button type="button" class="button" id="rea-video-poster-remove">ลบภาพปก</button>
		</p>

		<div id="rea-video-poster-preview" style="margin-top:8px;<?php echo $poster_preview ? '' : 'display:none;'; ?>">
			<img id="rea-video-poster-preview-img" src="<?php echo $poster_preview ? esc_url( $poster_preview ) : ''; ?>" alt="" style="max-width:150px;height:auto;display:block;" />
		</div>
	</div>

	<script>
	(function () {
		var videoInput = document.getElementById('rea-video-url');
		var videoSelect = document.getElementById('rea-video-select');
		var videoRemove = document.getElementById('rea-video-remove');
		var warning = document.getElementById('rea-video-size-warning');
		var posterInput = document.getElementById('rea-video-poster-id');
		var posterSelect = document.getElementById('rea-video-poster-select');
		var posterRemove = document.getElementById('rea-video-poster-remove');
		var posterPreview = document.getElementById('rea-video-poster-preview');
		var posterPreviewImg = document.getElementById('rea-video-poster-preview-img');
		var maxBytes = 50 * 1024 * 1024;
		var mp4WarningText = 'รองรับเฉพาะไฟล์ MP4 เท่านั้น ไฟล์ที่เลือกไม่ได้ถูกนำมาใช้ กรุณาแปลงไฟล์เป็น .mp4';
		var mp4UrlWarningText = 'รองรับเฉพาะไฟล์ MP4 เท่านั้น กรุณาแปลงไฟล์เป็น .mp4';

		if (!videoInput || !videoSelect) {
			return;
		}

		function isMp4Url(url) {
			if (!url) {
				return false;
			}

			var path = String(url).split(/[?#]/)[0];
			return /\.mp4$/i.test(path);
		}

		function showMp4Warning(message) {
			if (!warning) {
				return;
			}

			warning.textContent = message;
			warning.style.display = 'block';
		}

		function showWarning(bytes) {
			if (!warning) {
				return;
			}

			bytes = Number(bytes);
			if (isNaN(bytes)) {
				bytes = 0;
			}

			if (bytes > maxBytes) {
				var mb = (bytes / (1024 * 1024)).toFixed(2);
				warning.textContent = 'ไฟล์วิดีโอนี้มีขนาด ' + mb + ' MB ซึ่งเกิน 50 MB แนะนำให้ใช้ไฟล์ไม่เกิน 50 MB';
				warning.style.display = 'block';
			} else {
				warning.textContent = '';
				warning.style.display = 'none';
			}
		}

		videoSelect.addEventListener('click', function (event) {
			event.preventDefault();
			if (!window.wp || !wp.media) {
				return;
			}

			var frame = wp.media({
				title: 'เลือกวิดีโอสินค้า',
				button: {
					text: 'ใช้ไฟล์นี้'
				},
				library: {
					type: 'video/mp4'
				},
				multiple: false
			});

			frame.on('select', function () {
				var attachment = frame.state().get('selection').first().toJSON();
				var attachmentUrl = attachment.url || '';
				var attachmentMime = attachment.mime ? String(attachment.mime).toLowerCase() : '';
				var isMp4 = attachmentMime === 'video/mp4' || isMp4Url(attachmentUrl);

				if (!isMp4) {
					showMp4Warning(mp4WarningText);
					return;
				}

				videoInput.value = attachmentUrl;
				showWarning(typeof attachment.filesizeInBytes !== 'undefined' ? attachment.filesizeInBytes : 0);
			});

			frame.open();
		});

		videoInput.addEventListener('input', function () {
			var value = videoInput.value.trim();

			if (value !== '' && !isMp4Url(value)) {
				showMp4Warning(mp4UrlWarningText);
			} else {
				showWarning(0);
			}
		});

		if (videoRemove) {
			videoRemove.addEventListener('click', function (event) {
				event.preventDefault();
				videoInput.value = '';
				showWarning(0);
			});
		}

		if (posterSelect) {
			posterSelect.addEventListener('click', function (event) {
				event.preventDefault();
				if (!window.wp || !wp.media) {
					return;
				}

				var frame = wp.media({
					title: 'เลือกภาพปกวิดีโอ',
					button: {
						text: 'ใช้ภาพนี้'
					},
					library: {
						type: 'image'
					},
					multiple: false
				});

				frame.on('select', function () {
					var attachment = frame.state().get('selection').first().toJSON();
					var previewUrl = attachment.url || '';

					if (attachment.sizes && attachment.sizes.thumbnail && attachment.sizes.thumbnail.url) {
						previewUrl = attachment.sizes.thumbnail.url;
					}

					if (posterInput) {
						posterInput.value = attachment.id || '';
					}

					if (posterPreviewImg) {
						posterPreviewImg.src = previewUrl;
					}

					if (posterPreview) {
						posterPreview.style.display = previewUrl ? 'block' : 'none';
					}
				});

				frame.open();
			});
		}

		if (posterRemove) {
			posterRemove.addEventListener('click', function (event) {
				event.preventDefault();
				if (posterInput) {
					posterInput.value = '';
				}
				if (posterPreviewImg) {
					posterPreviewImg.src = '';
				}
				if (posterPreview) {
					posterPreview.style.display = 'none';
				}
			});
		}
	})();
	</script>
	<?php
}

function rea_video_save_meta_box( int $post_id ): void {
	if ( defined( 'DOING_AUTOSAVE' ) && DOING_AUTOSAVE ) {
		return;
	}

	if ( wp_is_post_autosave( $post_id ) || wp_is_post_revision( $post_id ) ) {
		return;
	}

	if ( ! isset( $_POST['rea_video_meta_nonce'] ) ) {
		return;
	}

	$nonce = sanitize_text_field( wp_unslash( $_POST['rea_video_meta_nonce'] ) );
	if ( ! wp_verify_nonce( $nonce, 'rea_video_save_meta' ) ) {
		return;
	}

	if ( ! current_user_can( 'edit_post', $post_id ) ) {
		return;
	}

	if ( isset( $_POST['rea_video_poster_id'] ) ) {
		$poster_id = absint( wp_unslash( $_POST['rea_video_poster_id'] ) );
		if ( $poster_id > 0 ) {
			update_post_meta( $post_id, '_rea_video_poster_id', $poster_id );
		} else {
			delete_post_meta( $post_id, '_rea_video_poster_id' );
		}
	}

	$raw_url = isset( $_POST['rea_video_url'] ) ? trim( (string) wp_unslash( $_POST['rea_video_url'] ) ) : '';
	if ( '' === $raw_url ) {
		delete_post_meta( $post_id, '_rea_video_url' );
		return;
	}

	$clean_url = esc_url_raw( $raw_url );
	if ( '' === $clean_url || ! rea_video_is_valid_mp4_url( $clean_url ) ) {
		rea_video_set_admin_notice( 'URL วิดีโอไม่ถูกต้อง ต้องเป็น URL แบบ http หรือ https ที่พาธลงท้ายด้วย .mp4 ระบบไม่ได้บันทึกค่าใหม่ และยังคงใช้ค่าเดิม' );
		return;
	}

	update_post_meta( $post_id, '_rea_video_url', $clean_url );
}
add_action( 'save_post_product', 'rea_video_save_meta_box' );

function rea_video_register_store_api_data(): void {
	if ( ! function_exists( 'woocommerce_store_api_register_endpoint_data' ) ) {
		return;
	}

	if ( ! class_exists( 'Automattic\\WooCommerce\\StoreApi\\Schemas\\V1\\ProductSchema' ) ) {
		return;
	}

	woocommerce_store_api_register_endpoint_data(
		array(
			'endpoint'        => \Automattic\WooCommerce\StoreApi\Schemas\V1\ProductSchema::IDENTIFIER,
			'namespace'       => 'rea',
			'data_callback'   => 'rea_video_store_api_data',
			'schema_callback' => 'rea_video_store_api_schema',
			'schema_type'     => ARRAY_A,
		)
	);
}
add_action( 'woocommerce_blocks_loaded', 'rea_video_register_store_api_data' );

function rea_video_store_api_data( $product ) {
	$product_id = 0;
	if ( is_object( $product ) && method_exists( $product, 'get_id' ) ) {
		$product_id = (int) $product->get_id();
	} elseif ( is_numeric( $product ) ) {
		$product_id = (int) $product;
	}

	if ( ! $product_id ) {
		return array( 'video' => null );
	}

	$src = (string) get_post_meta( $product_id, '_rea_video_url', true );
	if ( '' === $src ) {
		return array( 'video' => null );
	}

	$poster = '';
	$poster_id = absint( get_post_meta( $product_id, '_rea_video_poster_id', true ) );
	if ( $poster_id ) {
		$poster_url = wp_get_attachment_url( $poster_id );
		if ( $poster_url ) {
			$poster = (string) $poster_url;
		}
	}

	return array(
		'video' => array(
			'src'    => $src,
			'poster' => $poster,
		),
	);
}

function rea_video_store_api_schema(): array {
	return array(
		'type'       => 'object',
		'properties' => array(
			'video' => array(
				'description' => 'วิดีโอสินค้า',
				'type'        => array( 'object', 'null' ),
				'context'     => array( 'view', 'edit' ),
				'readonly'    => true,
				'properties'  => array(
					'src'    => array(
						'description' => 'URL วิดีโอ',
						'type'        => 'string',
						'context'     => array( 'view', 'edit' ),
						'readonly'    => true,
					),
					'poster' => array(
						'description' => 'URL ภาพปกวิดีโอ',
						'type'        => 'string',
						'context'     => array( 'view', 'edit' ),
						'readonly'    => true,
					),
				),
			),
		),
	);
}
