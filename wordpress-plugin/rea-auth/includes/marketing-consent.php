<?php
/**
 * Marketing consent from the API Gateway checkout request.
 *
 * @package REA_Auth
 */

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

/**
 * Save marketing consent from the request header on completed checkout.
 *
 * @param WC_Order $order Order object.
 * @return void
 */
function rea_auth_save_marketing_opt_in( $order ) {
	if ( ! $order instanceof WC_Order ) {
		return;
	}

	$value = '';
	if ( isset( $_SERVER['HTTP_X_REA_MARKETING_OPT_IN'] ) && is_string( $_SERVER['HTTP_X_REA_MARKETING_OPT_IN'] ) ) {
		$value = wp_unslash( $_SERVER['HTTP_X_REA_MARKETING_OPT_IN'] );
	}

	if ( 'yes' !== $value && 'no' !== $value ) {
		return;
	}

	$order->update_meta_data( '_rea_marketing_opt_in', $value );
	$order->update_meta_data( '_rea_marketing_opt_in_at', current_time( 'mysql', true ) );
	$order->save();
}
add_action( 'woocommerce_store_api_checkout_order_processed', 'rea_auth_save_marketing_opt_in' );

/**
 * Show marketing consent in the admin order screen.
 *
 * @param WC_Order $order Order object.
 * @return void
 */
function rea_auth_render_marketing_opt_in( $order ) {
	if ( ! $order instanceof WC_Order ) {
		return;
	}

	$value = $order->get_meta( '_rea_marketing_opt_in', true );
	if ( 'yes' !== $value && 'no' !== $value ) {
		return;
	}

	$label = 'yes' === $value ? 'รับข่าวสาร: ยินยอม' : 'รับข่าวสาร: ไม่ยินยอม';
	echo '<p>' . esc_html( $label ) . '</p>';
}
add_action( 'woocommerce_admin_order_data_after_billing_address', 'rea_auth_render_marketing_opt_in' );
