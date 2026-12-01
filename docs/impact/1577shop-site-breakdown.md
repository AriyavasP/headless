# 1577shop.co.th — site breakdown (reference for an original rebuild)

Captured 2026-12-01 with REA (passive page inspection, static JS bundle analysis, screenshots)
in an isolated Chrome profile. Only the homepage and one product page were loaded; nothing was
clicked, added to cart or submitted. Evidence bundle: `docs/impact/1577shop-rea-evidence.json`
(10 records; key IDs below).

**Use this as a structural reference only.** Do not reuse their brand name, logo, product names,
photos or copy; build with your own branding and content.

Legend: **[O]** observed in the capture · **[I]** inferred from observed evidence · **[?]** unknown / not captured

---

## 1. Tech stack

| Layer | What | Basis |
|---|---|---|
| CMS / commerce | WordPress + **WooCommerce** | [O] scripts under `/wp-includes/`, `/wp-content/plugins/woocommerce/` (cart-fragments, add-to-cart, add-to-cart-variation, single-product, order-attribution, sourcebuster) |
| Theme | **Glozin** (commercial WooCommerce theme) + child theme `1577shop` | [O] `/wp-content/themes/glozin/…`, `/wp-content/themes/1577shop/…` |
| Page builder | **Elementor + Elementor Pro** (popups, forms) | [O] `elementor/…/frontend.min.js`, `elementor-pro/…/popup…`, `form…bundle` |
| Theme add-ons | `glozin-addons` modules: mega menu, AJAX search, AJAX add-to-cart, buy-now, free-shipping bar, dynamic pricing/discounts, products filter, products carousel, countdown, marquee, accordion, subscribe form | [O] module script paths |
| Custom widget | Coupon widget (`1577shop/inc/elementor/…/widget-coupon-global`) — the "collect coupon" cards | [O] |
| Wishlist | `wcboost-wishlist` | [O] |
| Payments | **Omise** (Opn) — PromptPay (with "download QR as PNG"), Atome (BNPL), Google Pay; cash on delivery advertised in FAQ | [O] omise scripts · [O] FAQ heading "สามารถชำระเงินปลายทางได้หรือไม่ ?" |
| Social login | Nextend Social Login (`window.NSLPopup`, `nslRedirect`) | [O] inline script globals · [?] which providers (Google/Facebook/LINE) |
| Analytics | Google Tag Manager `GTM-KQHJH6Q` via GTM4WP (WooCommerce ecommerce dataLayer) | [O] |
| Tagging server | `apicvs.1577shop.co.th` — first-party tag endpoint with a GTM service-worker iframe | [O] `apicvs…/_/service_worker/…/sw_iframe.html` · [I] server-side GTM / Google tag gateway |
| CDN / security | **Cloudflare** (bot challenge `cdn-cgi/challenge-platform`, email obfuscation) | [O] |
| UI libs | jQuery, Swiper 8, select2, blockUI, drift (image zoom), notify, jquery.countdown, imagesLoaded | [O] |

Third-party origins (Facebook/TikTok/LINE pixels, image CDNs, etc.) were **[?]**: the capture was
scoped to the site's own two origins, and 175 resources from other origins were excluded by that policy.

## 2. URL map  [O] from homepage links

| Path | Page |
|---|---|
| `/` | Home |
| `/products/` | All products (shop) |
| `/product-category/{skincare,product-health,healthy}` | Category listings |
| `/product-brand/{brand}` | Brand listings (taxonomy per house brand) |
| `/product/{slug}` | Product detail (slugs are SKU-ish or random IDs) |
| `/promotions/all-brand` | Promotions hub |
| `/blogs/category/…`, `/blogs/author/…` | Blog ("บทความ / รีวิวผลิตภัณฑ์") |
| `/my-account/` | Account / login / register |
| `/delivery/`, `/terms-and-conditions/`, `/privacy/information` | Info pages |
| `#shopping-cart` | Off-canvas mini-cart (drawer), not a page |

## 3. Global layout (every page)  [O]

1. **Announcement bar** (navy, rotating slides with prev/next and close): "new member coupon ฿150",
   "returning customer coupon ฿300", "11.11 Sale up to 75% — click here".
2. **Header**: logo left · centre mega-menu (Home, All products, Skincare, Health products,
   Supplements, Articles/Reviews) · right icons: search, account, wishlist (count badge), cart (count badge).
