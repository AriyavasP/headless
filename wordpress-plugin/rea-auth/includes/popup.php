<?php
/**
 * Popup banner for the headless storefront home page.
 *
 * The shop owner turns it on and picks the image in WooCommerce > Settings > General. The storefront reads it from
 * GET /settings (key "popup"). The key is null when the popup is off, so a site without it shows nothing.
 *
 * @package REA_Auth
 */

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

const REA_POPUP_ENABLED  = 'rea_popup_enabled';
const REA_POPUP_IMAGE_ID = 'rea_popup_image_id';
const REA_POPUP_ALT      = 'rea_popup_alt';
const REA_POPUP_LINK     = 'rea_popup_link';

const REA_POPUP_DEFAULT_LINK = '/products/';

/**
 * Keep only a path on the storefront ("/products/"). Anything else (another site, "//host", scripts) becomes the default.
 *
 * @param mixed $value Submitted or stored value.
 * @return string
 */
function rea_popup_clean_link( $value ): string {
	$link = is_string( $value ) ? trim( $value ) : '';
	if ( '' === $link || strlen( $link ) > 200 ) {
		return REA_POPUP_DEFAULT_LINK;
	}
	if ( 1 !== preg_match( '#^/(?!/)[A-Za-z0-9\-._~%/?=&\#]*$#', $link ) ) {
		return REA_POPUP_DEFAULT_LINK;
	}
	return $link;
}

/**
 * The popup as the storefront needs it, or null when it is off or has no usable image.
 *
 * @return array|null
 */
function rea_public_popup() {
	if ( 'yes' !== get_option( REA_POPUP_ENABLED, 'no' ) ) {
		return null;
	}

	$image_id = absint( get_option( REA_POPUP_IMAGE_ID, 0 ) );
	if ( $image_id < 1 || ! wp_attachment_is_image( $image_id ) ) {
		return null;
	}

	$source = wp_get_attachment_image_src( $image_id, 'full' );
	if ( ! is_array( $source ) || empty( $source[0] ) ) {
		return null;
	}

	$alt = sanitize_text_field( (string) get_option( REA_POPUP_ALT, '' ) );
	$alt = function_exists( 'mb_substr' ) ? mb_substr( $alt, 0, 200 ) : substr( $alt, 0, 200 );

	return array(
		// A new image, or the same image replaced, gets a new id, so visitors who closed the old one see the new one.
		'id'       => $image_id . '-' . (int) get_post_modified_time( 'U', true, $image_id ),
		'imageUrl' => esc_url_raw( $source[0] ),
		'width'    => (int) $source[1],
		'height'   => (int) $source[2],
		'alt'      => $alt,
		'link'     => rea_popup_clean_link( get_option( REA_POPUP_LINK, REA_POPUP_DEFAULT_LINK ) ),
	);
}

/**
 * Add the popup fields to WooCommerce > Settings > General.
 *
 * @param array $settings Existing fields.
 * @return array
 */
function rea_popup_settings_fields( $settings ) {
	$settings[] = array(
		'title' => 'Popup banner (storefront home page)',
		'type'  => 'title',
		'id'    => 'rea_popup_section',
		'desc'  => 'A banner that opens over the home page once per visit. Use it for announcements. Visitors can close it.',
	);
	$settings[] = array(
		'title'   => 'Show popup',
		'desc'    => 'Show the popup on the home page',
		'id'      => REA_POPUP_ENABLED,
		'type'    => 'checkbox',
		'default' => 'no',
	);
	$settings[] = array(
		'title' => 'Popup image',
		'desc'  => 'Pick or upload an image. A wide image around 1376 x 768 px works well; the whole image is shown.',
		'id'    => REA_POPUP_IMAGE_ID,
		'type'  => 'rea_popup_image',
	);
	$settings[] = array(
		'title'    => 'Image description',
		'desc'     => 'Read aloud by screen readers. Describe what the image says.',
		'desc_tip' => true,
		'id'       => REA_POPUP_ALT,
		'type'     => 'text',
		'default'  => '',
		'css'      => 'width:400px;',
	);
	$settings[] = array(
		'title'    => 'Link',
		'desc'     => 'Where a click on the image goes. A path on the storefront such as /products/. Anything else is replaced by /products/.',
		'desc_tip' => true,
		'id'       => REA_POPUP_LINK,
		'type'     => 'text',
		'default'  => REA_POPUP_DEFAULT_LINK,
		'css'      => 'width:400px;',
	);
	$settings[] = array(
		'type' => 'sectionend',
		'id'   => 'rea_popup_section',
	);
	return $settings;
}
add_filter( 'woocommerce_general_settings', 'rea_popup_settings_fields', 20 );

