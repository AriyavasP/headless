#!/usr/bin/env python3
"""Acceptance checks for shop promotion rules against a local dev WooCommerce."""

import json
import os
import sys
import urllib.error
import urllib.parse
import urllib.request

DEFAULT_URL = "http://localhost:8081"
TIMEOUT = 120
USER_AGENT = "promo-check"

SERUM = 202074
BAG = 202079
X15 = 205141
STARBUCKS = 205145
GIFT_IDS = {SERUM, BAG, X15, STARBUCKS}


def get_base_url():
    raw = os.environ.get("WP_URL", DEFAULT_URL).strip()
    if not raw:
        raw = DEFAULT_URL
    raw = raw.rstrip("/")
    parsed = urllib.parse.urlparse(raw)
    host = (parsed.hostname or "").lower()
    allow_host = os.environ.get("PROMO_ALLOW_HOST", "").lower()
    allowed = host in ("localhost", "127.0.0.1") or (bool(allow_host) and host == allow_host)
    if not allowed:
        print(
            "SAFETY: WP_URL host must be localhost, 127.0.0.1, or PROMO_ALLOW_HOST",
            file=sys.stderr,
        )
        sys.exit(2)
    return raw


BASE_URL = get_base_url()
STORE_BASE = BASE_URL + "/wp-json/wc/store/v1"


def parse_json(raw):
    if not raw:
        return {}
    try:
        return json.loads(raw.decode("utf-8"))
    except Exception:
        return {}


def http_request(method, url, payload=None, token=None):
    headers = {
        "User-Agent": USER_AGENT,
        "Accept": "application/json",
    }
    data = None
    if payload is not None:
        data = json.dumps(payload).encode("utf-8")
        headers["Content-Type"] = "application/json"
    if token:
        headers["Cart-Token"] = token
    req = urllib.request.Request(url, data=data, headers=headers, method=method)
    try:
        with urllib.request.urlopen(req, timeout=TIMEOUT) as resp:
            return resp.status, parse_json(resp.read()), resp.headers
    except urllib.error.HTTPError as exc:
        return exc.code, parse_json(exc.read()), exc.headers


class Cart:
    def __init__(self):
        self.token = None
        status, body, headers = http_request("GET", STORE_BASE + "/cart")
        self._capture_token(headers)

    def _capture_token(self, headers):
        if headers is None:
            return
        token = headers.get("Cart-Token")
        if token:
            self.token = token

    def _call(self, method, path, payload=None):
        status, body, headers = http_request(
            method, STORE_BASE + path, payload, self.token
        )
        self._capture_token(headers)
        return status, body

    def add(self, product_id, qty=1):
        return self._call(
            "POST", "/cart/add-item", {"id": product_id, "quantity": qty}
        )

    def get(self):
        return self._call("GET", "/cart")

    def update(self, key, qty):
        return self._call(
            "POST", "/cart/update-item", {"key": key, "quantity": qty}
        )

    def remove(self, key):
        return self._call("POST", "/cart/remove-item", {"key": key})

    def coupon(self, code):
        return self._call("POST", "/cart/apply-coupon", {"code": code})


RESULTS = []


def check(name, ok, got=None):
    ok = bool(ok)
    if ok:
        print("PASS " + name)
    else:
        print("FAIL " + name + ": got " + repr(got))
    RESULTS.append(ok)


def is_ok(status):
    return 200 <= status < 400


def as_int(value):
    if isinstance(value, bool):
        return None
    try:
        return int(value)
    except (TypeError, ValueError):
        return None


def error_code(body):
    if isinstance(body, dict):
        code = body.get("code")
        if code is not None:
            return code
        data = body.get("data")
        if isinstance(data, dict) and data.get("code") is not None:
            return data.get("code")
    return None


def cart_items(data):
    if isinstance(data, dict) and isinstance(data.get("items"), list):
        return data["items"]
    return []


def find_item(data, product_id):
    for item in cart_items(data):
        if isinstance(item, dict) and as_int(item.get("id")) == product_id:
            return item
    return None


def line_price_baht(data, product_id):
    item = find_item(data, product_id)
    if not isinstance(item, dict):
        return None
    prices = item.get("prices")
    if not isinstance(prices, dict):
        return None
    value = as_int(prices.get("price"))
    if value is None:
        return None
    return value // 100


def cart_gift_ids(data):
    ids = []
    for item in cart_items(data):
        if not isinstance(item, dict):
            continue
        product_id = as_int(item.get("id"))
        if product_id in GIFT_IDS:
            ids.append(product_id)
    return sorted(ids)


