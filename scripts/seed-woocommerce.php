<?php
// Dev-only. Run inside the WordPress php-fpm container (its uploads folder is writable):
//   docker cp backend/internal/mock/data/products.json,categories.json,best_sellers.json and public/mock/products/*.webp to /tmp/rea-seed2/
//   docker exec -u www-data <wordpress container> php /tmp/rea-seed2/seed-woocommerce.php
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
// Seeds WooCommerce with the same catalogue as the Go mock backend. Safe to re-run: products are matched by slug.
require_once ABSPATH . 'wp-admin/includes/file.php';
require_once ABSPATH . 'wp-admin/includes/media.php';
require_once ABSPATH . 'wp-admin/includes/image.php';

$dir = '/tmp/rea-seed2';
$products = json_decode( file_get_contents( "$dir/products.json" ), true );
$cats     = json_decode( file_get_contents( "$dir/categories.json" ), true );
$best     = json_decode( file_get_contents( "$dir/best_sellers.json" ), true );

function rea_term( $name, $slug, $tax ) {
	$t = get_term_by( 'slug', $slug, $tax );
	if ( $t ) { return (int) $t->term_id; }
	$r = wp_insert_term( $name, $tax, array( 'slug' => $slug ) );
	if ( is_wp_error( $r ) ) { WP_CLI::error( $r->get_error_message() ); }
	return (int) $r['term_id'];
}

function rea_image( $file, $post_id ) {
	$src = "/tmp/rea-seed2/$file";
	if ( ! file_exists( $src ) ) { return 0; }
	$tmp = wp_tempnam( $file );
	copy( $src, $tmp );
	$id = media_handle_sideload( array( 'name' => $file, 'tmp_name' => $tmp ), $post_id );
	if ( is_wp_error( $id ) ) { @unlink( $tmp ); WP_CLI::warning( $file . ': ' . $id->get_error_message() ); return 0; }
	return (int) $id;
}

$catIds = array();
foreach ( $cats as $c ) {
	if ( strpos( $c['slug'], 'mock-' ) === 0 || 'coming-soon' === $c['slug'] ) { continue; }
	$catIds[ $c['slug'] ] = rea_term( $c['name'], $c['slug'], 'product_cat' );
}
$brandIds = array();
foreach ( $products as $p ) {
	foreach ( ( $p['brands'] ?? array() ) as $b ) {
		$brandIds[ $b['slug'] ] = rea_term( $b['name'], $b['slug'], 'product_brand' );
	}
}

// Hide the shop's old demo products (drafts, reversible) so the listing matches the mock.
$seedSlugs = wp_list_pluck( $products, 'slug' );
$old = get_posts( array( 'post_type' => 'product', 'post_status' => 'publish', 'numberposts' => -1 ) );
$hidden = array();
foreach ( $old as $o ) {
	if ( ! in_array( $o->post_name, $seedSlugs, true ) ) {
		wp_update_post( array( 'ID' => $o->ID, 'post_status' => 'draft' ) );
		$hidden[] = $o->ID;
	}
}
WP_CLI::log( 'old products set to draft: ' . implode( ',', $hidden ) );

$rank = array_flip( array_map( 'strval', $best ) );
foreach ( $products as $p ) {
	$existing = get_page_by_path( $p['slug'], OBJECT, 'product' );
	if ( $existing ) { WP_CLI::log( 'exists ' . $p['slug'] ); $product = wc_get_product( $existing->ID ); }
	else { $product = new WC_Product_Simple(); }

	$regular = number_format( (int) $p['prices']['regular_price'] / 100, 2, '.', '' );
	$sale    = $p['on_sale'] && '' !== $p['prices']['sale_price'] ? number_format( (int) $p['prices']['sale_price'] / 100, 2, '.', '' ) : '';
	$product->set_name( $p['name'] );
	$product->set_slug( $p['slug'] );
	$product->set_menu_order( (int) array_search( $p['slug'], $seedSlugs, true ) + 1 );
	$product->set_status( 'publish' );
	$product->set_short_description( $p['short_description'] );
	$product->set_description( $p['description'] );
	$product->set_regular_price( $regular );
	$product->set_sale_price( $sale );
	$product->set_manage_stock( false );
	$product->set_stock_status( $p['is_in_stock'] ? 'instock' : 'outofstock' );
	$product->set_category_ids( array_values( array_map( function ( $c ) use ( $catIds ) { return $catIds[ $c['slug'] ]; }, $p['categories'] ) ) );
	rea_unhook();
	$id = $product->save();

	rea_unhook();
	try { $product->set_sku( $p['sku'] ); $product->save(); } catch ( Exception $e ) { WP_CLI::warning( 'sku ' . $p['sku'] . ': ' . $e->getMessage() ); }

	$brandTerms = array_map( function ( $b ) use ( $brandIds ) { return $brandIds[ $b['slug'] ]; }, $p['brands'] ?? array() );
	wp_set_object_terms( $id, $brandTerms, 'product_brand' );

	if ( ! $product->get_image_id() && ! empty( $p['images'] ) ) {
		$ids = array();
		foreach ( $p['images'] as $img ) { $ids[] = rea_image( basename( $img['src'] ), $id ); }
		$ids = array_values( array_filter( $ids ) );
		if ( $ids ) {
			$product->set_image_id( $ids[0] );
			$product->set_gallery_image_ids( array_slice( $ids, 1 ) );
			rea_unhook();
			$product->save();
		}
	}
	$sales = isset( $rank[ (string) $p['id'] ] ) ? 1000 - 10 * $rank[ (string) $p['id'] ] : 0;
	$product->set_total_sales( $sales );
	$product->save();
	WP_CLI::log( "ok {$p['slug']} -> $id" );
}
wc_delete_product_transients();
WP_CLI::success( 'seeded' );
