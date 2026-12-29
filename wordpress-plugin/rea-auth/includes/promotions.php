<?php
/**
 * Promotion data and Store API redeem enforcement.
 */

defined( 'ABSPATH' ) || exit;

function rea_promo_product_id( $product ): int {
	if ( is_object( $product ) ) {
		if ( method_exists( $product, 'get_parent_id' ) ) {
			$parent_id = (int) $product->get_parent_id();
			if ( $parent_id > 0 ) {
				return $parent_id;
			}
		}
		if ( method_exists( $product, 'get_id' ) ) {
			return (int) $product->get_id();
		}
		return 0;
	}

	if ( is_numeric( $product ) ) {
		$product_id = (int) $product;
		if ( function_exists( 'wp_get_post_parent_id' ) ) {
			$parent_id = (int) wp_get_post_parent_id( $product_id );
			if ( $parent_id > 0 ) {
				return $parent_id;
			}
		}
		return $product_id;
	}

	return 0;
}

function rea_promo_is_redeem_product( $product ): bool {
	$product_id = rea_promo_product_id( $product );
	if ( ! $product_id ) {
		return false;
	}

	return has_term( 'redeem', 'product_cat', $product_id );
}

function rea_promo_decode_column( $value ): array {
	if ( ! is_string( $value ) || '' === $value ) {
		return array();
	}

	if ( ! is_serialized( $value ) ) {
		return array();
	}

	$decoded = @unserialize( $value, array( 'allowed_classes' => false ) );
	if ( ! is_array( $decoded ) ) {
		return array();
	}

	return $decoded;
}

function rea_promo_parse_conditions( array $conditions ): ?array {
	$min = null;
	$audience = 'all';
	$groups = array();
	$subtotal_count = 0;

	foreach ( $conditions as $condition ) {
		if ( ! is_array( $condition ) ) {
			return null;
		}

		$type = isset( $condition['type'] ) ? (string) $condition['type'] : '';
		$options = isset( $condition['options'] ) && is_array( $condition['options'] ) ? $condition['options'] : array();

		if ( 'cart_subtotal' === $type ) {
			$subtotal_count++;
			$method = isset( $options['comparison_value_method'] ) ? html_entity_decode( (string) $options['comparison_value_method'], ENT_QUOTES, 'UTF-8' ) : '';
			if ( '>=' !== $method ) {
				return null;
			}
			if ( ! isset( $options['comparison_value'] ) || ! is_numeric( $options['comparison_value'] ) ) {
				return null;
			}
			$min = (float) $options['comparison_value'];
		} elseif ( 'cart_items_count' === $type ) {
			$method_raw = isset( $options['comparison_value_method'] ) ? (string) $options['comparison_value_method'] : '';
			$method = html_entity_decode( $method_raw, ENT_QUOTES, 'UTF-8' );
			if ( ! isset( $options['comparison_value'] ) || ! is_numeric( $options['comparison_value'] ) ) {
				return null;
			}

			$value = (float) $options['comparison_value'];
			$valid = false;
			if ( '>' === $method && $value <= 1 ) {
				$valid = true;
			} elseif ( '>=' === $method && $value <= 2 ) {
				$valid = true;
			}

			if ( ! $valid ) {
				return null;
			}
		} elseif ( in_array( $type, array( 'product_categories_all', 'product_brands_all', 'product_tags_all' ), true ) ) {
			if ( 'product_categories_all' === $type ) {
				$taxonomy = 'product_cat';
			} elseif ( 'product_brands_all' === $type ) {
				$taxonomy = 'product_brand';
			} else {
				$taxonomy = 'product_tag';
			}

			$list_method = isset( $options['comparison_list_method'] ) ? (string) $options['comparison_list_method'] : '';
			if ( 'in_list' === $list_method ) {
				$exclude = false;
			} elseif ( 'not_in_list' === $list_method ) {
				$exclude = true;
			} else {
				return null;
			}

			if ( ! isset( $options['comparison_list'] ) || ! is_array( $options['comparison_list'] ) || empty( $options['comparison_list'] ) ) {
				return null;
			}
			$ids = array_map( 'intval', array_values( $options['comparison_list'] ) );

			$start = isset( $options['start_range'] ) ? $options['start_range'] : null;
			if ( 1 !== $start && '1' !== $start ) {
				return null;
			}

			if ( array_key_exists( 'end_range', $options ) ) {
				$end = $options['end_range'];
				if ( ! ( null === $end || '' === $end || 0 === $end || '0' === $end ) ) {
					return null;
				}
			}

			if ( array_key_exists( 'product_measure', $options ) && 'qty' !== $options['product_measure'] ) {
				return null;
			}

			$groups[] = array(
				'taxonomy' => $taxonomy,
				'ids' => $ids,
				'exclude' => $exclude,
			);
		} elseif ( 'customer_logged' === $type ) {
			if ( ! isset( $options['comparison_bin_value'] ) || '' === $options['comparison_bin_value'] ) {
				continue;
			}

			$bin = (string) $options['comparison_bin_value'];
			if ( 'yes' === $bin ) {
				$audience = 'member';
			} elseif ( 'no' === $bin ) {
				$audience = 'guest';
			} else {
				return null;
			}
		} else {
			return null;
		}
	}

	if ( 1 !== $subtotal_count || null === $min ) {
		return null;
	}

	return array(
		'min' => $min,
		'audience' => $audience,
		'groups' => $groups,
	);
}

