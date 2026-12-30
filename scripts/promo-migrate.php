<?php

if ( ! defined( 'ABSPATH' ) ) {
	WP_CLI::error( 'Run through WP-CLI eval-file.' );
}

function promo_migrate_meta_forbidden( $key, $is_coupon ) {
	if ( in_array( $key, array( '_edit_lock', '_edit_last', '_wp_old_slug', 'keep_users', '_fc_gift_coupon_user_ids' ), true ) ) {
		return true;
	}
	if ( 0 === strpos( $key, '_used_by' ) || 0 === strpos( $key, '_coupon_held' ) ) {
		return true;
	}
	if ( $is_coupon && 'customer_email' === $key ) {
		return true;
	}
	return false;
}

function promo_migrate_post_fields( $post ) {
	$fields = array(
		'ID',
		'post_date',
		'post_date_gmt',
		'post_content',
		'post_title',
		'post_excerpt',
		'post_status',
		'comment_status',
		'ping_status',
		'post_name',
		'menu_order',
		'post_type',
		'post_parent',
		'post_mime_type',
	);
	$out = array();
	foreach ( $fields as $field ) {
		$out[ $field ] = isset( $post->$field ) ? $post->$field : null;
	}
	return $out;
}

function promo_migrate_get_meta_rows( $post_id, $is_coupon = false ) {
	global $wpdb;
	$rows = $wpdb->get_results(
		$wpdb->prepare(
			"SELECT meta_key, meta_value FROM {$wpdb->postmeta} WHERE post_id = %d ORDER BY meta_id ASC",
			$post_id
		),
		ARRAY_A
	);
	$out = array();
	$found_usage = false;
	foreach ( (array) $rows as $row ) {
		$key = $row['meta_key'];
		if ( promo_migrate_meta_forbidden( $key, $is_coupon ) ) {
			continue;
		}
		$value = $row['meta_value'];
		if ( $is_coupon && 'usage_count' === $key ) {
			$value = '0';
			$found_usage = true;
		}
		$out[] = array( $key, $value );
	}
	if ( $is_coupon && ! $found_usage ) {
		$out[] = array( 'usage_count', '0' );
	}
	return $out;
}

function promo_migrate_get_product_terms( $product_id ) {
	$out = array();
	foreach ( get_object_taxonomies( 'product' ) as $taxonomy ) {
		$slugs = wp_get_object_terms( $product_id, $taxonomy, array( 'fields' => 'slugs' ) );
		if ( is_wp_error( $slugs ) ) {
			$slugs = array();
		}
		$out[ $taxonomy ] = array_values( $slugs );
	}
	return $out;
}

function promo_migrate_get_lookup( $product_id ) {
	global $wpdb;
	$table = $wpdb->prefix . 'wc_product_meta_lookup';
	$row = $wpdb->get_row(
		$wpdb->prepare( "SELECT * FROM {$table} WHERE product_id = %d", $product_id ),
		ARRAY_A
	);
	return $row ? $row : null;
}

function promo_migrate_get_attachment_ids( $product_id ) {
	$ids = array();
	$thumb = get_post_thumbnail_id( $product_id );
	if ( $thumb ) {
		$ids[] = (int) $thumb;
	}
	$gallery = get_post_meta( $product_id, '_product_image_gallery', true );
	if ( is_string( $gallery ) && '' !== $gallery ) {
		foreach ( explode( ',', $gallery ) as $gid ) {
			$gid = (int) trim( $gid );
			if ( $gid ) {
				$ids[] = $gid;
			}
		}
	}
	return array_values( array_unique( $ids ) );
}

