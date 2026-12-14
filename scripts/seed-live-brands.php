<?php
// Dev-only. Run inside the WordPress php-fpm container (its uploads folder is writable):
//   docker cp /tmp/rea-seed-live/live-brand-products.json to /tmp/rea-seed-live/
//   docker exec -u www-data <wordpress container> php /tmp/rea-seed-live/seed-live-brands.php
// Runs inside the php-fpm container (its uploads folder is writable), without wp-cli.
define( 'WP_USE_THEMES', false );
$_SERVER['HTTP_HOST'] = 'localhost:8081';
require '/var/www/html/wp-load.php';
wp_set_current_user( 1 );
if ( ! class_exists( 'WP_CLI' ) ) {
	class WP_CLI {
		public static function log( $m ) { echo $m, "\n"; }
		public static function warning( $m ) { echo "WARN: $m\n"; }
		public static function error( $m ) { echo "ERROR: $m\n"; exit( 1 ); }
		public static function success( $m ) { echo "OK: $m\n"; }
	}
}
// The theme re-adds its save_post hook with the wrong argument count, which is fatal on the second save.
function rea_unhook() {
	foreach ( array( 10, 11 ) as $pr ) {
		remove_action( 'save_post', array( 'theme1577shop\\WooCommerce\\Customizations', 'rename_product_slug' ), $pr );
	}
}
rea_unhook();
// Seeds WooCommerce with live brand products from 1577shop. Safe to re-run: products are matched by slug.
require_once ABSPATH . 'wp-admin/includes/file.php';
require_once ABSPATH . 'wp-admin/includes/media.php';
require_once ABSPATH . 'wp-admin/includes/image.php';

$dir = '/tmp/rea-seed-live';
$data = json_decode( file_get_contents( "$dir/live-brand-products.json" ), true );
$products = $data['products'];
$order = $data['order'];

function rea_term( $name, $slug, $tax ) {
	$t = get_term_by( 'slug', $slug, $tax );
	if ( $t ) { return (int) $t->term_id; }
	$r = wp_insert_term( $name, $tax, array( 'slug' => $slug ) );
	if ( is_wp_error( $r ) ) { WP_CLI::error( $r->get_error_message() ); }
	return (int) $r['term_id'];
}

// Pre-create all categories and brands.
$catIds = array();
$brandIds = array();
foreach ( $products as $p ) {
	foreach ( $p['categories'] as $c ) {
		$catIds[ $c['slug'] ] = rea_term( $c['name'], $c['slug'], 'product_cat' );
	}
	foreach ( $p['brands'] as $b ) {
		$brandIds[ $b['slug'] ] = rea_term( $b['name'], $b['slug'], 'product_brand' );
	}
}

foreach ( $products as $p ) {
	$existing = get_page_by_path( $p['slug'], OBJECT, 'product' );
	if ( $existing ) { WP_CLI::log( 'exists ' . $p['slug'] ); $product = wc_get_product( $existing->ID ); }
	else { $product = new WC_Product_Simple(); }

	$regular = number_format( $p['regular_price'], 2, '.', '' );
	$sale    = ( $p['on_sale'] && null !== $p['sale_price'] ) ? number_format( $p['sale_price'], 2, '.', '' ) : '';

	// Determine menu_order based on first brand's order list.
	$firstBrandSlug = isset( $p['brands'][0]['slug'] ) ? $p['brands'][0]['slug'] : null;
	$menu_order = 0;
	if ( $firstBrandSlug && isset( $order[ $firstBrandSlug ] ) ) {
		$pos = array_search( $p['id'], $order[ $firstBrandSlug ], true );
		if ( false !== $pos ) {
			$menu_order = 1000 + $pos + 1;
		}
	}

	$product->set_name( $p['name'] );
	$product->set_slug( $p['slug'] );
	$product->set_menu_order( $menu_order );
	$product->set_status( 'publish' );
	$product->set_short_description( $p['short_description'] );
	$product->set_regular_price( $regular );
	$product->set_sale_price( $sale );
	$product->set_manage_stock( false );
	$product->set_stock_status( $p['in_stock'] ? 'instock' : 'outofstock' );

	$catTerms = array_map( function ( $c ) use ( $catIds ) { return $catIds[ $c['slug'] ]; }, $p['categories'] );
	$product->set_category_ids( $catTerms );

	rea_unhook();
	$id = $product->save();

	rea_unhook();
	try { $product->set_sku( $p['sku'] ); $product->save(); } catch ( Exception $e ) { WP_CLI::warning( 'sku ' . $p['sku'] . ': ' . $e->getMessage() ); }

	$brandTerms = array_map( function ( $b ) use ( $brandIds ) { return $brandIds[ $b['slug'] ]; }, $p['brands'] );
	wp_set_object_terms( $id, $brandTerms, 'product_brand' );

	if ( ! $product->get_image_id() && ! empty( $p['images'] ) ) {
		$url = $p['images'][0];
		$tmp = download_url( $url );
		if ( is_wp_error( $tmp ) ) {
			WP_CLI::warning( 'image ' . $url . ': ' . $tmp->get_error_message() );
		} else {
			$name = basename( parse_url( $url, PHP_URL_PATH ) );
			$file = array( 'name' => $name, 'tmp_name' => $tmp );
			$image_id = media_handle_sideload( $file, $id );
			if ( is_wp_error( $image_id ) ) {
				WP_CLI::warning( 'image ' . $url . ': ' . $image_id->get_error_message() );
				@unlink( $tmp );
			} else {
				$product->set_image_id( $image_id );
				rea_unhook();
				$product->save();
			}
		}
	}

	WP_CLI::log( "ok {$p['slug']} -> $id" );
}
wc_delete_product_transients();
WP_CLI::success( 'seeded' );