function rea_promo_rules(): array {
	static $cache = null;
	if ( null !== $cache ) {
		return $cache;
	}

	$empty = array(
		'redeem' => array(),
		'gifts' => array(),
	);

	global $wpdb;
	if ( ! isset( $wpdb ) || ! is_object( $wpdb ) ) {
		$cache = $empty;
		return $cache;
	}

	$table = $wpdb->prefix . 'wdp_rules';
	$like = $wpdb->esc_like( $table );
	$found = $wpdb->get_var( $wpdb->prepare( 'SHOW TABLES LIKE %s', $like ) );
	if ( (string) $found !== $table ) {
		$cache = $empty;
		return $cache;
	}

	$rows = $wpdb->get_results(
		"SELECT id, filters, conditions, additional, product_adjustments, get_products FROM {$table} WHERE enabled = 1 AND deleted = 0 ORDER BY priority, id",
		ARRAY_A
	);

	if ( ! is_array( $rows ) ) {
		$cache = $empty;
		return $cache;
	}

	$redeem = array();
	$gifts = array();

	foreach ( $rows as $row ) {
		$filters = rea_promo_decode_column( isset( $row['filters'] ) ? $row['filters'] : '' );
		$conditions = rea_promo_decode_column( isset( $row['conditions'] ) ? $row['conditions'] : '' );
		$additional = rea_promo_decode_column( isset( $row['additional'] ) ? $row['additional'] : '' );
		$product_adjustments = rea_promo_decode_column( isset( $row['product_adjustments'] ) ? $row['product_adjustments'] : '' );
		$get_products = rea_promo_decode_column( isset( $row['get_products'] ) ? $row['get_products'] : '' );

		if ( isset( $additional['conditions_relationship'] ) && 'and' !== $additional['conditions_relationship'] ) {
			continue;
		}

		$today = gmdate( 'Y-m-d' );
		$date_from = isset( $additional['date_from'] ) && is_string( $additional['date_from'] ) ? trim( $additional['date_from'] ) : '';
		if ( '' !== $date_from && $today < $date_from ) {
			continue;
		}

		$date_to = isset( $additional['date_to'] ) && is_string( $additional['date_to'] ) ? trim( $additional['date_to'] ) : '';
		if ( '' !== $date_to && $today > $date_to ) {
			continue;
		}

		$parsed = rea_promo_parse_conditions( $conditions );
		if ( null === $parsed ) {
			continue;
		}

		if ( is_array( $filters ) && 1 === count( $filters ) ) {
			$filter = reset( $filters );
			if (
				is_array( $filter ) &&
				isset( $filter['type'] ) && 'products' === $filter['type'] &&
				isset( $filter['method'] ) && 'in_list' === $filter['method'] &&
				isset( $filter['value'] ) && is_array( $filter['value'] ) && ! empty( $filter['value'] ) &&
				isset( $product_adjustments['type'] ) && 'total' === $product_adjustments['type'] &&
				isset( $product_adjustments['total'] ) && is_array( $product_adjustments['total'] ) &&
				isset( $product_adjustments['total']['type'] ) && 'price__fixed' === $product_adjustments['total']['type'] &&
				isset( $product_adjustments['total']['value'] ) && is_numeric( $product_adjustments['total']['value'] ) &&
				empty( $get_products['value'] )
			) {
				$price = (float) $product_adjustments['total']['value'];
				foreach ( $filter['value'] as $raw_id ) {
					$product_id = (int) $raw_id;
					if ( $product_id <= 0 || isset( $redeem[ $product_id ] ) ) {
						continue;
					}

					$redeem[ $product_id ] = array(
						'price' => $price,
						'min' => $parsed['min'],
						'audience' => $parsed['audience'],
						'groups' => $parsed['groups'],
					);
				}
			}
		}

		if (
			isset( $get_products['value'] ) &&
			is_array( $get_products['value'] ) &&
			! empty( $get_products['value'] )
		) {
			$gift_ids = array();
			$is_gift = true;

			foreach ( $get_products['value'] as $gift_item ) {
				if (
					! is_array( $gift_item ) ||
					! isset( $gift_item['type'] ) || 'product' !== $gift_item['type'] ||
					! isset( $gift_item['gift_mode'] ) || 'giftable_products' !== $gift_item['gift_mode'] ||
					! isset( $gift_item['value'] ) || ! is_array( $gift_item['value'] ) || empty( $gift_item['value'] )
				) {
					$is_gift = false;
					break;
				}

				foreach ( $gift_item['value'] as $raw_id ) {
					$gift_id = (int) $raw_id;
					if ( $gift_id > 0 ) {
						$gift_ids[] = $gift_id;
					}
				}
			}

			if ( $is_gift && ! empty( $gift_ids ) ) {
				$adjustment_total_value_empty = true;
				if ( isset( $product_adjustments['total'] ) && is_array( $product_adjustments['total'] ) && array_key_exists( 'value', $product_adjustments['total'] ) ) {
					$adjustment_total_value_empty = empty( $product_adjustments['total']['value'] );
				}

				if ( $adjustment_total_value_empty ) {
					$gifts[] = array(
						'min' => $parsed['min'],
						'audience' => $parsed['audience'],
						'ids' => $gift_ids,
					);
				}
			}
		}
	}

	$cache = array(
		'redeem' => $redeem,
		'gifts' => $gifts,
	);

	return $cache;
}