3. **Mini-cart drawer**: empty state message, "view all products" link, and an upsell nudge
   ("buy ฿X more to unlock a special add-on deal") — the free-shipping/threshold bar.
4. **Cookie consent banner** (bottom): settings link + "accept all".
5. **Footer**: company name and address with Google Maps link, contact centre number, email,
   social icons, "certified by" badges, newsletter form (email + consent to T&C/privacy), copyright.

## 4. Homepage sections (top → bottom)  [O] headings + screenshot

1. **Hero**: three equal-width rounded image cards, one per house brand, each with a "Shop now" pill button.
2. **Campaign banner carousel** (e.g. 11.11 sale creatives).
3. **Best sellers** ("สินค้าขายดี") product carousel.
4. **FAQ accordion** (e.g. cash on delivery).
5. **Coupon collection** ("เก็บโค้ดส่วนลดที่นี่") — coupon cards with "collect" buttons.
6. **Per-brand product carousels** — one section per brand (6 brands).
7. **Why buy from us** — trust/USP block.
8. **Contact channels**.
9. **Blog teaser** — latest articles.
10. Footer with newsletter.

Product card naming pattern: bundle deals in the title — `[2 free 2]`, `[6 free 5]`, "best value set".
The DOM held ~11k nodes, so carousels render all slides server-side.

## 5. Product page  [O] screenshot + accessibility tree

- Breadcrumb · previous/next product arrows · "back to products" grid icon.
- **Gallery** (left): main image plus a promo creative, lightbox/zoom.
- **Summary** (right): title · sale price in red with the struck-through original price ·
  **coupon card** ("−฿99, coupon, valid until …", *Collect coupon* button) · short description
  with "show more" · **Add to cart** (primary) + wishlist heart · **Buy now** (secondary, skips to checkout) ·
  SKU · categories (campaign categories like "Payday Sale" are used as tags) · brand.
- **Description** tab: long marketing copy, usage, registration number, size, "what you get" list.
- Sticky add-to-cart bar on scroll ("Add … to cart" link + buy now) — [I] from a duplicate control.
- Newsletter/register prompt.

## 6. Commerce mechanics worth replicating

| Feature | How they do it | Basis |
|---|---|---|
| AJAX add-to-cart + live mini-cart | WooCommerce cart fragments | [O] |
| Buy now | glozin buy-now module | [O] |
| Coupon "collect" | custom Elementor widget + WooCommerce coupons | [O] widget · [?] server logic |
| Spend-threshold upsell | free-shipping-bar module ("buy ฿X more…") | [O] |
| Bundle/tiered pricing | dynamic-pricing-discounts module; also bundles sold as separate SKUs | [O] module · [O] titles |
| Countdown sales | countdown widget | [O] |
| Faceted filtering | products-filter module | [O] script on page · [?] filter facets |
| Live search | ajax-search module | [O] |
| Wishlist | wcboost-wishlist | [O] |
| Marketing attribution | WooCommerce order attribution + sourcebuster, GTM4WP dataLayer | [O] |

## 7. Not covered (would need more capture)

- Cart page, checkout steps, payment UI, account/register pages — not visited (doing so would mean
  adding items or creating state on their live store).
- AJAX endpoint shapes (`?wc-ajax=…`, `admin-ajax.php`): static analysis found **no
  URL-resolvable endpoints**. Seven `fetch` call sites build their URLs dynamically ([?]).
- Third-party pixels and CDNs (excluded by the capture's origin scope).
- Mobile layout (captured at desktop width only).

## 8. Rebuild recommendation

Their stack is off-the-shelf, so two paths are realistic:

- **Fastest, closest:** WordPress + WooCommerce + a commercial WooCommerce theme with similar
  modules (mini-cart drawer, buy now, threshold bar, coupon blocks), an Omise/Opn or 2C2P gateway
  for PromptPay, and COD. Mostly configuration.
- **Custom:** a Next.js storefront on a headless commerce backend (Shopify, Medusa, or WooCommerce
  REST), rebuilding the sections in §3–§5 as components.

Key REA evidence IDs: homepage page capture `ev_fc203078…`, homepage bundle analysis
`ev_ba8efe19…`, homepage screenshot `ev_966b6160…`, product page capture `ev_781f2fe7…`.
