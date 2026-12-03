# Requirements: landing page (storefront home at `/`)

## 1. Context and scope
- Problem solved: `/` redirects to `/products/` (P-01 decision). The owner wants a real home page like the live 1577shop.co.th home page (`docs/ux/screens/current-home.png`, `docs/impact/1577shop-site-breakdown.md` section 4).
- In scope, top to bottom: hero (3 brand cards) · campaign banner carousel · best-sellers carousel · "shop by category" tiles · one product carousel per category · FAQ accordion · "why buy from us" block · contact channels. All inside the existing shell (announcement bar, header, footer).
- **Out of scope:** coupon collection section; blog teaser and blog pages; newsletter form; "certified by" badges; per-brand carousels and brand pages (no brand data or pages yet); listing filter / sort / load-more; cart, checkout, wishlist, search (icons and purchase buttons stay inert); cookie banner; countdown timers; any change to listing and product pages except the removed redirect.
- Part of: standalone (replaces the `/` redirect of `docs/features/storefront-shell-catalogue/00-outline.md` section 3).

## 2. Users and permissions
| role | can | cannot |
|---|---|---|
| anonymous shopper (the only role) | open `/`, follow every link and use every carousel and the FAQ | buy anything from `/` (no purchase button exists here) |

The page is public: it shows no personal data and needs no login.

## 3. User stories
### US-01 — Arrive on a real home page
As a shopper I want `/` to show the shop's home page so that I see what the shop sells before browsing.

| AC ID | Given | When | Then |
|---|---|---|---|
| AC-001 | the app is running | `GET /` | status 200 with no `Location` header (no redirect); `<title>` is `1577shop \| ผลิตภัณฑ์เพื่อสุขภาพและความงาม`; the page has exactly one `h1` and it is visually hidden with the text `1577shop` |
| AC-002 | the page is open at `/` | the shopper looks at the shell | the announcement bar, header and footer are present and the header link "หน้าแรก" has `aria-current="page"` |
| AC-003 | the page is open at `/` | the shopper reads the section headings | the order is: hero cards, banner carousel, สินค้าขายดี, เลือกช้อปผ่านหมวดหมู่, สินค้าบำรุงผิว, สินค้าเพื่อสุขภาพ, สินค้าอาหารเสริม, คำถามที่พบบ่อย, ทำไมต้องซื้อกับเรา ?, ช่องทางการติดต่อ |
| AC-004 | a shopper with no cookies and no login | `GET /` | the full page of AC-003 is returned (no login wall, no permission message) |
| AC-005 | the app is running | `GET /?foo=bar` | status 200 and the same page as `GET /` |

### US-02 — Hero cards and category tiles lead into the catalogue
As a shopper I want big brand and category cards so that I reach the right products in one tap.

| AC ID | Given | When | Then |
|---|---|---|---|
| AC-006 | the page is open at 1280 px wide | the shopper looks at the hero | three cards of equal width sit on one row (equal tops, widths within 1 px), each with an image and a pill link "ช้อปเลย" |
| AC-007 | the page is open | the shopper activates the "ช้อปเลย" link of a hero card | the browser goes to the `href` that card has in the home config (default `/products/`, section 6 Q2) |
| AC-008 | the page is open | the shopper looks at "เลือกช้อปผ่านหมวดหมู่" | three tiles named ผลิตภัณฑ์บำรุงผิว, ผลิตภัณฑ์เพื่อสุขภาพ, ผลิตภัณฑ์อาหารเสริม, each with an image and a "ช้อปเลย" link |
| AC-009 | the page is open | the shopper activates a category tile's link | the browser goes to `/product-category/skincare/`, `/product-category/product-health/` or `/product-category/healthy/` respectively |

### US-03 — Campaign banner carousel
As a shopper I want to flip through the current campaign banners so that I notice promotions.

| AC ID | Given | When | Then |
|---|---|---|---|
| AC-010 | the page is open | the shopper waits 6 seconds without touching anything | the visible slides have not changed (no autoplay) and every slide image has a non-empty `alt` |
| AC-011 | at 360 px wide the banner carousel (4 banners, 1 per view) shows banner 1 only | the shopper activates "ถัดไป" (next) once | banner 2 only is visible and banner 1 is not; activating "ก่อนหน้า" (previous) shows banner 1 only again; both buttons work with Enter and Space; each banner is shown whole in a square box |
| AC-012 | a banner slide is visible | the shopper activates the slide | the browser goes to that banner's configured `href` (default `/products/`) |
| AC-031 | at 1280 px wide the banner carousel (4 banners, 3 per view) shows banners 1, 2 and 3 side by side, each in a square box showing the whole image, and "ก่อนหน้า" is disabled | the shopper activates "ถัดไป" once | banners 2, 3 and 4 are visible and banner 1 is not; "ถัดไป" is now disabled (end reached) and "ก่อนหน้า" is enabled; activating "ก่อนหน้า" shows banners 1, 2 and 3 again; at 768 px 2 banners show per view and from 1024 px 3 |
| AC-032 | the banner carousel is at its first position at 1280 px and banner 4 is off-screen | the shopper presses Tab until banner 4's link has focus | banner 4 is fully inside the carousel's visible area and the page has no horizontal scroll (document scroll width equals the viewport width) |

### US-04 — Product carousels
As a shopper I want to see best sellers and each category's products so that I can open a product directly.

