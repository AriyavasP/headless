# Outline: storefront shell + catalogue

## 1. Goal and out of scope

**Goal:** the first usable slice of the new headless 1577shop storefront (Next.js on WooCommerce, mocked data): a project scaffold, a typed WooCommerce client serving mocked Store/REST-shaped data, the global shell (announcement bar, header, footer with newsletter), the product listings (`/products/`, `/product-category/{slug}/`) and the product detail page (`/product/{slug}/`). Thai UI, mobile-first, min viewport 360 px, visual match to the current site (`docs/ux/screens/current-home.png`, `current-product.png`).

**Out of scope for the whole feature:** add-to-cart, mini-cart drawer, coupons ("collect coupon" card), checkout, payment, account, wishlist behaviour, home page, blog, brand listing pages, search, filters/sorting, cookie banner, image lightbox/zoom, prev/next product arrows, sticky add-to-cart bar, real WooCommerce (staging) connection, variable/grouped products.

**Why split:** survey estimate is about 38 ACs (scaffold and client 3, shell 13, listing 10, detail 9, non-functional 3) across 3 screens. That is over the 30-AC budget for one spec, so it is two parts.

## 2. Parts, in build order
| part | slug | delivers (something a user can use on its own) | screens (rough) | depends on |
|------|------|------------------------------------------------|-----------------|------------|
| P-01 | storefront-shell-catalogue/p01-shell-listing | Scaffold (Next.js, TS strict, Tailwind, Swiper, Vitest, Playwright, pnpm), mocked WooCommerce client + mappers + money formatter, global shell (announcement bar, header incl. mobile menu, footer + newsletter form with separate unticked consent), `/products/` and `/product-category/{slug}/` with pagination and loading/empty/error/404 states. Product cards link to `/product/{slug}/`, which 404s until P-02. | shell, listing (2) | none |
| P-02 | storefront-shell-catalogue/p02-product-detail | `/product/{slug}/`: Swiper gallery, title, sale/regular price, short description with "show more", description tab, SKU/categories/brand, breadcrumb, out-of-stock state, disabled add-to-cart/buy-now, loading/error/404 states | product detail (1) | P-01 |

P-01 may land near the 30-AC budget. If it passes 30 while specced, move the newsletter form to P-02 (append the move to section 5 then).

## 3. Shared decisions every part must keep
| decision | chosen | why it must be decided now |
|---|---|---|
| Core entities and ids | Product (numeric `id`, URL key `slug`), Category (`id`, `slug`, `parent`), Brand (`id`, `slug`, `name`, shown as plain text), Image (`id`, `src`, `alt`), all mapped from the Woo Store API shape by one mapper layer into our own types | Listing and detail must read the same mapped Product type |
| Money | Integer minor units + currency code (from Woo `currency_minor_unit`), never a float; one `formatMoney` function renders `฿1,790.00`; the storefront never computes a price, discount or percentage | Finance profile rules 1-2; both parts display prices |
| Sale display | Struck-through regular price plus red sale price only when Woo says `on_sale` and the sale price is below the regular price; otherwise the single price | Same rule on cards and detail |
| Data access | One `WooClient` interface (list products by category and page, get product by slug, get category by slug, list categories). Only implementation now: mock fixtures shaped like Store API v1 responses. No env var set means mock. Staging plugs in behind the same interface later | The seam for the later staging connection |
| Layering and folders | `src/lib/woocommerce` (client, mock, types, mappers), `src/app` (routes), `src/components`, `src/config` (announcements, menu, footer/company data, Thai UI strings), `public/mock` (placeholder images) | Parts add files in the same places |
| URLs | `trailingSlash: true` (as WordPress): `/`, `/products/`, `/product-category/{slug}/`, `/product/{slug}/`. Page size 12, query `?page=N`. Unknown slug or out-of-range page is a Thai 404 page inside the shell | Links across both parts |
| Menu and unbuilt links | Menu: หน้าแรก (`/`), สินค้าทั้งหมด (`/products/`), บำรุงผิว (`/product-category/skincare/`), เพื่อสุขภาพ (`/product-category/product-health/`), อาหารเสริม (`/product-category/healthy/`). "บทความ / รีวิวผลิตภัณฑ์" omitted until a blog feature exists. `/` redirects to `/products/` until a home feature exists. Footer legal links point at the real future paths (`/terms-and-conditions/`, `/privacy/information`, `/delivery/`) and 404 for now | The shell is built in P-01 and used by P-02 |
| Inert controls | Search, account, wishlist and cart icons are rendered with Thai labels but do nothing (`aria-disabled`); badges show 0. On product detail, add-to-cart and buy-now are shown disabled; coupon card and heart button are omitted | One consistent treatment for "not built yet" |
| Layout shell and tokens | Mobile-first, min width 360 px, desktop layout from 1024 px; Tailwind theme tokens for navy (announcement bar, primary button), sale red, light blue (badge, buy-now), rounded cards, pill buttons; Thai web font through Next's built-in font support | Both parts style from the same tokens |
| Page states | Every data route has `loading`, empty (where it applies), `error` (with retry) and 404 states, rendered inside the shell | Same convention in P-01 and P-02 |
| Tests | Vitest for pure modules only (mappers, `formatMoney`, pagination, config); Playwright for everything rendered, with a guard that fails any request to a host other than the app. No jsdom or Testing Library | No dependency beyond the confirmed stack |
| Mock content | Fixtures are original placeholder data and generated placeholder images in `public/mock`; no calls to 1577shop.co.th, no hot-linked images | Constraint: never call production |

