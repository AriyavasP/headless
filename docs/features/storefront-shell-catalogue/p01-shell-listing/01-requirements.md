# Requirements: storefront shell and product listings (P-01)

## 1. Context and scope
- Problem solved: the owner needs the first usable slice of the new 1577shop storefront: a global shell (announcement bar, header, footer) and browsable, paginated product listings, running on mocked WooCommerce-shaped data. Later parts and features build on this.
- In scope:
  - project scaffold, a typed data-source seam serving mocked Woo-shaped data, one money formatter, one sale-display rule
  - global shell: announcement bar, header (desktop menu, mobile menu, inert icons), footer
  - `/products/` and `/product-category/{slug}/` with pagination of 12 per page (`?page=N`)
  - loading, empty, error and 404 states inside the shell
  - `/` redirects to `/products/`
- **Out of scope** (this part): product detail page (P-02: `/product/{slug}/` shows the 404 page until then), footer newsletter form and consent checkbox (removed from the whole feature), add-to-cart, mini-cart, coupons, wishlist behaviour, search, account, home page, blog, brand pages, filters, sorting, cookie banner, real WooCommerce connection, real company data and logo (placeholders), HTTP-level SEO (sitemap, structured data).
- Part of: `docs/features/storefront-shell-catalogue/00-outline.md`, part P-01. Shared decisions in outline section 3 apply as written.

**Test data the ACs rely on (mock catalogue).** 30 products, each in exactly one real category, in this fixed order across `/products/` (position = order): 1-15 `skincare` (บำรุงผิว), 16-20 `product-health` (เพื่อสุขภาพ), 21-30 `healthy` (อาหารเสริม). Page 1 of `/products/` is positions 1-12, page 2 is 13-24, page 3 is 25-30.
| position | purpose |
|---|---|
| 1 | not on sale, price ฿1,790.00 |
| 2 | on sale, regular ฿1,290.00, sale ฿990.00 |
| 3 | product name of 120 characters |
| 4 | no images |
Mock-only categories (reachable by URL, not in the menu): `coming-soon` (0 products), `mock-slow` (responds after about 1.5 s), `mock-error` (the data source fails), `mock-malformed` (returns one product record missing its prices).

## 2. Users and permissions
| role | can | cannot |
|---|---|---|
| Visitor (anonymous, the only role) | open every page in this part; use the menus | log in, add to cart, search, wishlist (controls are shown but inert) |

All routes are public, so the "no permission" state is not applicable. The shop owner edits placeholder values in configuration files at build time; that is not a runtime role.

## 3. User stories

### US-01 — Data foundation the later parts rely on
As the shop owner's developer I want a typed, mocked WooCommerce data source, one money formatter and one sale-display rule so that listing and detail pages show the same prices and staging can be plugged in later without page changes.

| AC ID | Given | When | Then |
|-------|-------|------|------|
| AC-001 | a fresh checkout after `pnpm install`, no environment variables set | `pnpm build` runs, then `pnpm start`, then `GET /products/` | the build exits 0 (it includes the TypeScript strict type check), the response is 200, and the page shows mock products |
| AC-002 | the app is running in mock mode | a browser opens `/products/` and `/product-category/skincare/` with Playwright's host guard on | every request (document, scripts, fonts, images) goes to the app's own host; none goes to any other host, including 1577shop.co.th |
| AC-003 | a Store API v1 product JSON where prices are strings of minor units (`"99000"`, `"129000"`), `currency_code` THB, `currency_minor_unit` 2, `on_sale` true, with brands, categories, images, sku and descriptions | the mapper converts it | the result has integer minor-unit amounts with currency and minor-unit count, numeric `id`, `slug`, `name`, brand name, category list, images with `id`, `src`, `alt` (empty `alt` becomes the product name), `sku`, descriptions and `inStock`; no amount is a non-integer number |
| AC-004 | amounts as integer minor units with currency THB and 2 decimals | `formatMoney` is called with 179000, 0, 5, 100 and 123456789 | it returns `฿1,790.00`, `฿0.00`, `฿0.05`, `฿1.00` and `฿1,234,567.89`; given 1790.5 (non-integer), a negative number or a currency other than THB it throws `RangeError` |
| AC-005 | mapped products | the sale-display rule runs on: on_sale true, sale 99000, regular 129000; on_sale false; on_sale true with sale equal to regular; on_sale true with no sale price | the first returns "sale" (sale price plus regular price); the other three return "single" (the current price only); no amount, discount or percentage is calculated |

