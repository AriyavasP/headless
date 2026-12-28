<?php
/**
 * Plugin Name: REA Store API lean
 * Description: On headless cart and GET checkout requests, do not load Elementor, Elementor Pro and Omise. On GET requests to the REA REST API (/wp-json/rea/v1/) and the Store API products route (/wp-json/wc/store/v1/products), do not load just Elementor and Elementor Pro. Elementor and Omise cost about 60 percent of each cart request. Disable by defining REA_STORE_API_LEAN as false.
 */

// Kill switch
if ( defined( 'REA_STORE_API_LEAN' ) && ! REA_STORE_API_LEAN ) {
    return;
}

// Need request URI and method
if ( ! isset( $_SERVER['REQUEST_URI'] ) || ! isset( $_SERVER['REQUEST_METHOD'] ) ) {
    return;
}

// If rest_route query parameter is present, do nothing
if ( isset( $_GET['rest_route'] ) ) {
    return;
}
$query_string = parse_url( $_SERVER['REQUEST_URI'], PHP_URL_QUERY );
if ( $query_string !== null && strpos( $query_string, 'rest_route' ) !== false ) {
    return;
}

// Get path
$path = parse_url( $_SERVER['REQUEST_URI'], PHP_URL_PATH );
if ( $path === null || $path === false ) {
    return;
}

// Strip one trailing slash
if ( substr( $path, -1 ) === '/' ) {
    $path = substr( $path, 0, -1 );
}

// Reject paths with .. or %
if ( strpos( $path, '..' ) !== false || strpos( $path, '%' ) !== false ) {
    return;
}

// Determine if active and which plugins to remove
$active = false;
$remove = array();

$is_cart = ( $path === '/wp-json/wc/store/v1/cart' || strpos( $path, '/wp-json/wc/store/v1/cart/' ) === 0 );
$is_checkout_get = ( $path === '/wp-json/wc/store/v1/checkout' && $_SERVER['REQUEST_METHOD'] === 'GET' );
$is_rea_get = ( $_SERVER['REQUEST_METHOD'] === 'GET' && ( $path === '/wp-json/rea/v1' || strpos( $path, '/wp-json/rea/v1/' ) === 0 ) );
$is_products_get = ( $_SERVER['REQUEST_METHOD'] === 'GET' && ( $path === '/wp-json/wc/store/v1/products' || strpos( $path, '/wp-json/wc/store/v1/products/' ) === 0 ) );

if ( $is_cart || $is_checkout_get ) {
    $active = true;
    $remove = array( 'elementor', 'elementor-pro', 'omise' );
} elseif ( $is_rea_get || $is_products_get ) {
    $active = true;
    $remove = array( 'elementor', 'elementor-pro' );
}

if ( ! $active ) {
    return;
}

// Active: filter active plugins
add_filter( 'option_active_plugins', function( $plugins ) use ( $remove ) {
    if ( ! is_array( $plugins ) ) {
        return $plugins;
    }
    $filtered = array();
    foreach ( $plugins as $plugin ) {
        $dir = strstr( $plugin, '/', true );
        if ( $dir === false ) {
            $dir = $plugin;
        }
        if ( ! in_array( $dir, $remove, true ) ) {
            $filtered[] = $plugin;
        }
    }
    return $filtered;
} );

// Safety net: prevent saving filtered list
add_filter( 'pre_update_option_active_plugins', function( $new_value, $old_value ) {
    return $old_value;
}, 10, 2 );