/**
 * Render the image picker row (WooCommerce calls this for the custom field type).
 *
 * @param array $field Field definition.
 * @return void
 */
function rea_popup_render_image_field( $field ) {
	$image_id = absint( get_option( $field['id'], 0 ) );
	$preview  = $image_id ? wp_get_attachment_image_url( $image_id, 'medium' ) : '';
	?>
	<tr valign="top">
		<th scope="row" class="titledesc"><label><?php echo esc_html( $field['title'] ); ?></label></th>
		<td class="forminp">
			<input type="hidden" id="<?php echo esc_attr( $field['id'] ); ?>" name="<?php echo esc_attr( $field['id'] ); ?>" value="<?php echo esc_attr( (string) $image_id ); ?>" />
			<div id="rea-popup-preview" style="margin-bottom:8px;">
				<?php if ( $preview ) : ?>
					<img src="<?php echo esc_url( $preview ); ?>" alt="" style="max-width:320px;height:auto;display:block;" />
				<?php endif; ?>
			</div>
			<button type="button" class="button" id="rea-popup-pick">Choose image</button>
			<button type="button" class="button" id="rea-popup-clear">Remove image</button>
			<p class="description"><?php echo esc_html( $field['desc'] ?? '' ); ?></p>
		</td>
	</tr>
	<?php
}
add_action( 'woocommerce_admin_field_rea_popup_image', 'rea_popup_render_image_field' );

/**
 * Keep only a positive attachment id when the owner saves the image field.
 *
 * @param mixed $value Submitted value.
 * @return int
 */
function rea_popup_sanitize_image_id( $value ) {
	return absint( $value );
}
add_filter( 'woocommerce_admin_settings_sanitize_option_' . REA_POPUP_IMAGE_ID, 'rea_popup_sanitize_image_id' );

/**
 * Keep only a storefront path in the link field.
 *
 * @param mixed $value Submitted value.
 * @return string
 */
function rea_popup_sanitize_link( $value ) {
	return rea_popup_clean_link( $value );
}
add_filter( 'woocommerce_admin_settings_sanitize_option_' . REA_POPUP_LINK, 'rea_popup_sanitize_link' );

/**
 * Load the media library on the WooCommerce settings screen.
 *
 * @param string $hook Admin page hook.
 * @return void
 */
function rea_popup_enqueue_media( $hook ) {
	if ( 'woocommerce_page_wc-settings' === $hook ) {
		wp_enqueue_media();
	}
}
add_action( 'admin_enqueue_scripts', 'rea_popup_enqueue_media' );

/**
 * The picker script, printed only on the WooCommerce settings screen.
 *
 * @return void
 */
function rea_popup_print_picker_script() {
	$screen = function_exists( 'get_current_screen' ) ? get_current_screen() : null;
	if ( ! $screen || 'woocommerce_page_wc-settings' !== $screen->id ) {
		return;
	}
	$field_id = REA_POPUP_IMAGE_ID;
	?>
	<script>
	jQuery(function ($) {
		var frame;
		var field = $('#<?php echo esc_js( $field_id ); ?>');
		var preview = $('#rea-popup-preview');
		$('#rea-popup-pick').on('click', function (event) {
			event.preventDefault();
			if (!frame) {
				frame = wp.media({ title: 'Popup image', library: { type: 'image' }, multiple: false, button: { text: 'Use this image' } });
				frame.on('select', function () {
					var item = frame.state().get('selection').first().toJSON();
					var url = item.sizes && item.sizes.medium ? item.sizes.medium.url : item.url;
					field.val(item.id);
					preview.empty().append($('<img>').attr({ src: url, alt: '' }).css({ maxWidth: '320px', height: 'auto', display: 'block' }));
				});
			}
			frame.open();
		});
		$('#rea-popup-clear').on('click', function (event) {
			event.preventDefault();
			field.val('');
			preview.empty();
		});
	});
	</script>
	<?php
}
add_action( 'admin_footer', 'rea_popup_print_picker_script' );