### US-02 — Shell on every page
As a visitor I want a consistent announcement bar, header and footer on every page so that I can find my way around on my phone or desktop.

| AC ID | Given | When | Then |
|-------|-------|------|------|
| AC-006 | any page, announcement bar showing slide 1 of 3 | the visitor activates the "next" control of the bar | slide 2 is visible and slide 1 is not |
| AC-007 | any page with the announcement bar visible | the visitor activates its close control | the bar is removed from the page; a full page reload shows it again (the choice is not stored) |
| AC-008 | viewport 1280 px wide | any page is opened | the header shows the logo (link to `/`), the menu in this order and with these targets: หน้าแรก `/`, สินค้าทั้งหมด `/products/`, บำรุงผิว `/product-category/skincare/`, เพื่อสุขภาพ `/product-category/product-health/`, อาหารเสริม `/product-category/healthy/`; four icon controls named ค้นหา, บัญชีของฉัน, รายการโปรด, ตะกร้าสินค้า; the wishlist and cart controls show badge `0`; the hamburger control is not visible |
| AC-009 | viewport 360 px wide | the visitor activates the hamburger control (named เมนู) | the five menu links appear in the order of AC-008, and the control reports `aria-expanded="true"`; before activation the menu links are not visible |
| AC-010 | the mobile menu is open | the visitor activates its close control (named ปิดเมนู) | the menu links are hidden, `aria-expanded` is `false`, and keyboard focus is on the hamburger control |
| AC-011 | the mobile menu is open on `/products/` | the visitor selects บำรุงผิว | the URL becomes `/product-category/skincare/`, the page shows that category, and the menu is closed |
| AC-012 | any page | the visitor activates the search, account, wishlist or cart control | nothing happens: the URL and visible content stay the same, no dialog or drawer opens, and the control has `aria-disabled="true"` |
| AC-013 | any page | the visitor scrolls to the footer | it shows the company name, address, contact number, email, two social links (open in a new tab with `rel="noopener noreferrer"`), the links ข้อกำหนดและเงื่อนไข (`/terms-and-conditions/`), นโยบายความเป็นส่วนตัว (`/privacy/information`) and การจัดส่ง (`/delivery/`), and a copyright line, all from placeholder configuration; it contains no form, text input or checkbox |
| AC-014 | the app is running | `GET /` | the response is a temporary redirect (307) with `Location: /products/` |

### US-03 — Browse the catalogue
As a visitor I want to browse all products and each category, page by page, so that I can find something to look at.

| AC ID | Given | When | Then |
|-------|-------|------|------|
| AC-015 | the mock catalogue | `/products/` is opened | heading `สินค้าทั้งหมด` and exactly 12 product cards, positions 1-12 in order; each card shows its image (`alt` per AC-027), its name and its price, and links to `/product/{slug}/`; position 1 shows `฿1,790.00` once and no struck-through price |
| AC-016 | the mock catalogue | `/products/` is opened | the card of position 2 shows `฿990.00` in the sale colour and `฿1,290.00` struck through (computed `text-decoration-line: line-through`) |
| AC-017 | `/products/` with 30 products | page 1 is opened | pagination lists pages 1, 2, 3 as links; page 1 is marked current (`aria-current="page"`); a ถัดไป link points to `/products/?page=2`; there is no ก่อนหน้า link |
| AC-018 | `/products/` page 1 | the visitor activates ถัดไป | the URL is `/products/?page=2`, cards for positions 13-24 are shown in order, page 2 is current, and ก่อนหน้า links to `/products/` (no query) |
| AC-019 | the mock catalogue | `/product-category/product-health/` is opened | heading `เพื่อสุขภาพ`, exactly 5 cards (positions 16-20), and no pagination controls |