function rea_promo_cart_lines( $cart ): array {
	$lines = array();

	if ( ! is_object( $cart ) || ! method_exists( $cart, 'get_cart' ) ) {
		return $lines;
	}

	$cart_items = $cart->get_cart();
	if ( ! is_array( $cart_items ) ) {
		return $lines;
	}

	foreach ( $cart_items as $item ) {
		if ( ! is_array( $item ) ) {
			continue;
		}

		$data = isset( $item['data'] ) ? $item['data'] : null;
		$product_id = isset( $item['product_id'] ) ? (int) $item['product_id'] : 0;
		$quantity = isset( $item['quantity'] ) ? (int) $item['quantity'] : 0;
		$key = isset( $item['key'] ) ? (string) $item['key'] : '';
		$sku = ( is_object( $data ) && method_exists( $data, 'get_sku' ) ) ? (string) $data->get_sku() : '';

		if ( isset( $item['line_subtotal'] ) ) {
			$subtotal = (float) $item['line_subtotal'];
		} else {
			$price = ( is_object( $data ) && method_exists( $data, 'get_price' ) ) ? (float) $data->get_price() : 0.0;
			$subtotal = $price * $quantity;
		}

		if ( is_object( $data ) ) {
			$redeem = rea_promo_is_redeem_product( $data );
		} else {
			$redeem = rea_promo_is_redeem_product( $product_id );
		}

		$lines[] = array(
			'key' => $key,
			'product_id' => $product_id,
			'sku' => $sku,
			'quantity' => $quantity,
			'subtotal' => $subtotal,
			'redeem' => (bool) $redeem,
		);
	}

	return $lines;
}