function promo_migrate_collect_files( $attachments, &$files ) {
	$upload = wp_upload_dir();
	$base = $upload['basedir'];
	foreach ( $attachments as $att ) {
		$attached = null;
		$metadata = null;
		foreach ( $att['meta'] as $row ) {
			if ( '_wp_attached_file' === $row[0] ) {
				$attached = $row[1];
			}
			if ( '_wp_attachment_metadata' === $row[0] ) {
				$metadata = maybe_unserialize( $row[1] );
			}
		}
		if ( ! is_string( $attached ) || '' === $attached ) {
			continue;
		}
		$dir = dirname( $attached );
		$candidates = array( $attached );
		if ( is_array( $metadata ) ) {
			if ( ! empty( $metadata['sizes'] ) && is_array( $metadata['sizes'] ) ) {
				foreach ( $metadata['sizes'] as $size ) {
					if ( is_array( $size ) && ! empty( $size['file'] ) ) {
						$candidates[] = ( '.' === $dir ? $size['file'] : $dir . '/' . $size['file'] );
					}
				}
			}
			if ( ! empty( $metadata['original_image'] ) && is_string( $metadata['original_image'] ) ) {
				$candidates[] = ( '.' === $dir ? $metadata['original_image'] : $dir . '/' . $metadata['original_image'] );
			}
		}
		foreach ( $candidates as $rel ) {
			$rel = ltrim( $rel, '/' );
			if ( '' !== $rel && file_exists( $base . '/' . $rel ) ) {
				$files[ $rel ] = true;
			}
		}
	}
}

function promo_migrate_table_exists( $table ) {
	global $wpdb;
	$found = $wpdb->get_var( $wpdb->prepare( 'SHOW TABLES LIKE %s', $wpdb->esc_like( $table ) ) );
	return $found === $table;
}

function promo_migrate_normalize_rule_rows( $rows ) {
	$out = array();
	foreach ( (array) $rows as $row ) {
		if ( ! is_array( $row ) ) {
			continue;
		}
		$norm = array();
		foreach ( $row as $k => $v ) {
			$norm[ (string) $k ] = null === $v ? null : (string) $v;
		}
		ksort( $norm );
		$out[] = $norm;
	}
	usort(
		$out,
		function ( $a, $b ) {
			return strcmp( wp_json_encode( $a ), wp_json_encode( $b ) );
		}
	);
	return $out;
}

function promo_migrate_parse_id_list( $value ) {
	$ids = array();
	foreach ( explode( ',', (string) $value ) as $part ) {
		$part = trim( $part );
		if ( '' === $part ) {
			continue;
		}
		$id = (int) $part;
		if ( $id > 0 ) {
			$ids[] = $id;
		}
	}
	return $ids;
}

function promo_migrate_import_meta( $post_id, $meta_rows ) {
	$grouped = array();
	foreach ( (array) $meta_rows as $row ) {
		if ( ! is_array( $row ) || count( $row ) < 2 ) {
			continue;
		}
		$key = $row[0];
		if ( ! isset( $grouped[ $key ] ) ) {
			$grouped[ $key ] = array();
		}
		$grouped[ $key ][] = $row[1];
	}
	foreach ( $grouped as $key => $values ) {
		delete_post_meta( $post_id, $key );
		foreach ( $values as $raw ) {
			$meta_id = add_post_meta( $post_id, $key, wp_slash( maybe_unserialize( $raw ) ) );
			if ( false === $meta_id ) {
				WP_CLI::error( 'Failed to add post meta: ' . $key );
			}
		}
	}
}

function promo_migrate_insert_post_from_export( $post_fields, $preserve_id, $is_attachment, $meta_rows ) {
	$postarr = $post_fields;
	unset( $postarr['ID'] );
	$postarr['post_author'] = 1;
	if ( $preserve_id ) {
		$postarr['import_id'] = (int) $post_fields['ID'];
	}
	if ( $is_attachment ) {
		$attached = '';
		foreach ( (array) $meta_rows as $row ) {
			if ( '_wp_attached_file' === $row[0] ) {
				$attached = maybe_unserialize( $row[1] );
				break;
			}
		}
		if ( is_string( $attached ) && '' !== $attached ) {
			$upload = wp_upload_dir();
			$postarr['guid'] = $upload['baseurl'] . '/' . ltrim( $attached, '/' );
		}
	}
	$inserted = wp_insert_post( wp_slash( $postarr ), true );
	if ( is_wp_error( $inserted ) ) {
		WP_CLI::error( 'wp_insert_post failed: ' . $inserted->get_error_message() );
	}
	if ( $preserve_id && (int) $inserted !== (int) $post_fields['ID'] ) {
		wp_delete_post( (int) $inserted, true );
		WP_CLI::error( 'wp_insert_post returned ID ' . $inserted . ' instead of ' . $post_fields['ID'] );
	}
	promo_migrate_import_meta( $inserted, $meta_rows );
	return $inserted;
}