## 4. Deferred on purpose
- Home page, blog, brand pages, search, filters, sorting, cart and everything in "Out of scope for the whole feature" belong to later features.
- Real company data and logo: P-01 uses placeholder values in `src/config` and a placeholder wordmark until the owner supplies the logo file, company name, address, contact number, email and social URLs.
- Whether ESLint/Prettier are wanted: not in the approved stack, so P-01 has no `pnpm lint`; `pnpm typecheck` stands in. Needs an owner decision before any lint dependency.
- Product description HTML from Woo is treated as trusted owner content in P-02 (no sanitizer library is allowed); P-02 states this in its threat model.
- Real newsletter subscription and consent recording (timestamp, wording version, per `.agent/regulations.md` s.19): P-01 posts to a mock subscriber only.

## 5. Changes
- 2026-12-01 (outline gate): the footer newsletter form and its consent checkbox are removed from the whole feature — not in P-01, not in P-02. The P-01 row in section 2 and the deferred line in section 4 no longer apply to it. Footer keeps its other content.
- 2026-12-01 (outline gate): product description HTML is trusted owner content, no sanitizer (confirms section 4). No ESLint/Prettier; `pnpm typecheck` stands in (resolves section 4).
- 2026-12-01 (P-01 GATE 3): F-07 accepted — an out-of-range `?page` on a listing shows the 404 content under the listing's title. Not to be fixed unless the owner reopens it.
- 2026-12-01 (P-01 GATE 3): F-08 deferred — `/products/` with an empty whole catalogue shows the category empty-state wording (`src/components/catalogue/ListingPage.tsx`). Needs a copy decision; a later part may pick it up.
- 2026-12-01 (P-01 GATE 3): `/security-review` did not run (no git remote); run it over the branch once a remote exists.
- 2026-12-01 (P-02 GATE 3): UX-008 amended — collapsed short description is at most 4 whole lines, and the box may include one 12 px paragraph gap (≤ 4 × line-height + 12 + 2 px). No second fix batch.
- 2026-12-01 (P-02 GATE 3): F-03 accepted — an unknown `/product/<slug>/` is a soft 404 (HTTP 200, 404 content, `noindex`), as P-01 allowed. F-07 accepted — the whole product description, not each table, is the horizontal scroll container. Neither is to be fixed unless the owner reopens it.
- 2026-12-01 (P-02 GATE 3): `/security-review` did not run again (no git remote); run it once over the whole branch when a remote exists.