| AC ID | Given | When | Then |
|---|---|---|---|
| AC-013 | the mock catalogue is loaded | the shopper looks at สินค้าขายดี | 10 product cards in the order the data source ranks them; each card is the existing product card (image, name, price) linking to `/product/<slug>/` |
| AC-014 | the catalogue has 15 skincare products | the shopper looks at สินค้าบำรุงผิว | the first 8 products of the skincare category in catalogue order, and a link "ดูทั้งหมด" to `/product-category/skincare/` |
| AC-015 | a category has 5 products (เพื่อสุขภาพ) | the shopper looks at its section | exactly 5 cards, no empty placeholder slides, and its "ดูทั้งหมด" link to `/product-category/product-health/` |
| AC-016 | a carousel has more cards than fit the width | the shopper activates its "ถัดไป" button | the carousel moves so a card that was off-screen on the right becomes visible |
| AC-017 | a product that is on sale appears in a home carousel | the shopper reads its card | the sale price and the struck-through regular price equal the ones the same product's card shows on `/products/` |

### US-05 — Information blocks
As a shopper I want answers and contact details on the home page so that I trust the shop.

| AC ID | Given | When | Then |
|---|---|---|---|
| AC-018 | the page is open | the shopper looks at คำถามที่พบบ่อย | four questions are shown and all four answers are hidden |
| AC-019 | all answers are hidden | the shopper activates the first question (click, or Enter / Space on focus) | its answer becomes visible; activating a second question then shows its answer too while the first stays open |
| AC-020 | the page is open | the shopper looks at ทำไมต้องซื้อกับเรา ? | three items, each with a title and a one-line description (section 6 Q4) |
| AC-021 | the page is open | the shopper looks at ช่องทางการติดต่อ | company name, address, phone as a `tel:` link, email as a `mailto:` link and each social link, equal to the values in the footer data |

## 4. Error / edge cases and UI states
| AC ID | situation | expected behaviour | HTTP/UI |
|---|---|---|---|
| AC-022 | loading: a product section's data is still pending | that section shows a skeleton with as many placeholder cards as the section will show, under its heading; hero, banners and static blocks are already visible | UI |
| AC-023 | error (US-04): the data source fails for one product section | that section shows the message "โหลดสินค้าส่วนนี้ไม่สำเร็จ" and a link "ดูสินค้าทั้งหมด" to `/products/`; every other section renders normally; the text shows no error name, stack or payload | 200 |
| AC-024 | error: one product record is malformed (a required field missing) | same as AC-023 for the section holding it; other sections unaffected | 200 |
| AC-025 | empty / no match: a product section's data source returns zero products | that section is not rendered (no heading, no empty carousel); the rest of the page is unchanged; if all three category sections and best sellers are empty the page still shows hero, banners, tiles and the static blocks | 200 |
| AC-026 | the data source fails for best sellers while categories work (or the reverse) | only the failing section shows AC-023; the page is never replaced by the global error page for a data failure | 200 |

Not applicable, by design: failed save and malformed saved record (the page reads no saved data and writes nothing); change made elsewhere (no editable record is open); no-permission (public page, AC-004).

## 5. Non-functional
| AC ID | type | measurable criterion |
|---|---|---|
| AC-027 | security / privacy | every resource on `/` is requested from the app's own host; no request to `1577shop.co.th` or any other host at dev, build or test time (the image download script is the only exception and never runs in build or test) |
| AC-028 | responsive | at 360 px and 1280 px wide: no horizontal page overflow; below 1024 px every link and button is at least 44 px high, from 1024 px at least 24 px |
| AC-029 | performance (to calibrate) | cumulative layout shift of `/` at 360 and 1280 px is below 0.1 (measured by the existing layout-shift sweep in `e2e/design-quality.spec.ts`); every image has width and height; the first hero image loads eagerly |
| AC-030 | asset weight | every banner, hero and tile image stored in the repo is at most 300 KB; the image manifest and the files in `public/home/` match one to one |

## 6. Assumptions and open questions
| # | question | default if unanswered | impact if wrong |
|---|---|---|---|
| 1 | Where do hero / banner / tile images and their content come from? | Downloaded **once** from the owner's public CDN (`cdn.1577shop.co.th/wp-content/uploads/`) into `public/home/` and committed, like the product photos and logo; which banners, links and alt texts show is a TypeScript config file `src/config/home.ts`. Moving that content into WordPress (so the owner edits it in admin) is a later change when staging is connected | Owner would edit banners in admin from day one: needs a WordPress page or ACF source and its REST contract, a bigger feature |
| 2 | Where do the three hero cards and the banners link? (the live ones go to brand pages that do not exist here) | All go to `/products/` until brand pages exist | The owner may prefer category pages; changing a link is one config line |
| 3 | Per-brand carousels (6 on the live site) | Replaced by one carousel per category (บำรุงผิว, เพื่อสุขภาพ, อาหารเสริม), because the data has no real brands and no brand pages | Owner wants brand sections: needs brand data in the mock and brand listings (a separate feature) |
| 4 | FAQ, "why buy from us" and contact copy | Copied from the live site into config as plain text; commercial claims (free delivery nationwide, instalments up to 10 months, cash on delivery) are the owner's live wording and the owner confirms them before launch; the FAQ's "click here" links are left out; contact reuses the footer's placeholder company data | A claim that is not true would go live; the owner must read the config text at GATE 1 |
| 5 | What are "best sellers" in mock data? | A fixed popularity order kept in the mock fixtures; the real client will ask WooCommerce to order by popularity | None for the owner; only the mock order changes |
| 6 | Coupon section, blog teaser and badges | Left out (see section 1); each is its own later feature | The home page looks shorter than the live one until they are built |

Finance-profile rows (coupons, refunds, payment methods): not applicable beyond showing Woo-returned prices (AC-017); no price is computed here.

## Existing tests that assert the old redirect (replace, do not keep)
- `e2e/redirect.spec.ts` — "AC-014: GET / is a temporary redirect to /products/" (P-01 AC-014)
- `tests/qa.spec.ts` line 33 — "AC-014 redirect 307 and idempotent"