def assert_gift_sequence(cart, expected, prefix):
    expected = sorted(expected)
    status1, data1 = cart.get()
    gifts1 = cart_gift_ids(data1)
    check(prefix + "_first_get", is_ok(status1) and gifts1 == expected, gifts1)
    status2, data2 = cart.get()
    gifts2 = cart_gift_ids(data2)
    check(prefix + "_second_get_same", is_ok(status2) and gifts2 == gifts1, gifts2)


def rea_ext(data):
    if not isinstance(data, dict):
        return {}
    extensions = data.get("extensions")
    if not isinstance(extensions, dict):
        return {}
    rea = extensions.get("rea")
    if not isinstance(rea, dict):
        return {}
    return rea


def entry_id(entry):
    if not isinstance(entry, dict):
        return None
    for key in ("id", "productId", "product_id"):
        if key in entry:
            value = entry.get(key)
            parsed = as_int(value)
            if parsed is not None:
                return parsed
            return value
    return None


def find_rea_entry(entries, target_id):
    if isinstance(entries, list):
        for entry in entries:
            if entry_id(entry) == target_id:
                return entry
    elif isinstance(entries, dict):
        if str(target_id) in entries:
            entry = entries[str(target_id)]
            if isinstance(entry, dict):
                return entry
        if target_id in entries:
            entry = entries[target_id]
            if isinstance(entry, dict):
                return entry
        for entry in entries.values():
            if entry_id(entry) == target_id:
                return entry
    return None


def cart_error_codes(data):
    if not isinstance(data, dict):
        return []
    errors = data.get("errors")
    if not isinstance(errors, list):
        return []
    codes = []
    for err in errors:
        if isinstance(err, dict):
            code = err.get("code")
            if code is not None:
                codes.append(str(code))
        elif isinstance(err, str):
            codes.append(err)
    return codes


def norm_id_list(value):
    if not isinstance(value, list):
        return value
    normalized = []
    for item in value:
        parsed = as_int(item)
        if parsed is not None:
            normalized.append(parsed)
        else:
            normalized.append(item)
    return normalized


def cart_totals(data):
    if isinstance(data, dict) and isinstance(data.get("totals"), dict):
        return data["totals"]
    return {}


def case_1_gifts():
    cart = Cart()
    status, _ = cart.add(233, 3)
    check("gifts_233x3_add_ok", is_ok(status), status)
    assert_gift_sequence(cart, [], "gifts_233x3")

    cart = Cart()
    status, _ = cart.add(233, 4)
    check("gifts_233x4_add_ok", is_ok(status), status)
    assert_gift_sequence(cart, [SERUM, BAG], "gifts_233x4")

    cart = Cart()
    status, _ = cart.add(233, 8)
    check("gifts_233x8_add_ok", is_ok(status), status)
    assert_gift_sequence(cart, [SERUM, BAG, STARBUCKS], "gifts_233x8")


def case_2_redeem_price():
    cart = Cart()
    cart.add(223, 1)
    status, _ = cart.add(269, 1)
    check("redeem_price_add_269_ok", is_ok(status), status)
    _, data = cart.get()
    price269 = line_price_baht(data, 269)
    check("redeem_price_269_390", price269 == 390, price269)

    status, _ = cart.add(331, 1)
    check("redeem_price_add_331_ok", is_ok(status), status)
    _, data = cart.get()
    price331 = line_price_baht(data, 331)
    price269 = line_price_baht(data, 269)
    check("redeem_price_331_890", price331 == 890, price331)
    check("redeem_price_269_still_390", price269 == 390, price269)


def case_3_one_per_sku():
    cart = Cart()
    cart.add(223, 1)
    cart.add(269, 1)
    status, body = cart.add(269, 1)
    check(
        "one_per_sku_same_id_rejected",
        status >= 400 and error_code(body) == "rea_redeem_limit",
        (status, error_code(body)),
    )
    status, body = cart.add(202433, 1)
    check(
        "one_per_sku_same_sku_rejected",
        status >= 400 and error_code(body) == "rea_redeem_limit",
        (status, error_code(body)),
    )

    cart = Cart()
    cart.add(223, 1)
    status, body = cart.add(269, 2)
    check(
        "one_per_sku_qty2_rejected",
        status >= 400 and error_code(body) == "rea_redeem_limit",
        (status, error_code(body)),
    )

    cart = Cart()
    cart.add(223, 1)
    cart.add(269, 1)
    _, data = cart.get()
    item = find_item(data, 269)
    limits = item.get("quantity_limits") if isinstance(item, dict) else None
    editable = limits.get("editable") if isinstance(limits, dict) else None
    check("one_per_sku_editable_false", item is not None and editable is False, editable)
    key = item.get("key") if isinstance(item, dict) else None
    if key is not None:
        status, _ = cart.update(key, 2)
        check("one_per_sku_update_rejected", status >= 400, status)
    else:
        check("one_per_sku_update_rejected", False, "missing key")