function rea_promo_evaluate_redeem( int $product_id, array $rule, array $lines ): array {
	$min = isset( $rule['min'] ) ? (float) $rule['min'] : 0.0;
	$product = wc_get_product( $product_id );
	$regular_price = $product ? (float) $product->get_regular_price() : 0.0;
	$required = max( 0.0, $min - $regular_price );

	$other = 0.0;
	foreach ( $lines as $line ) {
		$subtotal = isset( $line['subtotal'] ) ? (float) $line['subtotal'] : 0.0;
		if ( empty( $line['redeem'] ) && $subtotal > 0 ) {
			$other += $subtotal;
		}
	}

	$groups = isset( $rule['groups'] ) && is_array( $rule['groups'] ) ? $rule['groups'] : array();
	$group_keys = array();
	$groups_satisfied = true;
	$needs = array();

	foreach ( $groups as $group ) {
		$taxonomy = isset( $group['taxonomy'] ) ? (string) $group['taxonomy'] : '';
		$ids = isset( $group['ids'] ) && is_array( $group['ids'] ) ? array_map( 'intval', $group['ids'] ) : array();
		$exclude = ! empty( $group['exclude'] );
		$keys = array();

		foreach ( $lines as $line ) {
			if ( ! empty( $line['redeem'] ) ) {
				continue;
			}

			$subtotal = isset( $line['subtotal'] ) ? (float) $line['subtotal'] : 0.0;
			if ( $subtotal <= 0 ) {
				continue;
			}

			$line_product_id = isset( $line['product_id'] ) ? (int) $line['product_id'] : 0;
			if ( $line_product_id <= 0 ) {
				continue;
			}

			$has = has_term( $ids, $taxonomy, $line_product_id );
			if ( $exclude ) {
				$has = ! $has;
			}

			if ( $has ) {
				$keys[] = isset( $line['key'] ) ? (string) $line['key'] : '';
			}
		}

		$group_keys[] = $keys;

		if ( empty( $keys ) ) {
			$groups_satisfied = false;
			if ( ! $exclude ) {
				foreach ( $ids as $term_id ) {
					$term = get_term( $term_id, $taxonomy );
					if ( $term && ! is_wp_error( $term ) && isset( $term->name ) ) {
						$needs[] = (string) $term->name;
					}
				}
			}
		}
	}

	$audience = isset( $rule['audience'] ) ? (string) $rule['audience'] : 'all';
	$audience_ok = true;
	if ( 'member' === $audience ) {
		$audience_ok = is_user_logged_in();
	} elseif ( 'guest' === $audience ) {
		$audience_ok = ! is_user_logged_in();
	}

	$eligible = ( $other + 0.001 >= $required ) && $groups_satisfied && $audience_ok;

	return array(
		'required' => $required,
		'other' => $other,
		'eligible' => $eligible,
		'groups' => $group_keys,
		'needs' => $needs,
	);
}

function rea_promo_minor( float $amount ): int {
	return (int) round( $amount * pow( 10, wc_get_price_decimals() ) );
}

