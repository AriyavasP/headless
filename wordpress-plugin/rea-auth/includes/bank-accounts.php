<?php
/**
 * Public bank accounts for bank transfer orders.
 */

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

function rea_public_bank_accounts(): array {
	$bacs_settings = get_option( 'woocommerce_bacs_settings' );
	if ( ! is_array( $bacs_settings ) || ( $bacs_settings['enabled'] ?? '' ) !== 'yes' ) {
		return array();
	}

	$raw_accounts = get_option( 'woocommerce_bacs_accounts', array() );
	if ( ! is_array( $raw_accounts ) ) {
		return array();
	}

	$clean = static function ( $value ): string {
		$text = sanitize_text_field( is_scalar( $value ) ? (string) $value : '' );
		return function_exists( 'mb_substr' ) ? mb_substr( $text, 0, 100 ) : substr( $text, 0, 100 );
	};

	$accounts = array();
	foreach ( $raw_accounts as $raw_account ) {
		if ( ! is_array( $raw_account ) ) {
			continue;
		}

		$account_number = $clean( $raw_account['account_number'] ?? '' );
		if ( '' === $account_number ) {
			continue;
		}

		$accounts[] = array(
			'bankName'      => $clean( $raw_account['bank_name'] ?? '' ),
			'accountName'   => $clean( $raw_account['account_name'] ?? '' ),
			'accountNumber' => $account_number,
			'branch'        => $clean( $raw_account['sort_code'] ?? '' ),
		);

		if ( count( $accounts ) >= 10 ) {
			break;
		}
	}

	return $accounts;
}