def case_4_normal_threshold():
    cart = Cart()
    status, body = cart.add(269, 1)
    check(
        "threshold_empty_269_rejected",
        status >= 400 and error_code(body) == "rea_redeem_not_eligible",
        (status, error_code(body)),
    )

    cart = Cart()
    cart.add(233, 4)
    status, body = cart.add(269, 1)
    check(
        "threshold_1760_269_rejected",
        status >= 400 and error_code(body) == "rea_redeem_not_eligible",
        (status, error_code(body)),
    )

    cart = Cart()
    cart.add(233, 5)
    status, body = cart.add(269, 1)
    check("threshold_2200_269_ok", is_ok(status), status)
    _, data = cart.get()
    price269 = line_price_baht(data, 269)
    check("threshold_2200_269_price_390", price269 == 390, price269)

    cart = Cart()
    status, body = cart.add(271, 1)
    check(
        "threshold_empty_271_rejected",
        status >= 400 and error_code(body) == "rea_redeem_not_eligible",
        (status, error_code(body)),
    )


def case_5_trylagina():
    cart = Cart()
    cart.add(233, 7)
    status, body = cart.add(366, 1)
    check("trylagina_233x7_366_ok", is_ok(status), status)
    _, data = cart.get()
    price366 = line_price_baht(data, 366)
    check("trylagina_233x7_366_price_690", price366 == 690, price366)

    cart = Cart()
    cart.add(299, 6)
    status, body = cart.add(366, 1)
    check(
        "trylagina_299x6_366_rejected",
        status >= 400 and error_code(body) == "rea_redeem_not_eligible",
        (status, error_code(body)),
    )

    cart = Cart()
    cart.add(223, 1)
    status, body = cart.add(366, 1)
    check(
        "trylagina_223x1_366_rejected",
        status >= 400 and error_code(body) == "rea_redeem_not_eligible",
        (status, error_code(body)),
    )

    cart = Cart()
    cart.add(223, 2)
    status366, _ = cart.add(366, 1)
    status343, _ = cart.add(343, 1)
    check("trylagina_223x2_366_ok", is_ok(status366), status366)
    check("trylagina_223x2_343_ok", is_ok(status343), status343)
    _, data = cart.get()
    price366 = line_price_baht(data, 366)
    price343 = line_price_baht(data, 343)
    check("trylagina_223x2_366_price_690", price366 == 690, price366)
    check("trylagina_223x2_343_price_750", price343 == 750, price343)


def case_6_goods_removed():
    cart = Cart()
    cart.add(223, 1)
    cart.add(233, 2)
    cart.add(269, 1)
    _, data = cart.get()
    item = find_item(data, 223)
    key = item.get("key") if isinstance(item, dict) else None
    if key is None:
        check("goods_removed_223_line_found", False, "missing 223 line key")
        check("goods_removed_errors_contain_not_eligible", False, "no key")
        check("goods_removed_269_eligible_false", False, "no key")
        return

    status, _ = cart.remove(key)
    check("goods_removed_remove_ok", is_ok(status), status)
    _, data = cart.get()
    codes = cart_error_codes(data)
    check(
        "goods_removed_errors_contain_not_eligible",
        "rea_redeem_not_eligible" in codes,
        codes,
    )
    entry = find_rea_entry(rea_ext(data).get("redeem"), 269)
    eligible = entry.get("eligible") if isinstance(entry, dict) else None
    check(
        "goods_removed_269_eligible_false",
        isinstance(entry, dict) and eligible is False,
        eligible,
    )