function promo_migrate_import_product_after( $product_id, $item ) {
	global $wpdb;
	if ( ! empty( $item['terms'] ) && is_array( $item['terms'] ) ) {
		foreach ( $item['terms'] as $taxonomy => $slugs ) {
			$term_ids = array();
			foreach ( (array) $slugs as $slug ) {
				$term = get_term_by( 'slug', $slug, $taxonomy );
				if ( $term ) {
					$term_ids[] = (int) $term->term_id;
				}
			}
			wp_set_object_terms( $product_id, $term_ids, $taxonomy, false );
		}
	}
	if ( ! empty( $item['lookup'] ) && is_array( $item['lookup'] ) ) {
		$replaced = $wpdb->replace( $wpdb->prefix . 'wc_product_meta_lookup', $item['lookup'] );
		if ( false === $replaced ) {
			WP_CLI::error( 'Failed to replace product meta lookup row: ' . $wpdb->last_error );
		}
	}
	if ( function_exists( 'wc_delete_product_transients' ) ) {
		wc_delete_product_transients( $product_id );
	}
}

function promo_migrate_export( $args ) {
	global $wpdb;
	if ( count( $args ) < 3 ) {
		WP_CLI::error( 'Usage: promo-migrate.php export <product ids> <coupon codes>' );
	}
	$product_ids = array_values( array_filter( array_map( 'trim', explode( ',', $args[1] ) ), 'strlen' ) );
	$coupon_codes = array_values( array_filter( array_map( 'trim', explode( ',', $args[2] ) ), 'strlen' ) );

	$rules_table = $wpdb->prefix . 'wdp_rules';
	$rules = $wpdb->get_results( "SELECT * FROM {$rules_table}", ARRAY_A );
	if ( ! is_array( $rules ) ) {
		$rules = array();
	}

	$settings = $wpdb->get_var(
		$wpdb->prepare(
			"SELECT option_value FROM {$wpdb->options} WHERE option_name = %s",
			'wdp_settings'
		)
	);

	$products = array();
	$attachment_ids = array();
	foreach ( $product_ids as $pid ) {
		$pid = (int) $pid;
		$post = get_post( $pid );
		if ( ! $post || 'product' !== $post->post_type ) {
			WP_CLI::error( "Product ID {$pid} is not a product" );
		}
		$products[] = array(
			'post' => promo_migrate_post_fields( $post ),
			'meta' => promo_migrate_get_meta_rows( $pid, false ),
			'terms' => promo_migrate_get_product_terms( $pid ),
			'lookup' => promo_migrate_get_lookup( $pid ),
		);
		foreach ( promo_migrate_get_attachment_ids( $pid ) as $aid ) {
			$attachment_ids[ $aid ] = true;
		}
	}

	$attachments = array();
	foreach ( array_keys( $attachment_ids ) as $aid ) {
		$post = get_post( $aid );
		if ( ! $post || 'attachment' !== $post->post_type ) {
			WP_CLI::error( "Attachment ID {$aid} is not an attachment" );
		}
		$attachments[] = array(
			'post' => promo_migrate_post_fields( $post ),
			'meta' => promo_migrate_get_meta_rows( $aid, false ),
		);
	}

	$coupons = array();
	foreach ( $coupon_codes as $code ) {
		$coupon_id = $wpdb->get_var(
			$wpdb->prepare(
				"SELECT ID FROM {$wpdb->posts} WHERE post_type = %s AND LOWER(post_title) = LOWER(%s) LIMIT 1",
				'shop_coupon',
				$code
			)
		);
		if ( ! $coupon_id ) {
			WP_CLI::error( "Coupon code not found: {$code}" );
		}
		$post = get_post( $coupon_id );
		$coupons[] = array(
			'post' => promo_migrate_post_fields( $post ),
			'meta' => promo_migrate_get_meta_rows( $coupon_id, true ),
		);
	}

	$files = array();
	promo_migrate_collect_files( $attachments, $files );
	$file_list = array_keys( $files );
	sort( $file_list );

	$tag_names = array();
	foreach ( $products as $item ) {
		if ( empty( $item['terms']['product_tag'] ) || ! is_array( $item['terms']['product_tag'] ) ) {
			continue;
		}
		foreach ( $item['terms']['product_tag'] as $slug ) {
			if ( '' === $slug || isset( $tag_names[ $slug ] ) ) {
				continue;
			}
			$term = get_term_by( 'slug', $slug, 'product_tag' );
			$tag_names[ $slug ] = $term ? $term->name : $slug;
		}
	}

	$data = array(
		'rules' => $rules,
		'settings' => $settings,
		'products' => $products,
		'tag_names' => (object) $tag_names,
		'attachments' => $attachments,
		'coupons' => $coupons,
		'files' => $file_list,
	);
	WP_CLI::line( 'PROMO_JSON:' . wp_json_encode( $data ) );
}

