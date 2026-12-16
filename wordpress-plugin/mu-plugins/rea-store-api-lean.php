<?php
/**
 * Plugin Name: REA Store API lean
 * Description: For headless cart requests only, do not load plugins that are slow and unused there. Elementor and Omise cost about 60 percent of each cart request. Disable by defining REA_STORE_API_LEAN as false.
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

// Determine if active
$active = false;
if ( $path === '/wp-json/wc/store/v1/cart' || strpos( $path, '/wp-json/wc/store/v1/cart/' ) === 0 ) {
    $active = true;
} elseif ( $path === '/wp-json/wc/store/v1/checkout' && $_SERVER['REQUEST_METHOD'] === 'GET' ) {
    $active = true;
}

if ( ! $active ) {
    return;
}

// Active: filter active plugins
add_filter( 'option_active_plugins', function( $plugins ) {
    if ( ! is_array( $plugins ) ) {
        return $plugins;
    }
    $remove = array( 'elementor', 'elementor-pro', 'omise' );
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
