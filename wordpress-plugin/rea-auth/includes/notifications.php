<?php

if (!defined('ABSPATH')) {
	exit;
}

add_action('woocommerce_store_api_checkout_update_order_from_request', 'rea_notify_link_customer_to_order', 10, 2);
add_action('woocommerce_order_status_changed', 'rea_notify_queue_order_status_notification', 20, 4);
add_action('woocommerce_pre_payment_complete', 'rea_notify_mark_gateway_payment', 10, 1);
add_action('rea_notify_retry', 'rea_notify_retry_notification', 10, 2);

$rea_notify_queue = array();
$rea_notify_gateway_payment_order_ids = array();
$rea_notify_shutdown_registered = false;

function rea_notify_link_customer_to_order($order, $request)
{
	if (!defined('REA_AUTH_SECRET') || !is_string(REA_AUTH_SECRET) || '' === REA_AUTH_SECRET) {
		return;
	}

	if (!($order instanceof WC_Order) || !($request instanceof WP_REST_Request)) {
		return;
	}

	$secret = $request->get_header('x-rea-secret');
	$customer = $request->get_header('x-rea-customer');

	if (!is_string($secret) || !is_string($customer)) {
		return;
	}

	if (!hash_equals(REA_AUTH_SECRET, $secret)) {
		return;
	}

	if (!preg_match('/^\d+$/', $customer)) {
		return;
	}

	$user_id = (int) $customer;

	if ($user_id <= 0) {
		return;
	}

	$user = get_userdata($user_id);

	if (!$user) {
		return;
	}

	if (user_can($user_id, 'manage_woocommerce') || user_can($user_id, 'manage_options')) {
		return;
	}

	$order->set_customer_id($user_id);
}

function rea_notify_mark_gateway_payment($order_id)
{
	if (!is_numeric($order_id) || (int) $order_id <= 0) {
		return;
	}

	global $rea_notify_gateway_payment_order_ids;

	if (!is_array($rea_notify_gateway_payment_order_ids)) {
		$rea_notify_gateway_payment_order_ids = array();
	}

	$rea_notify_gateway_payment_order_ids[(int) $order_id] = true;
}

function rea_notify_queue_order_status_notification($order_id, $from, $to, $order)
{
	if (!defined('REA_BACKEND_URL') || !is_string(REA_BACKEND_URL) || '' === REA_BACKEND_URL) {
		return;
	}

	if (!defined('REA_AUTH_SECRET') || !is_string(REA_AUTH_SECRET) || '' === REA_AUTH_SECRET) {
		return;
	}

	if (!($order instanceof WC_Order) || 'shop_order' !== $order->get_type()) {
		return;
	}

	if ($order->get_customer_id() <= 0) {
		return;
	}

	$type = rea_notify_map_status_to_type($order, $to);

	if (null === $type) {
		return;
	}

	global $rea_notify_queue;
	global $rea_notify_shutdown_registered;

	$rea_notify_queue[] = array(
		'order_id' => $order_id,
		'type'     => $type,
	);

	if (!$rea_notify_shutdown_registered) {
		add_action('shutdown', 'rea_notify_process_queue', 9999);
		$rea_notify_shutdown_registered = true;
	}
}

function rea_notify_map_status_to_type($order, $to)
{
	switch ($to) {
		case 'processing':
			if ('cod' === $order->get_payment_method()) {
				return 'order_received';
			}

			global $rea_notify_gateway_payment_order_ids;

			if (isset($rea_notify_gateway_payment_order_ids[$order->get_id()])) {
				return 'payment_success';
			}

			return 'processing';
		case 'completed':
			// In this shop "completed" means the payment succeeded. The 'shipped' type is kept for a future shipping status.
			return 'payment_success';
		case 'cancelled':
			return 'cancelled';
		case 'refunded':
			return 'refunded';
		default:
			return null;
	}
}

function rea_notify_process_queue()
{
	global $rea_notify_queue;

	if (empty($rea_notify_queue)) {
		return;
	}

	foreach ($rea_notify_queue as $item) {
		try {
			$order = wc_get_order($item['order_id']);

			if (!($order instanceof WC_Order)) {
				continue;
			}

			$payload = rea_notify_build_payload($order, $item['type']);

			if (null === $payload) {
				continue;
			}

			$success = rea_notify_send_notification($payload);

			if (!$success && function_exists('as_schedule_single_action')) {
				as_schedule_single_action(time() + 60, 'rea_notify_retry', array($payload, 1));
			}
		} catch (\Throwable $e) {
			error_log('rea_notify: failed to process notification for order ' . (int) $item['order_id']);
		}
	}

	$rea_notify_queue = array();
}

function rea_notify_build_payload($order, $type)
{
	$tracking_provider = rea_notify_get_tracking_meta($order, 'tracking_provider');
	$tracking_number = rea_notify_get_tracking_meta($order, 'tracking_number');

	return array(
		'order_id'         => (int) $order->get_id(),
		'order_number'     => (string) $order->get_order_number(),
		'user_id'          => (int) $order->get_customer_id(),
		'type'             => $type,
		'total_minor'      => (int) round((float) $order->get_total() * 100),
		'tracking_provider' => $tracking_provider,
		'tracking_number'   => $tracking_number,
	);
}

function rea_notify_get_tracking_meta($order, $key)
{
	$order_number = $order->get_order_number();
	$value = get_post_meta($order_number, $key, true);

	if ('' === (string) $value) {
		$value = $order->get_meta($key);
	}

	$value = sanitize_text_field((string) $value);

	if (function_exists('mb_substr')) {
		return mb_substr($value, 0, 100);
	}

	return substr($value, 0, 100);
}

function rea_notify_send_notification($payload)
{
	if (!defined('REA_BACKEND_URL') || !defined('REA_AUTH_SECRET')) {
		return false;
	}

	$url = untrailingslashit(REA_BACKEND_URL) . '/api/notifications/webhook';

	$response = wp_remote_post(
		$url,
		array(
			'timeout'     => 3,
			'redirection' => 0,
			'headers'     => array(
				'Content-Type' => 'application/json',
				'X-REA-Secret' => REA_AUTH_SECRET,
			),
			'body'        => wp_json_encode($payload),
		)
	);

	if (is_wp_error($response)) {
		return false;
	}

	$status_code = wp_remote_retrieve_response_code($response);

	return is_numeric($status_code) && $status_code >= 200 && $status_code < 300;
}

function rea_notify_retry_notification($payload, $attempt)
{
	if (!is_array($payload) || !is_numeric($attempt)) {
		return;
	}

	$attempt = (int) $attempt;

	if ($attempt > 3) {
		return;
	}

	$success = rea_notify_send_notification($payload);

	if (!$success && $attempt < 3 && function_exists('as_schedule_single_action')) {
		$delay = 1 === $attempt ? 300 : 1800;

		as_schedule_single_action(time() + $delay, 'rea_notify_retry', array($payload, $attempt + 1));
	}
}
