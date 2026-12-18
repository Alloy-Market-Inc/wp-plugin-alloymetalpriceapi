<?php
/**
 * Exercise the shortcode render path with a cached silver price and minimal WordPress stubs.
 */

define('ABSPATH', __DIR__ . '/');

function __($text, $domain) {
	return $text;
}
function esc_attr($value) {
	return htmlspecialchars($value, ENT_QUOTES, 'UTF-8');
}
function esc_html($value) {
	return esc_attr($value);
}
function esc_attr_e($value, $domain) {
	echo esc_attr($value);
}
function esc_html_e($value, $domain) {
	echo esc_html($value);
}
function esc_html__($value, $domain) {
	return esc_html($value);
}
function esc_url($value) {
	return $value;
}
function sanitize_text_field($value) {
	return trim(strip_tags($value));
}
function sanitize_key($value) {
	return strtolower($value);
}
function absint($value) {
	return abs((int) $value);
}
function rest_sanitize_boolean($value) {
	return 'false' !== $value && (bool) $value;
}
function wp_parse_args($args, $defaults) {
	return array_merge($defaults, $args);
}
function apply_filters($hook, $value) {
	return $GLOBALS['test_filters'][$hook] ?? $value;
}
function shortcode_atts($defaults, $attrs, $tag) {
	return array_merge($defaults, array_intersect_key($attrs, $defaults));
}
function wp_unique_id($prefix) {
	static $id = 0;
	return $prefix . ++$id;
}
function wp_json_encode($value) {
	return json_encode($value);
}
function number_format_i18n($value, $decimals) {
	return number_format($value, $decimals);
}
function selected($value, $selected) {
	if ((string) $value === (string) $selected) {
		echo 'selected="selected"';
	}
}
function is_page($slug) {
	return $GLOBALS['page_slug'] === $slug;
}

class Alloy_Metal_Price_API_Client {
	public function get_cached_metal_price($metal) {
		return 2.0;
	}
}

class Alloy_Metal_Price_API_Assets {
	public function enqueue_frontend_assets() {}
	public function enqueue_frontend_scripts() {}
}

require __DIR__ . '/../includes/shortcodes/class-alloy-metal-price-api-calculator-renderer.php';
require __DIR__ . '/../includes/shortcodes/class-alloy-metal-price-api-metal-calculator-shortcode.php';

function expect($condition, $message) {
	if (! $condition) {
		throw new RuntimeException($message);
	}
}

$shortcode = new Alloy_Metal_Price_API_Alloy_Calculator_Shortcode(
	new Alloy_Metal_Price_API_Client(),
	new Alloy_Metal_Price_API_Assets()
);

$GLOBALS['page_slug'] = 'silver-price-today';
$silver = $shortcode->render(array('metal' => 'silver', 'purity' => '0.925'));
expect(str_contains($silver, 'data-silver-presets="true"'), 'Expected presets on the silver page.');
expect(str_contains($silver, 'data-default-purity="0.999"'), 'Expected .999 as the hydration default.');
expect(str_contains($silver, 'data-base-price="2"'), 'Expected a per-gram calculation base.');
expect(str_contains($silver, 'Current Price of Silver Per Troy Ounce ($):'), 'Expected a troy-ounce spot label.');
expect(str_contains($silver, 'js-alloy-calculator-display-price">62.21</span>'), 'Expected cached spot to render per troy ounce.');
expect(preg_match('/id="[^"]+-weight-unit"[^>]*>\s*<option value="grams">Grams<\/option>/', $silver), 'Expected grams as the first weight unit.');
expect(preg_match('/id="[^"]+-purity"[^>]*>(.*?)<\/select>/s', $silver, $select), 'Expected a purity selector.');
preg_match_all('/<option value="([^"]+)"([^>]*)>\s*([^<]+?)\s*<\/option>/', $select[1], $options, PREG_SET_ORDER);
expect(array_column($options, 1) === array('0.999', '0.925', '0.900', '0.800'), 'Expected four ordered purity values.');
expect(array_column($options, 3) === array('.999 Fine Silver', '.925 Sterling Silver', '.900 Coin Silver', '.800 Silver'), 'Unexpected purity labels.');
expect(trim($options[0][2]) === 'selected="selected"', 'Expected Fine Silver preselected.');

$gold = $shortcode->render(array('metal' => 'gold'));
expect(! str_contains($gold, 'data-silver-presets'), 'Gold on the silver page must retain its default renderer.');
expect(str_contains($gold, 'Current Price of Gold Per Gram ($):'), 'Expected gold to retain its per-gram label.');
expect(str_contains($gold, 'referral_trigger=checked&amp;referral_code=GOLDCALC'), 'Expected the existing kit link without a theme integration.');

$GLOBALS['test_filters']['alloy_metal_price_api_calculator_kit_url'] = 'https://example.com/request-a-kit/?alloy_calculator_kit=fixture';
$renderer = new Alloy_Metal_Price_API_Calculator_Renderer();
expect(str_contains($renderer->render(array('metal' => 'GOLD')), 'alloy_calculator_kit=fixture'), 'Expected the theme-supplied default kit URL for normalized Gold.');
$filtered_silver = $renderer->render(array('metal' => 'silver'));
expect(str_contains($filtered_silver, 'referral_trigger=checked&amp;referral_code=GOLDCALC'), 'Expected Silver to keep the existing default kit link.');
expect(! str_contains($filtered_silver, 'alloy_calculator_kit=fixture'), 'Expected Silver to omit the Gold calculator handoff.');
$custom = $renderer->render(array('metal' => 'gold', 'cta_url' => 'https://example.com/custom-kit/'));
expect(str_contains($custom, 'href="https://example.com/custom-kit/"'), 'Expected a custom CTA to retain its URL.');

$GLOBALS['page_slug'] = 'another-page';
$other_silver = $shortcode->render(array('metal' => 'silver', 'purity' => '0.925'));
expect(! str_contains($other_silver, 'data-silver-presets'), 'Silver outside the target page must retain its default renderer.');
expect(str_contains($other_silver, 'value="0.9250"'), 'Expected the legacy silver input value.');
expect(str_contains($other_silver, 'Current Price of Silver Per Gram ($):'), 'Expected other silver calculators to keep their per-gram spot label.');

echo "Silver calculator shortcode fixture passed.\n";