function promo_migrate_import( $args ) {
	global $wpdb;
	if ( count( $args ) < 2 ) {
		WP_CLI::error( 'Usage: promo-migrate.php import <data.json> [apply]' );
	}
	$apply = isset( $args[2] ) && 'apply' === $args[2];
	$file = $args[1];
	if ( ! is_readable( $file ) ) {
		WP_CLI::error( "Cannot read {$file}" );
	}
	$raw = file_get_contents( $file );
	$data = json_decode( $raw, true );
	if ( ! is_array( $data ) ) {
		WP_CLI::error( 'Invalid JSON data' );
	}

	$rules = isset( $data['rules'] ) && is_array( $data['rules'] ) ? $data['rules'] : array();
	$products = isset( $data['products'] ) && is_array( $data['products'] ) ? $data['products'] : array();
	$attachments = isset( $data['attachments'] ) && is_array( $data['attachments'] ) ? $data['attachments'] : array();
	$coupons = isset( $data['coupons'] ) && is_array( $data['coupons'] ) ? $data['coupons'] : array();
	$tag_names = isset( $data['tag_names'] ) && is_array( $data['tag_names'] ) ? $data['tag_names'] : array();

	$problems = array();
	$warnings = array();
	$missing_tag_slugs = array();
	$summary = array(
		'rules_added' => 0,
		'rules_skipped' => 0,
		'products_added' => 0,
		'products_skipped' => 0,
		'attachments_added' => 0,
		'attachments_skipped' => 0,
		'coupons_added' => 0,
		'coupons_skipped' => 0,
	);

	if ( get_option( 'woo_fb_enable_sync' ) ) {
		$problems[] = 'woo_fb_enable_sync is enabled';
	}

	if ( $apply ) {
		$transaction_tables = array(
			$wpdb->posts,
			$wpdb->postmeta,
			$wpdb->term_relationships,
			$wpdb->options,
			$wpdb->prefix . 'wc_product_meta_lookup',
			$wpdb->prefix . 'wdp_rules',
		);
		foreach ( $transaction_tables as $table ) {
			$engine = $wpdb->get_var(
				$wpdb->prepare(
					'SELECT ENGINE FROM information_schema.tables WHERE table_schema = DATABASE() AND table_name = %s',
					$table
				)
			);
			if ( null !== $engine && 'InnoDB' !== $engine ) {
				$problems[] = "Table {$table} ENGINE is not InnoDB";
			}
		}
	}

	$rules_table = $wpdb->prefix . 'wdp_rules';
	$rules_exists = promo_migrate_table_exists( $rules_table );
	$rules_action = 'none';
	if ( $rules_exists ) {
		$target_rules = $wpdb->get_results( "SELECT * FROM `{$rules_table}`", ARRAY_A );
		if ( ! is_array( $target_rules ) ) {
			$target_rules = array();
		}
		if ( count( $target_rules ) > 0 ) {
			if ( promo_migrate_normalize_rule_rows( $target_rules ) === promo_migrate_normalize_rule_rows( $rules ) ) {
				$rules_action = 'skip';
				$summary['rules_skipped'] = count( $rules );
			} else {
				$problems[] = 'wdp_rules table has rows that differ from the exported rows';
			}
		} else {
			$rules_action = 'insert';
			$summary['rules_added'] = count( $rules );
		}
	} else {
		if ( $apply ) {
			$problems[] = 'wdp_rules table does not exist';
		} else {
			$rules_action = 'missing';
		}
	}

	$exported_product_ids = array();
	$new_products = array();
	foreach ( $products as $item ) {
		$pid = (int) $item['post']['ID'];
		$exported_product_ids[ $pid ] = true;
		$existing = get_post( $pid );
		if ( $existing ) {
			if ( $existing->post_type === $item['post']['post_type'] && $existing->post_title === $item['post']['post_title'] ) {
				$summary['products_skipped']++;
			} else {
				$problems[] = "Product ID {$pid} clashes with an existing post";
			}
		} else {
			$summary['products_added']++;
			$new_products[] = $item;
		}
	}

	$new_attachments = array();
	foreach ( $attachments as $item ) {
		$aid = (int) $item['post']['ID'];
		$existing = get_post( $aid );
		if ( $existing ) {
			if ( $existing->post_type === $item['post']['post_type'] && $existing->post_title === $item['post']['post_title'] ) {
				$summary['attachments_skipped']++;
			} else {
				$problems[] = "Attachment ID {$aid} clashes with an existing post";
			}
		} else {
			$summary['attachments_added']++;
			$new_attachments[] = $item;
		}
	}

	foreach ( $products as $item ) {
		if ( empty( $item['terms'] ) || ! is_array( $item['terms'] ) ) {
			continue;
		}
		foreach ( $item['terms'] as $taxonomy => $slugs ) {
			foreach ( (array) $slugs as $slug ) {
				if ( '' === $slug ) {
					continue;
				}
				if ( ! get_term_by( 'slug', $slug, $taxonomy ) ) {
					if ( 'product_tag' === $taxonomy ) {
						if ( ! isset( $missing_tag_slugs[ $slug ] ) ) {
							$missing_tag_slugs[ $slug ] = true;
							$warnings[] = "product tag {$slug} will be created";
						}
					} else {
						$problems[] = "Missing term {$taxonomy}:{$slug}";
					}
				}
			}
		}
	}

	$new_coupons = array();
	foreach ( $coupons as $item ) {
		$code = $item['post']['post_title'];
		$existing_coupon = function_exists( 'wc_get_coupon_id_by_code' ) ? wc_get_coupon_id_by_code( $code ) : 0;
		if ( $existing_coupon ) {
			$summary['coupons_skipped']++;
		} else {
			$summary['coupons_added']++;
			$new_coupons[] = $item;
		}
	}

	$term_meta_keys = array(
		'product_categories',
		'exclude_product_categories',
		'product_brands',
		'exclude_product_brands',
	);
	foreach ( $coupons as $item ) {
		foreach ( (array) $item['meta'] as $row ) {
			if ( ! is_array( $row ) || count( $row ) < 2 ) {
				continue;
			}
			$key = $row[0];
			$value = $row[1];
			if ( 'product_ids' === $key || 'exclude_product_ids' === $key ) {
				foreach ( promo_migrate_parse_id_list( $value ) as $id ) {
					if ( ! isset( $exported_product_ids[ $id ] ) && 'product' !== get_post_type( $id ) ) {
						$problems[] = "Coupon {$item['post']['post_title']} references missing product {$id}";
					}
				}
			} elseif ( in_array( $key, $term_meta_keys, true ) ) {
				$ids = maybe_unserialize( $value );
				if ( ! is_array( $ids ) ) {
					$ids = array();
				}
				foreach ( $ids as $id ) {
					$id = (int) $id;
					if ( $id > 0 && ! term_exists( $id ) ) {
						$problems[] = "Coupon {$item['post']['post_title']} references missing term {$id}";
					}
				}
			}
		}
	}

	foreach ( $new_products as $item ) {
		$sku = '';
		foreach ( (array) $item['meta'] as $row ) {
			if ( '_sku' === $row[0] && '' !== (string) $row[1] ) {
				$sku = maybe_unserialize( $row[1] );
				break;
			}
		}
		if ( is_string( $sku ) && '' !== $sku && function_exists( 'wc_get_product_id_by_sku' ) ) {
			$owner = wc_get_product_id_by_sku( $sku );
			if ( $owner ) {
				$warnings[] = "SKU {$sku} already belongs to product {$owner}";
			}
		}
	}

	foreach ( $warnings as $warning ) {
		WP_CLI::line( 'WARNING: ' . $warning );
	}
	if ( ! empty( $problems ) ) {
		foreach ( $problems as $problem ) {
			WP_CLI::line( 'PROBLEM: ' . $problem );
		}
		WP_CLI::error( 'Import aborted: ' . count( $problems ) . ' problem(s)' );
	}

	if ( ! $apply ) {
		WP_CLI::line( 'DRY RUN: no changes written' );
		if ( 'insert' === $rules_action ) {
			WP_CLI::line( 'DRY RUN: rules would be inserted (' . count( $rules ) . ')' );
		} elseif ( 'skip' === $rules_action ) {
			WP_CLI::line( 'DRY RUN: rules would be skipped (identical)' );
		} else {
			WP_CLI::line( 'DRY RUN: rules table not there yet; it is created when the plugin is activated, then rules would be inserted (' . count( $rules ) . ')' );
		}
		WP_CLI::line( 'DRY RUN: settings would be updated' );
		WP_CLI::line( 'DRY RUN: products would add ' . $summary['products_added'] . ', skip ' . $summary['products_skipped'] );
		WP_CLI::line( 'DRY RUN: attachments would add ' . $summary['attachments_added'] . ', skip ' . $summary['attachments_skipped'] );
		WP_CLI::line( 'DRY RUN: coupons would add ' . $summary['coupons_added'] . ', skip ' . $summary['coupons_skipped'] );
	} else {
		// The active theme hooks save_post and re-adds itself with too few args, breaking multi-product inserts.
		remove_action( 'save_post', array( 'theme1577shop\\WooCommerce\\Customizations', 'rename_product_slug' ), 11 );
		remove_action( 'save_post', array( 'theme1577shop\\WooCommerce\\Customizations', 'rename_product_slug' ), 10 );
		kses_remove_filters();
		$wpdb->query( 'START TRANSACTION' );
		$committed = false;
		register_shutdown_function(
			function () use ( &$committed ) {
				global $wpdb;
				if ( ! $committed ) {
					$wpdb->query( 'ROLLBACK' );
					wp_cache_flush();
				}
			}
		);
		foreach ( array_keys( $missing_tag_slugs ) as $slug ) {
			$name = isset( $tag_names[ $slug ] ) && '' !== (string) $tag_names[ $slug ] ? $tag_names[ $slug ] : $slug;
			$created = wp_insert_term( $name, 'product_tag', array( 'slug' => $slug ) );
			if ( is_wp_error( $created ) ) {
				WP_CLI::error( 'Failed to create product tag ' . $slug . ': ' . $created->get_error_message() );
			}
		}
		if ( 'insert' === $rules_action && count( $rules ) > 0 ) {
			foreach ( $rules as $row ) {
				$ok = $wpdb->insert( $rules_table, $row );
				if ( false === $ok ) {
					WP_CLI::error( 'Failed to insert rule row: ' . $wpdb->last_error );
				}
			}
		}

		$settings_value = isset( $data['settings'] ) ? maybe_unserialize( $data['settings'] ) : null;
		update_option( 'wdp_settings', $settings_value );

		foreach ( $new_attachments as $item ) {
			promo_migrate_insert_post_from_export( $item['post'], true, true, $item['meta'] );
		}
		foreach ( $new_products as $item ) {
			$product_id = promo_migrate_insert_post_from_export( $item['post'], true, false, $item['meta'] );
			promo_migrate_import_product_after( $product_id, $item );
		}
		foreach ( $new_coupons as $item ) {
			$coupon_id = promo_migrate_insert_post_from_export( $item['post'], false, false, $item['meta'] );
		}

		$wpdb->query( 'COMMIT' );
		$committed = true;

		delete_transient( 'wdp_settings' );
		delete_transient( 'wdp_rules' );
		wp_cache_flush();
	}

	WP_CLI::line(
		sprintf(
			'PROMO_MIGRATE_SUMMARY rules_added=%d rules_skipped=%d products_added=%d products_skipped=%d attachments_added=%d attachments_skipped=%d coupons_added=%d coupons_skipped=%d',
			$summary['rules_added'],
			$summary['rules_skipped'],
			$summary['products_added'],
			$summary['products_skipped'],
			$summary['attachments_added'],
			$summary['attachments_skipped'],
			$summary['coupons_added'],
			$summary['coupons_skipped']
		)
	);
}

if ( ! isset( $args[0] ) ) {
	WP_CLI::error( 'Usage: promo-migrate.php export|import ...' );
}
if ( 'export' === $args[0] ) {
	promo_migrate_export( $args );
} elseif ( 'import' === $args[0] ) {
	promo_migrate_import( $args );
} else {
	WP_CLI::error( 'Invalid mode: ' . $args[0] );
}