function rea_promo_cart_data(): array {
	$default = array(
		'otherSubtotal' => 0,
		'redeem' => array(),
		'gifts' => array(),
		'member' => is_user_logged_in(),
	);

	if ( ! function_exists( 'WC' ) ) {
		return $default;
	}

	$woocommerce = WC();
	if ( ! is_object( $woocommerce ) || ! isset( $woocommerce->cart ) || ! is_object( $woocommerce->cart ) ) {
		return $default;
	}

	$cart = $woocommerce->cart;
	if ( ! method_exists( $cart, 'get_cart' ) ) {
		return $default;
	}

	$lines = rea_promo_cart_lines( $cart );
	$other = 0.0;
	$all_subtotal = 0.0;

	foreach ( $lines as $line ) {
		$subtotal = isset( $line['subtotal'] ) ? (float) $line['subtotal'] : 0.0;
		$all_subtotal += $subtotal;
		if ( empty( $line['redeem'] ) && $subtotal > 0 ) {
			$other += $subtotal;
		}
	}

	$rules = rea_promo_rules();
	$redeem_list = array();

	foreach ( $rules['redeem'] as $product_id => $rule ) {
		$product_id = (int) $product_id;
		$product = wc_get_product( $product_id );
		if ( ! $product || 'publish' !== $product->get_status() || ! rea_promo_is_redeem_product( $product ) ) {
			continue;
		}

		$eval = rea_promo_evaluate_redeem( $product_id, $rule, $lines );
		$product_sku = (string) $product->get_sku();
		$in_cart = false;

		foreach ( $lines as $line ) {
			if ( (int) $line['product_id'] === $product_id ) {
				$in_cart = true;
				break;
			}

			$line_sku = isset( $line['sku'] ) ? (string) $line['sku'] : '';
			if ( '' !== $product_sku && '' !== $line_sku && $line_sku === $product_sku ) {
				$in_cart = true;
				break;
			}
		}

		$redeem_list[] = array(
			'id' => $product_id,
			'dealPrice' => rea_promo_minor( isset( $rule['price'] ) ? (float) $rule['price'] : 0.0 ),
			'required' => rea_promo_minor( (float) $eval['required'] ),
			'eligible' => (bool) $eval['eligible'],
			'inCart' => $in_cart,
			'needs' => array_values( $eval['needs'] ),
			'groups' => array_values( $eval['groups'] ),
		);
	}

	$gift_list = array();

	foreach ( $rules['gifts'] as $rule ) {
		$ids = array();
		$names = array();
		$rule_ids = isset( $rule['ids'] ) && is_array( $rule['ids'] ) ? $rule['ids'] : array();

		foreach ( $rule_ids as $id ) {
			$id = (int) $id;
			if ( $id <= 0 ) {
				continue;
			}

			$product = wc_get_product( $id );
			if ( ! $product || 'publish' !== $product->get_status() ) {
				continue;
			}

			$ids[] = $id;
			$names[] = html_entity_decode( (string) $product->get_name(), ENT_QUOTES, 'UTF-8' );
		}

		if ( empty( $ids ) ) {
			continue;
		}

		$threshold = isset( $rule['min'] ) ? (float) $rule['min'] : 0.0;
		$gift_list[] = array(
			'threshold' => rea_promo_minor( $threshold ),
			'subtotal' => rea_promo_minor( $all_subtotal ),
			'reached' => ( $all_subtotal + 0.001 >= $threshold ),
			'audience' => isset( $rule['audience'] ) ? (string) $rule['audience'] : 'all',
			'productIds' => $ids,
			'names' => $names,
		);
	}

	usort(
		$gift_list,
		function ( $a, $b ) {
			return $a['threshold'] <=> $b['threshold'];
		}
	);

	return array(
		'otherSubtotal' => rea_promo_minor( $other ),
		'redeem' => $redeem_list,
		'gifts' => $gift_list,
		'member' => is_user_logged_in(),
	);
}

function rea_promo_register_store_api_data(): void {
	if ( ! function_exists( 'woocommerce_store_api_register_endpoint_data' ) ) {
		return;
	}

	if ( ! class_exists( 'Automattic\\WooCommerce\\StoreApi\\Schemas\\V1\\CartSchema' ) ) {
		return;
	}

	woocommerce_store_api_register_endpoint_data(
		array(
			'endpoint' => \Automattic\WooCommerce\StoreApi\Schemas\V1\CartSchema::IDENTIFIER,
			'namespace' => 'rea',
			'data_callback' => 'rea_promo_cart_data',
			'schema_callback' => 'rea_promo_cart_schema',
			'schema_type' => ARRAY_A,
		)
	);
}
add_action( 'woocommerce_blocks_loaded', 'rea_promo_register_store_api_data' );

// WooCommerce expects the properties map only, it wraps it in the object schema itself.
function rea_promo_cart_schema(): array {
	return array(
		'otherSubtotal' => array(
			'description' => 'ยอดรวมสินค้าอื่นในตะกร้า',
			'type' => 'integer',
			'context' => array( 'view', 'edit' ),
			'readonly' => true,
		),
		'redeem' => array(
			'description' => 'ข้อมูลสินค้าแลกซื้อ',
			'type' => 'array',
			'context' => array( 'view', 'edit' ),
			'readonly' => true,
		),
		'gifts' => array(
			'description' => 'ข้อมูลของแถม',
			'type' => 'array',
			'context' => array( 'view', 'edit' ),
			'readonly' => true,
		),
		'member' => array(
			'description' => 'สถานะสมาชิก',
			'type' => 'boolean',
			'context' => array( 'view', 'edit' ),
			'readonly' => true,
		),
	);
}

function rea_promo_redeem_limit_message(): string {
	return 'สินค้าแลกซื้อซื้อได้อย่างละ 1 ชิ้น';
}

function rea_promo_redeem_not_eligible_message(): string {
	return 'ยอดสินค้าอื่นในตะกร้ายังไม่ถึงเกณฑ์แลกซื้อ';
}

