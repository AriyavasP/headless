<?php
/**
 * Prevent WordPress from sending mail to guest placeholder addresses.
 *
 * @package REA_Auth
 */

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

/**
 * Extract the email address from a recipient string.
 *
 * @param mixed $recipient Recipient string.
 * @return string
 */
function rea_auth_guest_email_address( $recipient ) {
	if ( ! is_string( $recipient ) ) {
		return '';
	}

	$recipient = trim( $recipient );
	if ( preg_match( '/<([^<>]+)>/', $recipient, $matches ) ) {
		return trim( $matches[1] );
	}

	return $recipient;
}

/**
 * Check whether a recipient is a guest placeholder address.
 *
 * @param mixed $recipient Recipient string.
 * @return bool
 */
function rea_auth_guest_email_is_placeholder( $recipient ) {
	$email = rea_auth_guest_email_address( $recipient );
	if ( '' === $email ) {
		return false;
	}

	return 1 === preg_match( '/@guest\.invalid$/i', $email );
}

/**
 * Split a to value into individual recipient strings.
 *
 * @param mixed $to To value from wp_mail.
 * @return string[]
 */
function rea_auth_guest_email_recipients( $to ) {
	$recipients = array();
	$items      = is_array( $to ) ? $to : array( $to );

	foreach ( $items as $item ) {
		if ( ! is_string( $item ) ) {
			continue;
		}

		foreach ( explode( ',', $item ) as $part ) {
			$part = trim( $part );
			if ( '' !== $part ) {
				$recipients[] = $part;
			}
		}
	}

	return $recipients;
}

/**
 * Remove guest placeholder recipients when other recipients remain.
 *
 * @param array $atts wp_mail attributes.
 * @return array
 */
function rea_auth_guest_email_filter_wp_mail( $atts ) {
	if ( ! is_array( $atts ) || ! isset( $atts['to'] ) ) {
		return $atts;
	}

	$recipients = rea_auth_guest_email_recipients( $atts['to'] );
	if ( empty( $recipients ) ) {
		return $atts;
	}

	$filtered    = array();
	$placeholder = 0;

	foreach ( $recipients as $recipient ) {
		if ( rea_auth_guest_email_is_placeholder( $recipient ) ) {
			$placeholder++;
			continue;
		}
		$filtered[] = $recipient;
	}

	if ( 0 === $placeholder || count( $filtered ) === 0 ) {
		return $atts;
	}

	if ( is_array( $atts['to'] ) ) {
		$atts['to'] = $filtered;
	} else {
		$atts['to'] = implode( ', ', $filtered );
	}

	return $atts;
}

/**
 * Short-circuit wp_mail when every recipient is a guest placeholder.
 *
 * @param bool|null $return Short-circuit value.
 * @param array     $atts   wp_mail attributes.
 * @return bool|null
 */
function rea_auth_guest_email_pre_wp_mail( $return, $atts ) {
	if ( null !== $return ) {
		return $return;
	}

	if ( ! is_array( $atts ) || ! isset( $atts['to'] ) ) {
		return $return;
	}

	$recipients = rea_auth_guest_email_recipients( $atts['to'] );
	if ( empty( $recipients ) ) {
		return $return;
	}

	foreach ( $recipients as $recipient ) {
		if ( ! rea_auth_guest_email_is_placeholder( $recipient ) ) {
			return $return;
		}
	}

	return true;
}

add_filter( 'wp_mail', 'rea_auth_guest_email_filter_wp_mail' );
add_filter( 'pre_wp_mail', 'rea_auth_guest_email_pre_wp_mail', 10, 2 );
