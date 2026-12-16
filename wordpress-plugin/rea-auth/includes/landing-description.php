<?php

if (!defined('ABSPATH')) {
    exit;
}

add_filter('rest_request_after_callbacks', 'rea_landing_filter_rest_response', 10, 3);

function rea_landing_filter_rest_response($response, $handler, $request)
{
    if (is_wp_error($response) || !($response instanceof WP_REST_Response)) {
        return $response;
    }

    if (200 !== (int) $response->get_status()) {
        return $response;
    }

    if (!($request instanceof WP_REST_Request) || 'GET' !== $request->get_method()) {
        return $response;
    }

    $route = $request->get_route();
    $data = $response->get_data();

    if ('/wc/store/v1/products' === $route || '/wc/store/products' === $route) {
        $slug = $request->get_param('slug');

        if (!is_string($slug) || '' === trim($slug) || false !== strpos($slug, ',')) {
            return $response;
        }

        if (!rea_landing_is_list($data) || 1 !== count($data)) {
            return $response;
        }

        $item = rea_landing_replace_description($data[0]);
        if (null === $item) {
            return $response;
        }

        $data[0] = $item;
        $response->set_data($data);

        return $response;
    }

    if (preg_match('#^/wc/store(?:/v1)?/products/[^/]+$#', $route)) {
        $item = rea_landing_replace_description($data);
        if (null === $item) {
            return $response;
        }

        $response->set_data($item);

        return $response;
    }

    return $response;
}

function rea_landing_is_list($value)
{
    if (!is_array($value)) {
        return false;
    }

    $index = 0;
    foreach ($value as $key => $unused) {
        if ($key !== $index) {
            return false;
        }
        $index++;
    }

    return true;
}

function rea_landing_replace_description($item)
{
    if (!is_array($item) && !is_object($item)) {
        return null;
    }

    if (!rea_landing_has_key($item, 'id') || !rea_landing_has_key($item, 'description')) {
        return null;
    }

    $product_id = rea_landing_get_item_value($item, 'id');
    if (!is_int($product_id) || $product_id <= 0) {
        return null;
    }

    if ('product' !== get_post_type($product_id)) {
        return null;
    }

    if ('publish' !== get_post_status($product_id)) {
        return null;
    }

    if ('' !== (string) get_post_field('post_password', $product_id)) {
        return null;
    }

    $landing = rea_landing_get_landing($product_id);
    if (null === $landing) {
        return null;
    }

    $rendered = rea_landing_render_landing($landing);
    if (null === $rendered) {
        return null;
    }

    rea_landing_set_item_value($item, 'description', $rendered);

    return $item;
}

function rea_landing_get_landing($product_id)
{
    if (!function_exists('wc_get_product_terms')) {
        return null;
    }

    $terms = wc_get_product_terms($product_id, 'product_brand');
    if (is_wp_error($terms) || empty($terms)) {
        return null;
    }

    $term = reset($terms);
    if (!is_object($term) || !isset($term->term_id)) {
        return null;
    }

    if (function_exists('get_field')) {
        $landing = get_field('product_single_landing', $term);
    } else {
        $landing = get_term_meta($term->term_id, 'product_single_landing', true);
    }

    if (!is_string($landing) || '' === trim($landing)) {
        return null;
    }

    return $landing;
}

function rea_landing_render_landing($landing)
{
    $level = ob_get_level();
    ob_start();

    try {
        $rendered = do_shortcode($landing);

        while (ob_get_level() > $level) {
            ob_end_clean();
        }

        if (!is_string($rendered)) {
            return null;
        }

        if (trim($rendered) === trim($landing)) {
            return null;
        }

        $rendered = preg_replace('#<script\b[^>]*>.*?</script>#is', '', $rendered);
        $rendered = preg_replace('#<style\b[^>]*>.*?</style>#is', '', $rendered);
        $rendered = preg_replace('#<link\b[^>]*>#i', '', $rendered);

        if (!is_string($rendered)) {
            return null;
        }

        $has_text = '' !== trim(strip_tags($rendered));
        $has_media = (bool) preg_match('#<(?:img|iframe|video)\b#i', $rendered);

        if (!$has_text && !$has_media) {
            return null;
        }

        return $rendered;
    } catch (\Throwable $e) {
        while (ob_get_level() > $level) {
            ob_end_clean();
        }
        error_log('rea_landing: failed to render landing description');
        return null;
    }
}

function rea_landing_has_key($item, $key)
{
    if (is_array($item)) {
        return array_key_exists($key, $item);
    }

    if (is_object($item)) {
        return property_exists($item, $key);
    }

    return false;
}

function rea_landing_get_item_value($item, $key)
{
    if (is_array($item)) {
        return $item[$key];
    }

    if (is_object($item)) {
        return $item->$key;
    }

    return null;
}

function rea_landing_set_item_value(&$item, $key, $value)
{
    if (is_array($item)) {
        $item[$key] = $value;
        return;
    }

    if (is_object($item)) {
        $item->$key = $value;
    }
}
