<?php
// Dev-only. Run inside the WordPress php-fpm container (its uploads folder is writable):
//   docker cp /tmp/rea-seed-live/live-products.json to /tmp/rea-seed-live/
//   docker exec -u www-data <wordpress container> php /tmp/rea-seed-live/seed-live-brands.php
// Seeds the live catalogue from /tmp/rea-seed-live/live-products.json. Matches by SKU, then slug.
// Sets dates, menu_order, total_sales, images, categories, brands. Drafts unrelated published products.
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
require_once ABSPATH . 'wp-admin/includes/file.php';
require_once ABSPATH . 'wp-admin/includes/media.php';
require_once ABSPATH . 'wp-admin/includes/image.php';

$dir = '/tmp/rea-seed-live';
$data = json_decode( file_get_contents( "$dir/live-products.json" ), true );
if ( null === $data ) {
	WP_CLI::error( 'Could not parse live-products.json' );
}
$products = $data['products'];
$brand_order = isset( $data['brand_order'] ) ? $data['brand_order'] : array();
$best_sellers = isset( $data['best_sellers'] ) ? $data['best_sellers'] : array();
$date_asc = isset( $data['date_asc'] ) ? $data['date_asc'] : array();
$default_order = isset( $data['default_order'] ) ? $data['default_order'] : array();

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

// Build lookup maps.
$dateMap = array();
foreach ( $date_asc as $i => $id ) {
	$dateMap[ $id ] = gmdate( 'Y-m-d H:i:s', strtotime( '2024-01-01 00:00:00' ) + $i * 86400 );
}
$bestSellerSalesMap = array();
foreach ( $best_sellers as $r => $id ) {
	$bestSellerSalesMap[ $id ] = 1000 - 10 * $r;
}
$defaultOrderMap = array();
foreach ( $default_order as $i => $id ) {
	$defaultOrderMap[ $id ] = $i + 1; // 1-based
}
$brandOrderMap = array();
foreach ( $brand_order as $slug => $ids ) {
	foreach ( $ids as $i => $id ) {
		if ( ! isset( $brandOrderMap[ $id ] ) ) {
			$brandOrderMap[ $id ] = 1000 + ( $i + 1 ); // 1-based position
		}
	}
}

$seeded_ids = array();
foreach ( $products as $p ) {
	$existing_id = 0;
	if ( ! empty( $p['sku'] ) ) {
		$existing_id = wc_get_product_id_by_sku( $p['sku'] );
	}
	if ( ! $existing_id ) {
		$existing = get_page_by_path( $p['slug'], OBJECT, 'product' );
		if ( $existing ) {
			$existing_id = $existing->ID;
		}
	}

	if ( $existing_id ) {
		$product = wc_get_product( $existing_id );
	} else {
		$product = new WC_Product_Simple();
	}

	$product->set_name( $p['name'] );
	if ( ! $existing_id ) {
		$product->set_slug( $p['slug'] );
	}
	$product->set_short_description( $p['short_description'] );
	$product->set_description( $p['description'] );

	$regular = number_format( $p['regular_price'], 2, '.', '' );
	$sale    = ( $p['on_sale'] && null !== $p['sale_price'] ) ? number_format( $p['sale_price'], 2, '.', '' ) : '';
	$product->set_regular_price( $regular );
	$product->set_sale_price( $sale );
	$product->set_manage_stock( false );
	$product->set_stock_status( $p['in_stock'] ? 'instock' : 'outofstock' );
	$product->set_status( 'publish' );

	$catTerms = array_map( function ( $c ) use ( $catIds ) { return $catIds[ $c['slug'] ]; }, $p['categories'] );
	$product->set_category_ids( $catTerms );

	if ( isset( $dateMap[ $p['id'] ] ) ) {
		$product->set_date_created( $dateMap[ $p['id'] ] );
	}

	if ( isset( $brandOrderMap[ $p['id'] ] ) ) {
		$menu_order = $brandOrderMap[ $p['id'] ];
	} elseif ( isset( $defaultOrderMap[ $p['id'] ] ) ) {
		$menu_order = 2000 + $defaultOrderMap[ $p['id'] ];
	} else {
		$menu_order = 0; // fallback, should not happen
	}
	$product->set_menu_order( $menu_order );

	if ( isset( $bestSellerSalesMap[ $p['id'] ] ) ) {
		$product->set_total_sales( $bestSellerSalesMap[ $p['id'] ] );
	} else {
		$product->set_total_sales( 0 );
	}

	rea_unhook();
	$id = $product->save();
	$seeded_ids[] = $id;

	// SKU with try/catch.
	rea_unhook();
	try {
		$product->set_sku( $p['sku'] );
		$product->save();
	} catch ( Exception $e ) {
		WP_CLI::warning( 'sku ' . $p['sku'] . ': ' . $e->getMessage() );
	}

	// Brands (product_brand terms).
	$brandTerms = array_map( function ( $b ) use ( $brandIds ) { return $brandIds[ $b['slug'] ]; }, $p['brands'] );
	wp_set_object_terms( $id, $brandTerms, 'product_brand' );

	// Images: featured and gallery.
	$image_ids = array();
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

	if ( empty( $product->get_gallery_image_ids() ) && count( $p['images'] ) > 1 ) {
		$gallery_ids = array();
		for ( $i = 1; $i < count( $p['images'] ); $i++ ) {
			$url = $p['images'][ $i ];
			$tmp = download_url( $url );
			if ( is_wp_error( $tmp ) ) {
				WP_CLI::warning( 'image ' . $url . ': ' . $tmp->get_error_message() );
				continue;
			}
			$name = basename( parse_url( $url, PHP_URL_PATH ) );
			$file = array( 'name' => $name, 'tmp_name' => $tmp );
			$image_id = media_handle_sideload( $file, $id );
			if ( is_wp_error( $image_id ) ) {
				WP_CLI::warning( 'image ' . $url . ': ' . $image_id->get_error_message() );
				@unlink( $tmp );
				continue;
			}
			$gallery_ids[] = $image_id;
		}
		if ( ! empty( $gallery_ids ) ) {
			$product->set_gallery_image_ids( $gallery_ids );
			rea_unhook();
			$product->save();
		}
	}

	$ok_identifier = ! empty( $p['sku'] ) ? $p['sku'] : $p['slug'];
	WP_CLI::log( "ok $ok_identifier -> $id" );
}

// Draft other published products not seeded.
$drafted_ids = array();
$all_published = get_posts( array(
	'post_type'      => 'product',
	'post_status'    => 'publish',
	'fields'         => 'ids',
	'posts_per_page' => -1,
	'post__not_in'   => $seeded_ids,
) );
foreach ( $all_published as $pid ) {
	wp_update_post( array(
		'ID'          => $pid,
		'post_status' => 'draft',
	) );
	$drafted_ids[] = $pid;
}
if ( ! empty( $drafted_ids ) ) {
	WP_CLI::log( 'drafted: ' . implode( ',', $drafted_ids ) );
	file_put_contents( "$dir/drafted-ids.txt", implode( ',', $drafted_ids ) );
} else {
	WP_CLI::log( 'drafted: ' );
	file_put_contents( "$dir/drafted-ids.txt", '' );
}

wc_delete_product_transients();
WP_CLI::success( 'seeded' );