def case_7_cart_data():
    cart = Cart()
    cart.add(223, 1)
    _, data = cart.get()
    rea = rea_ext(data)

    other = rea.get("otherSubtotal")
    check("cart_data_other_subtotal", as_int(other) == 249000, other)

    redeem = rea.get("redeem")
    entry269 = find_rea_entry(redeem, 269)
    check(
        "cart_data_269_deal_price",
        isinstance(entry269, dict) and as_int(entry269.get("dealPrice")) == 39000,
        entry269,
    )
    check(
        "cart_data_269_required",
        isinstance(entry269, dict) and as_int(entry269.get("required")) == 200000,
        entry269,
    )
    check(
        "cart_data_269_eligible_true",
        isinstance(entry269, dict) and entry269.get("eligible") is True,
        entry269,
    )
    check(
        "cart_data_269_in_cart_false",
        isinstance(entry269, dict) and entry269.get("inCart") is False,
        entry269,
    )

    entry366 = find_rea_entry(redeem, 366)
    check(
        "cart_data_366_required",
        isinstance(entry366, dict) and as_int(entry366.get("required")) == 290000,
        entry366,
    )
    check(
        "cart_data_366_eligible_false",
        isinstance(entry366, dict) and entry366.get("eligible") is False,
        entry366,
    )

    entry202433 = find_rea_entry(redeem, 202433)
    check("cart_data_no_202433_entry", entry202433 is None, entry202433)

    gifts = rea.get("gifts")
    gift_entries = gifts if isinstance(gifts, list) else []
    thresholds = [
        as_int(g.get("threshold")) for g in gift_entries if isinstance(g, dict)
    ]
    sorted_ok = (
        bool(thresholds)
        and all(value is not None for value in thresholds)
        and thresholds == sorted(thresholds)
    )
    check("cart_data_gifts_sorted", sorted_ok, thresholds)

    first = (
        gift_entries[0]
        if gift_entries and isinstance(gift_entries[0], dict)
        else {}
    )
    check(
        "cart_data_gift_first_threshold_reached",
        as_int(first.get("threshold")) == 150000 and first.get("reached") is True,
        first,
    )

    found350 = [
        g
        for g in gift_entries
        if isinstance(g, dict)
        and as_int(g.get("threshold")) == 350000
        and g.get("reached") is False
    ]
    check("cart_data_gift_350_not_reached", bool(found350), gift_entries)

    found_x15 = [
        g
        for g in gift_entries
        if isinstance(g, dict)
        and norm_id_list(g.get("productIds")) == [205141]
    ]
    audience = found_x15[0].get("audience") if found_x15 else None
    check(
        "cart_data_gift_x15_member",
        bool(found_x15) and audience == "member",
        audience,
    )


def case_8_coupons():
    cart = Cart()
    cart.add(233, 1)
    status, _ = cart.coupon("MZAKCRHW")
    check("coupon_mzakcrhw_apply_ok", is_ok(status), status)
    _, data = cart.get()
    discount = cart_totals(data).get("total_discount")
    check("coupon_mzakcrhw_discount_9900", as_int(discount) == 9900, discount)

    cart = Cart()
    cart.add(223, 1)
    status, _ = cart.coupon("rc_7CUGS7VD")
    check("coupon_rc_7cugs7vd_rejected", status >= 400, status)


def case_9_coupon_list():
    url = BASE_URL + "/wp-json/rea/v1/coupons"
    status, body, _ = http_request("GET", url)
    if isinstance(body, dict):
        items = body.get("items")
    elif isinstance(body, list):
        items = body
    else:
        items = None
    if not isinstance(items, list):
        items = []

    codes = []
    all_have_code = True
    for item in items:
        if isinstance(item, dict) and item.get("code") is not None:
            codes.append(str(item.get("code")))
        else:
            all_have_code = False

    has_mzakcrhw = any(code.lower() == "mzakcrhw" for code in codes)
    check(
        "coupon_list_contains_mzakcrhw",
        is_ok(status) and has_mzakcrhw,
        codes,
    )

    lower_codes = [code.lower() for code in codes]
    unique_ok = all_have_code and len(lower_codes) == len(set(lower_codes))
    check(
        "coupon_list_no_duplicate_codes",
        is_ok(status) and unique_ok,
        codes,
    )


CASES = [
    case_1_gifts,
    case_2_redeem_price,
    case_3_one_per_sku,
    case_4_normal_threshold,
    case_5_trylagina,
    case_6_goods_removed,
    case_7_cart_data,
    case_8_coupons,
    case_9_coupon_list,
]


def main():
    for case in CASES:
        try:
            case()
        except Exception as exc:
            check(
                case.__name__ + "_crash",
                False,
                type(exc).__name__ + ": " + str(exc),
            )

    passed = sum(1 for result in RESULTS if result)
    failed = len(RESULTS) - passed
    print("SUMMARY passed=" + str(passed) + " failed=" + str(failed))
    return 1 if failed else 0


if __name__ == "__main__":
    sys.exit(main())
