<?php
/**
 * WordPress configuration for the dev Docker stack.
 * Values come from $STACK_ROOT/.env via compose. Never put secrets in this file.
 */

if (!function_exists('rea_env')) {
    function rea_env($name, $default = null) {
        $file = getenv($name . '_FILE');
        if ($file !== false && $file !== '') {
            $contents = @file_get_contents($file);
            if ($contents !== false) {
                return rtrim($contents, "\r\n");
            }
        }
        $value = getenv($name);
        if ($value !== false) {
            return $value;
        }
        return $default;
    }
}

define('DB_NAME', rea_env('WORDPRESS_DB_NAME', 'wordpress'));
define('DB_USER', rea_env('WORDPRESS_DB_USER', 'wordpress'));
define('DB_PASSWORD', rea_env('WORDPRESS_DB_PASSWORD', ''));
define('DB_HOST', rea_env('WORDPRESS_DB_HOST', 'db'));
define('DB_CHARSET', 'utf8mb4');
define('DB_COLLATE', '');

$rea_wp_keys = array(
    'AUTH_KEY' => 'WORDPRESS_AUTH_KEY',
    'SECURE_AUTH_KEY' => 'WORDPRESS_SECURE_AUTH_KEY',
    'LOGGED_IN_KEY' => 'WORDPRESS_LOGGED_IN_KEY',
    'NONCE_KEY' => 'WORDPRESS_NONCE_KEY',
    'AUTH_SALT' => 'WORDPRESS_AUTH_SALT',
    'SECURE_AUTH_SALT' => 'WORDPRESS_SECURE_AUTH_SALT',
    'LOGGED_IN_SALT' => 'WORDPRESS_LOGGED_IN_SALT',
    'NONCE_SALT' => 'WORDPRESS_NONCE_SALT',
);
foreach ($rea_wp_keys as $rea_constant => $rea_env_name) {
    $rea_value = rea_env($rea_env_name);
    if ($rea_value === null || $rea_value === '') {
        die('missing WordPress keys');
    }
    define($rea_constant, $rea_value);
}

$table_prefix = 'wp_';

$rea_wp_home = rtrim((string) rea_env('WP_HOME', ''), '/');
define('WP_HOME', $rea_wp_home);
define('WP_SITEURL', $rea_wp_home);

define('REA_BACKEND_URL', rea_env('REA_BACKEND_URL', 'http://host.docker.internal:8090'));
define('REA_FRONTEND_URL', rea_env('REA_FRONTEND_URL', ''));
define('REA_AUTH_SECRET', rea_env('REA_AUTH_SECRET', ''));

define('WP_ENVIRONMENT_TYPE', 'development');
define('WP_DEBUG', true);
define('WP_DEBUG_LOG', true);
define('WP_DEBUG_DISPLAY', false);
define('DISALLOW_FILE_EDIT', true);
// The wp-cli container runs due events, so web requests must not spawn WP-Cron.
define('DISABLE_WP_CRON', true);

define('WP_REDIS_HOST', 'redis');
define('WP_REDIS_PORT', 6379);
define('WP_REDIS_PASSWORD', rea_env('WP_REDIS_PASSWORD', ''));
define('WP_REDIS_DATABASE', 1);
define('WP_REDIS_CLIENT', 'predis');
define('WP_REDIS_PREFIX', 'rea-dev');

// If we're behind a proxy server and using HTTPS, we need to alert WordPress of that fact.
if (isset($_SERVER['HTTP_X_FORWARDED_PROTO']) && strpos($_SERVER['HTTP_X_FORWARDED_PROTO'], 'https') !== false) {
    $_SERVER['HTTPS'] = 'on';
}

if (!defined('ABSPATH')) {
    define('ABSPATH', __DIR__ . '/');
}
require_once ABSPATH . 'wp-settings.php';