## 4. Error / edge cases
| AC ID | situation | expected behaviour | HTTP/UI |
|-------|-----------|--------------------|---------|
| AC-020 | `/products/?page=` is 4, 0, -1, abc, 1.5, `01` or empty (only whole numbers from 1 with no sign or leading zero are valid; no `page` means 1) | the Thai 404 page is shown inside the shell with a link to `/products/` | 404 page UI |
| AC-021 | a URL with no matching resource: `/product-category/nope/`, `/product/sample-001/` (until P-02), `/terms-and-conditions/`, `/nothing/` | the same Thai 404 page inside the shell, with Next's automatic `<meta name="robots" content="noindex">`; the shell (announcement bar, header, footer) is present | 404 page UI |
| AC-022 | `/product-category/coming-soon/` (category exists, 0 products) | heading `เร็วๆ นี้`, a Thai message saying the category has no products yet, and a link labelled สินค้าทั้งหมด to `/products/`; no product cards, no pagination | empty state UI |
| AC-023 | `/product-category/mock-slow/` while the data source is still responding | the shell plus a skeleton of 12 card-shaped placeholders (container `aria-busy="true"`) is visible before the data arrives; when it arrives the skeleton is replaced by product cards and none remains | loading state UI |
| AC-024 | `/product-category/mock-error/` (data source fails) | inside the shell: a Thai error message and a button ลองอีกครั้ง; no stack trace, no internal error text, no partial product grid | error state UI |
| AC-025 | the error state of AC-024 is shown | the visitor activates ลองอีกครั้ง | a new request for the page is sent to the server; because the source still fails, the error state is shown again and the button works again |
| AC-026 | `/product-category/mock-malformed/`, and a product record missing `slug` or with a price that is not a whole-number string (`"99.5"`), given to the mapper | the mapper rejects it with an error naming the product id and the field; the page shows the same error state as AC-024; the server log has a line with the product id and the field name, and the page shows no part of the record | error state UI |
| AC-027 | a product without images (position 4), and a product whose image `alt` equals its name (position 1) | `/products/` is opened | the position 4 card shows a placeholder image of the same size as other card images; the placeholder and the position 1 image both render with `alt=""`; in each of these two cards the card link's accessible name contains the product name exactly once; a card image whose `alt` differs from the name keeps that `alt` | UI |

Not applicable here and why: nothing is saved by the visitor (no failed-save case); the data is read-only, so a product changing while a page is open is simply reflected on the next request (no AC).

## 5. Non-functional
| AC ID | type | measurable criterion |
|-------|------|----------------------|
| AC-028 | responsive | at viewport 360 x 800, `/products/` page 1 (including the 120-character name of position 3, announcement bar visible, mobile menu closed): `document.documentElement.scrollWidth` is at most 360 and no card text is cut off outside its card |
| AC-029 | content | `/products/?page=2` has `<html lang="th">` and document title `สินค้าทั้งหมด (หน้า 2) | 1577shop` |
| AC-030 | security | with `WOOCOMMERCE_CONSUMER_KEY=ck_canary` and `WOOCOMMERCE_CONSUMER_SECRET=cs_canary` set during `pnpm build` and `pnpm start`, the strings `ck_canary` and `cs_canary` appear in no file under `.next/static` and in no HTML response of `/products/` or `/product-category/skincare/` |

## 6. Assumptions and open questions
| # | question | default if unanswered | impact if wrong |
|---|----------|----------------------|-----------------|
| 1 | Announcement bar behaviour: autoplay, texts | no autoplay (manual next/previous only); three neutral placeholder texts (welcome, health and beauty products, cash on delivery available); closing is not remembered | owner wants autoplay or remembered closing: small change to one component |
| 2 | HTTP status of 404 pages | content and `noindex` are guaranteed; the status may be 200 because the loading state streams the page; accepted for now | search engines could index 404 text without `noindex`; would need a restructure of the routes |
| 3 | Finance-profile rows (repeat, provider event, concurrency, limits, rounding, correction, period, permission, audit, failure) | not applicable: this part moves no money, writes nothing and shows only prices Woo returns; the only money rules that apply are AC-004 and AC-005 | none |
| 4 | Mock-only test categories (`mock-slow`, `mock-error`, `mock-malformed`, `coming-soon`) are reachable by URL | accepted: they exist only in the mock source, which is replaced by staging | a visitor on a mock deployment could open them; harmless |
| 5 | Company name, address, phone, email, social URLs, logo | placeholders (reserved example domains, text wordmark `1577shop`) until the owner supplies real ones | none until launch |
| 6 | Document title suffix and brand name | ` | 1577shop` | one-line config change |