function rea_promo_validate_add_to_cart( $product, $request ): void {
	if ( ! rea_promo_is_redeem_product( $product ) ) {
		return;
	}

	$product_id = rea_promo_product_id( $product );
	$quantity = (int) ( $request['quantity'] ?? 1 );

	$lines = array();
	if ( function_exists( 'WC' ) ) {
		$cart = WC()->cart;
		if ( $cart && is_object( $cart ) && method_exists( $cart, 'get_cart' ) ) {
			$lines = rea_promo_cart_lines( $cart );
		}
	}

	$product_sku = ( is_object( $product ) && method_exists( $product, 'get_sku' ) ) ? (string) $product->get_sku() : '';
	$has_existing = false;

	foreach ( $lines as $line ) {
		if ( (int) $line['product_id'] === $product_id ) {
			$has_existing = true;
			break;
		}

		$line_sku = isset( $line['sku'] ) ? (string) $line['sku'] : '';
		if ( '' !== $product_sku && '' !== $line_sku && $line_sku === $product_sku ) {
			$has_existing = true;
			break;
		}
	}

	if ( $quantity > 1 || $has_existing ) {
		throw new \Automattic\WooCommerce\StoreApi\Exceptions\RouteException(
			'rea_redeem_limit',
			rea_promo_redeem_limit_message(),
			400
		);
	}

	$rules = rea_promo_rules();
	if ( isset( $rules['redeem'][ $product_id ] ) ) {
		$eval = rea_promo_evaluate_redeem( $product_id, $rules['redeem'][ $product_id ], $lines );
		if ( empty( $eval['eligible'] ) ) {
			throw new \Automattic\WooCommerce\StoreApi\Exceptions\RouteException(
				'rea_redeem_not_eligible',
				rea_promo_redeem_not_eligible_message(),
				400
			);
		}
	}
}
add_action( 'woocommerce_store_api_validate_add_to_cart', 'rea_promo_validate_add_to_cart', 10, 2 );

function rea_promo_product_quantity_maximum( $value, $product, $cart_item ) {
	if ( rea_promo_is_redeem_product( $product ) ) {
		return 1;
	}

	return $value;
}
add_filter( 'woocommerce_store_api_product_quantity_maximum', 'rea_promo_product_quantity_maximum', 10, 3 );

function rea_promo_product_quantity_editable( $value, $product, $cart_item ) {
	if ( rea_promo_is_redeem_product( $product ) ) {
		return false;
	}

	return $value;
}
add_filter( 'woocommerce_store_api_product_quantity_editable', 'rea_promo_product_quantity_editable', 10, 3 );

function rea_promo_store_api_cart_errors( $errors, $cart ): void {
	if ( ! $errors instanceof WP_Error ) {
		return;
	}

	if ( ! is_object( $cart ) || ! method_exists( $cart, 'get_cart' ) ) {
		return;
	}

	$lines = rea_promo_cart_lines( $cart );
	$rules = rea_promo_rules();
	$seen_redeem_skus = array();
	$limit_added = false;
	$not_eligible_added = false;

	foreach ( $lines as $line ) {
		if ( empty( $line['redeem'] ) ) {
			continue;
		}

		$quantity = isset( $line['quantity'] ) ? (int) $line['quantity'] : 0;
		$sku = isset( $line['sku'] ) ? (string) $line['sku'] : '';
		$duplicate_sku = ( '' !== $sku && in_array( $sku, $seen_redeem_skus, true ) );

		if ( '' !== $sku ) {
			$seen_redeem_skus[] = $sku;
		}

		$limit = ( $quantity > 1 || $duplicate_sku );
		if ( $limit ) {
			if ( ! $limit_added ) {
				$errors->add( 'rea_redeem_limit', rea_promo_redeem_limit_message() );
				$limit_added = true;
			}
			continue;
		}

		$product_id = isset( $line['product_id'] ) ? (int) $line['product_id'] : 0;
		if ( $product_id <= 0 ) {
			continue;
		}

		if ( isset( $rules['redeem'][ $product_id ] ) ) {
			$eval = rea_promo_evaluate_redeem( $product_id, $rules['redeem'][ $product_id ], $lines );
			if ( empty( $eval['eligible'] ) && ! $not_eligible_added ) {
				$errors->add( 'rea_redeem_not_eligible', rea_promo_redeem_not_eligible_message() );
				$not_eligible_added = true;
			}
		}
	}
}
add_action( 'woocommerce_store_api_cart_errors', 'rea_promo_store_api_cart_errors', 10, 2 );
