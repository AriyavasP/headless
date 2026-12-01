# Tasks: product detail page (P-02)

Checkpoint after every task: `pnpm typecheck && pnpm build`. Where a DoD says "run spec X", the command is `pnpm exec playwright test <file>` (the webServer builds and serves on port 3100 by itself; if a task starts a server by hand it must stop `next-server` by PID, never `kill %1`). Grep checks use word boundaries.

Where `02b-ux.md` and `02-design.md` section 4 differ, `02b-ux.md` wins: buttons sit under the price row and before the short description; `purchaseUnavailable` line; gallery status text and arrow focus handoff; new strings `purchaseUnavailable`, `tableLabel`.

## Order
T-001 → (T-002 ‖ T-003) → T-004 → T-005 → T-006 → T-007 → T-008 → T-009 → T-010

T-004 to T-007 all edit `ProductDetail.tsx`, so they are strictly sequential. Between T-004 and T-010 the P-01 spec `e2e/states-notfound.spec.ts` has one known failing case (`/product/sample-001/`); T-010 fixes it. T-004 to T-009 run only their own specs.

## Coverage
| design element | where defined | created / edited by |
|---|---|---|
| new strings (addToCart, buyNow, outOfStock, breadcrumbLabel, homeCrumb, skuLabel, categoriesLabel, brandLabel, descriptionHeading, showMore, showLess, galleryLabel, galleryPrevious, galleryNext, thumbnailLabel(n,total), purchaseUnavailable, tableLabel) | design 4, ux 6 | T-001 (edit `src/config/strings.ts`) |
| `SHORT_DESCRIPTION_COLLAPSE_AT` | design 2 | T-001 (edit `src/config/site.ts`) |
| `plainTextLength`, `needsShowMore` | design 2 | T-001 (new `src/lib/richtext.ts` + test) |
| `PriceView` `className` prop | design 4, ux 4 S-01 | T-001 (edit) |
| mock fixtures: brands, descriptions, sample-001/004/005/006 data | design 2 | T-002 (edit `mock/fixtures.ts`) |
| mock `getProductBySlug` mock-slow / mock-error / mock-malformed | design 2, 3 | T-002 (edit `mock/client.ts`, `mock/client.test.ts`) |
| `MALFORMED_PRODUCT` (id 9001, no prices) | design 2 "existing" — Grepped, exists in `mock/fixtures.ts` | reused by T-002 |
| `SLOW_DELAY_MS` | design 2 "same constant" — Grepped, exists in `mock/client.ts` | reused by T-002 |
| extra SVGs sample-005-2..4 | design 2 | T-003 (edit script, new 3 SVGs) |
| `getWooClient`, `getProductBySlug` on `WooClient`, `mapProduct` (maps brands, images, descriptions; empty alt falls back to name) | design header "reused" — Grepped, exist | reused |
| `pageTitle`, `formatMoney`, `getPriceDisplay`, `PriceView` | design header — Grepped, exist | reused (PriceView edited in T-001) |
| `src/app/error.tsx`, `src/app/not-found.tsx`, `IconButton` pattern, `ProductGridSkeleton` pattern, host-guard `e2e/fixtures.ts` | design 4, ux 5 — Grepped, exist | reused unchanged |
| placeholder image const `/mock/placeholder.svg` ("same const as ProductCard.tsx") | design 4 — Grepped: it is a **non-exported** `const PLACEHOLDER` in `ProductCard.tsx`, not a shared constant | T-005 declares its own `const PLACEHOLDER = "/mock/placeholder.svg"` in `ProductGallery.tsx` (no edit to ProductCard) |
| route `/product/[slug]/page.tsx` + `generateMetadata` + 404 | design 3, 4 | T-004 (new) |
| `ProductDetail` (breadcrumb, h1, price row, out-of-stock label, short description, details list, description section) | design 4, ux S-01 | T-004 (new), edited by T-005, T-006, T-007 |
| `Breadcrumb` | design 4, ux S-01 | T-004 (new) |
| `RichText` (only `dangerouslySetInnerHTML`, wide-content classes, focusable table container) | design 1, 4, ux 4-5 | T-004 (new) |
| `ProductGallery` (arrows, thumbnails, status line, focus handoff, placeholder, single image) | design 4, ux 4-5 | T-005 (new) |
| `CollapsibleHtml` | design 4, ux 5 | T-006 (new) |
| `ProductActions` + `purchaseUnavailable` line | design 4, ux 4-5 | T-007 (new) |
| `ProductDetailSkeleton`, `loading.tsx` | design 4, ux S-01 states | T-008 (new) |
| error / retry for `mock-error`, `mock-malformed` | design 3 | existing `error.tsx` + T-002 mock; tested in T-008 |
| cross-cutting NFR (responsive 360/320, network, a11y, contrast, layout order) | design 7, ux 8 | T-009 (new specs) |
| P-01 e2e fixes (`states-notfound.spec.ts` line 40, `network.spec.ts` comment), full suite | design 6 | T-010 (edit) |
| `.agent/project.md` folder-layout line | design 6 | orchestrator at retro, not a task |

## Details

### T-001 — Add P-02 strings, collapse constant, richtext helper and PriceView className
- **complexity**: low
- **ACs covered**: foundation — design 2 "richtext.ts", design 4 "New strings", ux 6 (`purchaseUnavailable`, `tableLabel`), ux 4 S-01 "PriceView className prop"; also AC-012 and AC-013 (threshold rule). Needed by: T-004, T-005, T-006, T-007, T-008.
  - AC-012: given `sample-001`, short description of 200 plain-text characters or fewer, the short description is shown in full, its `<strong>` markup is rendered as a `strong` element, and there is no ดูเพิ่มเติม control.
  - AC-013: given `sample-005`, short description of more than 200 plain-text characters, the short description is collapsed and a button ดูเพิ่มเติม with `aria-expanded="false"` is shown.
- **design refs**: section 2 (richtext helper, constant), section 4 (strings, PriceView)
- **files touched**:
  - `src/config/strings.ts` (edit): add to the `strings` object `addToCart: "หยิบใส่ตะกร้า"`, `buyNow: "ซื้อเลย"`, `outOfStock: "สินค้าหมด"`, `breadcrumbLabel: "เส้นทางนำทาง"`, `homeCrumb: "หน้าแรก"`, `skuLabel: "รหัสสินค้า"`, `categoriesLabel: "หมวดหมู่"`, `brandLabel: "แบรนด์"`, `descriptionHeading: "รายละเอียดสินค้า"`, `showMore: "ดูเพิ่มเติม"`, `showLess: "ดูน้อยลง"`, `galleryLabel: "แกลเลอรีภาพสินค้า"`, `galleryPrevious: "ภาพก่อนหน้า"`, `galleryNext: "ภาพถัดไป"`, `purchaseUnavailable: "ยังสั่งซื้อออนไลน์ไม่ได้ในตอนนี้"`, `tableLabel: "ตารางในรายละเอียดสินค้า"`; and export `function thumbnailLabel(n: number, total: number): string` returning `` `ภาพที่ ${n} จาก ${total}` ``
  - `src/config/site.ts` (edit): `export const SHORT_DESCRIPTION_COLLAPSE_AT = 200;`
  - `src/lib/richtext.ts` (new): `plainTextLength(html)` strips `/<[^>]*>/g`, replaces `/&[a-z#0-9]+;/gi` with one space, collapses whitespace, trims, returns the code-point count (`Array.from(text).length`); `needsShowMore(html)` returns `plainTextLength(html) > SHORT_DESCRIPTION_COLLAPSE_AT`
  - `src/lib/richtext.test.ts` (new)
  - `src/components/catalogue/PriceView.tsx` (edit): optional `className?: string` prop, appended to the outer `<span>` class of both branches; default output unchanged
- **depends on**: —
- **Definition of Done**:
  - [ ] `pnpm typecheck && pnpm build`
  - [ ] `pnpm vitest run src/lib/richtext.test.ts` passes, with cases: 200 characters gives false, 201 gives true; tags not counted; an entity counts as one space; empty string gives 0; Thai text counted by code points
  - [ ] `pnpm test` passes (P-01 unit tests unchanged)
  - [ ] `grep -nE "\bthumbnailLabel\b" src/config/strings.ts` finds the export
  - [ ] `pnpm exec playwright test e2e/listing-cards.spec.ts` still passes (PriceView default output unchanged)
- **do not touch**: mock files, any `src/components/product/**`, `src/app/**`

### T-002 — Grow mock fixtures and mock client for product detail
- **complexity**: low
- **ACs covered**: AC-001, AC-002, AC-004, AC-006, AC-012, AC-013, AC-016, AC-017, AC-018, AC-019, AC-021, AC-022, AC-023 (data side)
  - AC-017: `/product/nope/` and `/product/SAMPLE-001/` (slug match is exact, case-sensitive) show the Thai 404 page.
  - AC-018: `/product/mock-slow/` responds after about 1.5 s.
  - AC-019: `/product/mock-error/` (data source fails) shows the error state.
  - AC-021: `/product/mock-malformed/` (record missing its prices) shows the error state; the server log has a line with the product id and the field name.
  - Test data: `sample-001` not on sale ฿1,790.00, 1 image, SKU `MOCK-001`, category บำรุงผิว, brand `แบรนด์ตัวอย่าง`, short description under 200 characters containing a `<strong>`, description with heading `วิธีใช้`, a list of 3 items and a paragraph. `sample-002` sale ฿990.00 / regular ฿1,290.00. `sample-004`: no images, no brand, empty short description, empty description. `sample-005`: 4 images; short description over 200 plain-text characters; description with a table 8 columns wide of unbreakable text and an image declared 1200 px wide. `sample-006`: out of stock. All other products have a brand, a short description under 200 characters and a one-paragraph description.
- **design refs**: section 2 (mock changes), section 3
- **files touched**:
  - `src/lib/woocommerce/mock/fixtures.ts` (edit)
  - `src/lib/woocommerce/mock/client.ts` (edit)
  - `src/lib/woocommerce/mock/client.test.ts` (edit)
- **depends on**: T-001 (the test imports `needsShowMore`)
- **Definition of Done**:
  - [ ] `pnpm typecheck && pnpm build`
  - [ ] `buildProduct(position)` sets, for every position except 4: `brands: [{ id: 301, name: "แบรนด์ตัวอย่าง", slug: "sample-brand" }]`, `short_description: "<p>คำอธิบายสั้นของสินค้าตัวอย่าง</p>"`, `description: "<p>รายละเอียดสินค้าตัวอย่าง</p>"`; position 1, 4, 5, 6 as in design section 2 (position 5 images ids 1005, 2005, 3005, 4005 with `alt: ""`, src `/mock/products/sample-005.svg` then `sample-005-2.svg`, `-3`, `-4`; description table cells of 30 Latin characters with no spaces and `<img src="/mock/products/sample-005-2.svg" width="1200" height="1200" alt="">`; short description over 200 plain Thai characters with two paragraphs and a list). Position 1 short description has under 200 plain characters including a `<strong>`.
  - [ ] `getProductBySlug`: `mock-error` throws `WooError("mock upstream failure")`; `mock-malformed` calls `mapProduct(MALFORMED_PRODUCT)`; `mock-slow` waits `SLOW_DELAY_MS` (1500) then returns the mapped position 1 product; any other slug is an exact case-sensitive match else `null`
  - [ ] `pnpm vitest run src/lib/woocommerce/mock/client.test.ts` passes, including new cases: `mock-error` rejects `WooError`; `mock-malformed` rejects `MappingError` whose message matches `/product 9001: prices/`; `mock-slow` not resolved at 1499 ms, resolved at 1500 ms; `SAMPLE-001` gives `null`; `sample-005` has 4 images, `needsShowMore` of its shortDescription is true and of `sample-001`'s is false (import `needsShowMore` from `../../../richtext`); `sample-004` has `brand === null`, empty descriptions, 0 images; `sample-006` has `inStock === false`; and every existing P-01 assertion for positions 1-4 (ids, names, prices, first image) still passes untouched
  - [ ] `pnpm test` passes
- **do not touch**: `src/lib/woocommerce/mappers.ts`, `types.ts`, `client.ts`, the script and SVGs (T-003)

### T-003 — Generate the three extra sample-005 images
- **complexity**: low
- **ACs covered**: AC-008, AC-010, AC-026 (local images only)
  - AC-008: `sample-005` with 4 images shows image 1 as the visible image and 4 thumbnail buttons.
  - AC-026: with Playwright's host guard on, opening `/product/sample-005/` sends every request to the app's own host.
- **design refs**: section 2 (script), section 6
- **files touched**:
  - `scripts/generate-mock-images.mjs` (edit): after the main loop write `sample-005-2.svg`, `sample-005-3.svg`, `sample-005-4.svg` into `public/mock/products`, same 600x600 shape as `productSvg`, label `005-2` / `005-3` / `005-4`, a different hue per image (any deterministic formula, no dates or randomness); existing 30 files must come out byte-identical
  - `public/mock/products/sample-005-2.svg` (new, generated)
  - `public/mock/products/sample-005-3.svg` (new, generated)
  - `public/mock/products/sample-005-4.svg` (new, generated)
- **depends on**: —
- **Definition of Done**:
  - [ ] `pnpm typecheck && pnpm build`
  - [ ] `node scripts/generate-mock-images.mjs && git status --short public/mock` shows only the three new files (no modified existing SVG)
  - [ ] `for n in 2 3 4; do test -s public/mock/products/sample-005-$n.svg || exit 1; done` and `grep -L "<svg" public/mock/products/sample-005-*.svg` prints nothing
  - [ ] Test: `pnpm test` still passes (no unit test applies; the e2e of T-005 and T-009 load these files and the host guard fails on any foreign request)
- **do not touch**: `fixtures.ts`, existing SVGs

### T-004 — Add product route, ProductDetail (server parts), Breadcrumb and RichText
- **complexity**: high (many edge cases: absent parts, 404, metadata, trusted HTML, wide content)
- **ACs covered**: AC-001, AC-002, AC-003, AC-004, AC-006, AC-007, AC-012 (full short description path), AC-016, AC-017, AC-023, UX-001, UX-002, UX-010, UX-011, UX-012
  - AC-001: `/product/sample-002/` inside the shell: one `<h1>` with the product name; `฿990.00` in the sale colour and `฿1,290.00` struck through (computed `text-decoration-line: line-through`); document title `สินค้าตัวอย่าง 2 | 1577shop`.
  - AC-002: `/product/sample-001/`: `฿1,790.00` appears once and no struck-through price is shown.
  - AC-003: `/product/sample-001/`: a navigation landmark named เส้นทางนำทาง lists in order: หน้าแรก (link to `/`), บำรุงผิว (link to `/product-category/skincare/`), then the product name as plain text with `aria-current="page"` (not a link).
  - AC-004: `/product/sample-001/`: details show รหัสสินค้า `MOCK-001`; หมวดหมู่ with บำรุงผิว as a link to `/product-category/skincare/`; แบรนด์ with `แบรนด์ตัวอย่าง` as text that is not a link.
  - AC-006: out-of-stock `sample-006`: the label สินค้าหมด is shown near the price, the price is still shown (buttons are added in T-007).
  - AC-007: `/products/` page 1, activating the card of `sample-002`: the URL is `/product/sample-002/` and the page shows that product's `<h1>` inside the shell (the 404 page is not shown).
  - AC-012: `sample-001` short description of 200 plain-text characters or fewer: shown in full, `<strong>` rendered as a `strong` element (no literal `<strong>` text), no ดูเพิ่มเติม control.
  - AC-016: `sample-001`: a heading รายละเอียดสินค้า, and below it the description rendered as markup: a heading `วิธีใช้`, a list with exactly 3 items and the paragraph; no literal HTML tags as text.
  - AC-017: `/product/nope/`, `/product/SAMPLE-001/`: the P-01 Thai 404 page inside the shell, with `<meta name="robots" content="noindex">` and a link to `/products/`.
  - AC-023: `sample-004` has no brand, no short description, no description: no แบรนด์ row, no short-description block and no รายละเอียดสินค้า heading; the name, price, SKU, category and disabled buttons are shown (buttons added in T-007).
  - UX-001: `sample-001` at 360x800 with the announcement bar visible: h1 and price inside the first 800 px; at 1366x768 the h1, price and both buttons inside 768 px (buttons asserted in T-007).
  - UX-002: `/products/` page 1, then `/product/sample-001/`: tapping card 1 takes 1 tap and the product opens at `scrollY` 0; the breadcrumb category takes 1 tap to `/product-category/skincare/`.
  - UX-010: `sample-006`: สินค้าหมด is in the price row (same container as the price), is text with a border (not colour alone), read right after the price.
  - UX-011: `sample-001` at 360 and 1280 px: at 360 the order top to bottom is breadcrumb, gallery, h1, price, buttons, short description, details, description; at 1280 the gallery is left of the h1 and the description section is below both and full width; DOM order equals visual order (gallery and buttons asserted in T-005 and T-007; this task builds the grid and slots).
  - UX-012: `sample-001` and `sample-005`: `ul` has a computed `list-style-type` other than `none` and indented items; an inner heading's font size is smaller than the h2 รายละเอียดสินค้า; the 8-column table scrolls inside a focusable container (Tab reaches it).
- **design refs**: sections 1 (Rendering, Product HTML, Wide content), 3 (page flow), 4 (ProductDetail, Breadcrumb, RichText, short description rule), 8
- **ux refs**: S-01 (layout, breadcrumb, info block, details list, description section, 404), section 5 "Rich content", section 7
- **files touched**:
  - `src/app/product/[slug]/page.tsx` (new): `export const dynamic = "force-dynamic"`; `const getProduct = cache((slug) => getWooClient().getProductBySlug(slug))`; `generateMetadata` title `pageTitle(product.name, 1)` or `pageTitle(strings.notFoundHeading, 1)`; `params` awaited; `null` calls `notFound()`; renders `ProductDetail`
  - `src/components/product/ProductDetail.tsx` (new): server component, page width `max-w-[1280px] px-4 lg:px-8`; below 1024 px one column, from 1024 px two columns (left cell for the gallery, right for info); leaves clearly marked slots for gallery (T-005), actions (T-007) and collapsible short description (T-006). Renders now: Breadcrumb; `<h1>` (20 px / 28 px at lg, `[overflow-wrap:anywhere]`, `min-w-0`); price row with `PriceView` (`className` 24/28 px) and, when `!inStock`, the `outOfStock` bordered pill label in the same container; short description through `RichText` when `shortDescription.trim() !== ""` (collapsible branch added in T-006); `<dl>` with SKU row (when `sku !== ""`), categories row (links to `/product-category/{slug}/`, comma-separated, only when non-empty), brand row (plain text, only when `brand !== null`); description `<section>` with `<h2>` descriptionHeading and `RichText`, only when `description.trim() !== ""`, full width with a top border. Breadcrumb items: homeCrumb `/`, first category if any, product name
  - `src/components/product/Breadcrumb.tsx` (new): `<nav aria-label={strings.breadcrumbLabel}>` + `<ol>`; last item not a link, `aria-current="page"`, muted text; 14 px text, navy links, CSS separators (not read out), wraps, link targets at least 44 px high below 1024 px
  - `src/components/product/RichText.tsx` (new): plain function component (no server-only API) with `html`, `className?`; the only `dangerouslySetInnerHTML` in the repo; classes: `max-w-full`, `[overflow-wrap:anywhere]`, `[&_img]:max-w-full [&_img]:h-auto`, lists with markers (`[&_ul]:list-disc [&_ol]:list-decimal` and `pl-6`), inner headings 18 px bold, paragraphs 12 px apart, links navy underlined. Table rule (resolves UX section 5 "focusable container"): when `/<table[\s>]/i` matches `html`, the content container gets `overflow-x-auto`, `tabIndex={0}`, `role="group"` and `aria-label={strings.tableLabel}`; otherwise none of those. Only for layout; never sanitises
  - `e2e/product-detail.spec.ts` (new)
- **depends on**: T-001, T-002
- **Definition of Done**:
  - [ ] `pnpm typecheck && pnpm build`
  - [ ] `test "$(grep -rl '\bdangerouslySetInnerHTML\b' src | wc -l)" = 1` and the one file is `src/components/product/RichText.tsx`
  - [ ] `grep -rnE "\bbg-(red|blue|gray|slate)-[0-9]|\bmax-w-7xl\b" src/components/product src/app/product` prints nothing
  - [ ] `pnpm exec playwright test e2e/product-detail.spec.ts` passes, covering AC-001, 002, 003, 004, 006 (label), 007, 012, 016, 017 (including `SAMPLE-001` and noindex meta), 023, UX-001 (360 and 1366, h1 and price), UX-002, UX-010, UX-012 (list style, heading size, Tab reaches the table container on `sample-005`), UX-011 (breadcrumb, h1, price, details, description order and the 1280 px two-column geometry that exists so far). Assertions are scoped to the element under test; AC values are hard-coded
  - [ ] `pnpm exec playwright test e2e/listing-cards.spec.ts` passes
- **do not touch**: `ProductCard.tsx`, `not-found.tsx`, `error.tsx`, `layout.tsx`, mock files, P-01 specs

### T-005 — Add the image gallery
- **complexity**: high (client state, focus handoff, three branches 0/1/N, Swiper sync)
- **ACs covered**: AC-008, AC-009, AC-010, AC-011, AC-022, AC-027 (gallery names), UX-003, UX-004, UX-005, UX-006, UX-007, UX-011 (gallery position)
  - AC-008: `/product/sample-005/` (4 images): a region named แกลเลอรีภาพสินค้า shows image 1 as the visible image; 4 thumbnail buttons named `ภาพที่ 1 จาก 4` … `ภาพที่ 4 จาก 4`, the first with `aria-current="true"`; ภาพก่อนหน้า disabled and ภาพถัดไป enabled.
  - AC-009: showing image 1, activating ภาพถัดไป: image 2 is the visible image and image 1 is not; thumbnail 2 has `aria-current="true"` and thumbnail 1 does not; ภาพก่อนหน้า enabled.
  - AC-010: showing image 1, activating thumbnail `ภาพที่ 4 จาก 4`: image 4 visible; thumbnail 4 `aria-current="true"`; ภาพถัดไป disabled.
  - AC-011: `sample-001` with exactly 1 image: the image is shown; no thumbnail buttons and no ภาพก่อนหน้า / ภาพถัดไป controls.
  - AC-022: `sample-004` has no images: a placeholder image of the same size as a product image with `alt=""`; no thumbnail buttons and no arrows.
  - AC-027 (gallery part): every control in the gallery has a non-empty Thai accessible name.
  - UX-003: `sample-005` image 1 shown, tapping thumbnail 4 shows image 4 after 1 tap; with ภาพถัดไป the same takes 3 taps.
  - UX-004: `sample-005`, focus on ภาพถัดไป with the keyboard, Enter 3 times, then ภาพก่อนหน้า activated back to image 1: after the third Enter focus is on ภาพก่อนหน้า (not `<body>`); after returning to image 1, focus is on ภาพถัดไป.
  - UX-005: `sample-005`, when image 2 becomes visible a polite `role="status"` inside the gallery has the text `ภาพที่ 2 จาก 4`.
  - UX-006: `sample-005` at 360 px: arrows and thumbnails each at least 44x44 px; thumbnail `<img>` elements have `alt=""`; the main image has a non-empty `alt`.
  - UX-007: `sample-001`, `sample-004` at 360 and 1280 px: the gallery box and the placeholder box are square and within 2 px of each other in width and height; box height is the same before and after the image loads (the skeleton block is compared in T-008).
- **design refs**: section 1 (Gallery, Gallery state, Image element), section 4 (`ProductGallery`)
- **ux refs**: S-01 "Gallery", section 5 "Image gallery", section 7
- **files touched**:
  - `src/components/product/ProductGallery.tsx` (new): `"use client"`; Swiper React (`swiper/react`, `swiper/css`, no modules, no loop, no autoplay); props `images: Image[]`, `name`; `activeIndex` state from `onSlideChange`; `role="group"` `aria-label={strings.galleryLabel}`; slides `<img width=800 height=800>` with `object-contain`, white card box, `rounded-card`, square (`aspect-square`); main `alt` is the image alt or the product name when empty; first image `loading="eager"`, others `lazy`; own prev/next buttons (44x44 circles, `disabled` at index 0 / last, names `galleryPrevious` / `galleryNext`) and thumbnail buttons (64x64, name `thumbnailLabel(n,total)`, `aria-current="true"` only on active, `alt=""` images, row scrolls sideways inside itself, 2 px navy border on current); no thumbnails or arrows when `images.length <= 1`; zero images renders `const PLACEHOLDER = "/mock/placeholder.svg"` (declared in this file) with `alt=""` in the same square box; when activating an arrow makes it disabled, focus moves to the other arrow; visually hidden `<div role="status" aria-live="polite">` with `thumbnailLabel(activeIndex+1, total)` shown only when there are 2 or more images; no arrow-key binding
  - `src/components/product/ProductDetail.tsx` (edit): put `ProductGallery` in the gallery slot with `images={product.images}` and `name={product.name}`
  - `e2e/product-gallery.spec.ts` (new)
- **depends on**: T-003, T-004
- **Definition of Done**:
  - [ ] `pnpm typecheck && pnpm build`
  - [ ] `pnpm exec playwright test e2e/product-gallery.spec.ts` passes, covering AC-008, 009, 010, 011, 022, UX-003 (tap counts), UX-004 (focus handoff both ways, via keyboard Enter), UX-005, UX-006 (bounding boxes at 360 px), UX-007 (desktop and mobile) and the AC-027 accessible names; no `waitForTimeout` as the only wait
  - [ ] `pnpm exec playwright test e2e/product-detail.spec.ts` still passes
  - [ ] `grep -nE "\bswiper/(modules|css/(navigation|thumbs))" src/components/product/ProductGallery.tsx` prints nothing
- **do not touch**: `AnnouncementBar.tsx`, `RichText.tsx`, `Breadcrumb.tsx`, mock files

### T-006 — Add the collapsible short description
- **complexity**: low
- **ACs covered**: AC-013, AC-014, AC-015, AC-027 (show-more name), UX-008
  - AC-013: `sample-005`, short description of more than 200 plain-text characters: collapsed, its visible height is less than its full content height; a button ดูเพิ่มเติม with `aria-expanded="false"`.
  - AC-014: activating ดูเพิ่มเติม: the whole text is visible (visible height equals full content height); the button is now named ดูน้อยลง with `aria-expanded="true"`.
  - AC-015: activating ดูน้อยลง: the text is collapsed again and the button is named ดูเพิ่มเติม with `aria-expanded="false"`.
  - UX-008: `sample-005` collapsed at 360 px: collapsed text at most 4 whole lines (4 x computed line-height + one 12 px paragraph gap + 2 px; amended at GATE 3); the button at least 44 px high; after activation focus is still on the button.
- **design refs**: section 1 ("Show more"), section 4 (`CollapsibleHtml`, short description rule)
- **ux refs**: S-01 "Short description", section 5 "Show more"
- **files touched**:
  - `src/components/product/CollapsibleHtml.tsx` (new): `"use client"`; props `html`, `id`; `expanded` state starting false; wraps `RichText` in an element with `id`; collapsed class gives `max-h` of 4 lines at line-height 1.6 (`max-h-[6.4em]`) plus `overflow-hidden`; button below it: `aria-expanded`, `aria-controls={id}`, label `showMore` / `showLess`, navy underlined text, `min-h-11`, keeps focus
  - `src/components/product/ProductDetail.tsx` (edit): short description renders `CollapsibleHtml` (with a fixed id such as `short-description`) when `needsShowMore(product.shortDescription)`, else `RichText` with no button (as T-004)
  - `e2e/product-description.spec.ts` (new)
- **depends on**: T-005
- **Definition of Done**:
  - [ ] `pnpm typecheck && pnpm build`
  - [ ] `pnpm exec playwright test e2e/product-description.spec.ts` passes, covering AC-013, 014, 015 (heights read from the DOM: `clientHeight` vs `scrollHeight`), UX-008 (focus remains on the button via `toBeFocused`), and that `sample-001` still has no ดูเพิ่มเติม button (AC-012)
  - [ ] `pnpm exec playwright test e2e/product-detail.spec.ts e2e/product-gallery.spec.ts` still passes
- **do not touch**: `RichText.tsx`, `ProductGallery.tsx`, `src/lib/richtext.ts`

### T-007 — Add the disabled action buttons and the unavailable line
- **complexity**: low
- **ACs covered**: AC-005, AC-006 (buttons), AC-023 (buttons), AC-027 (button names), UX-001 (buttons in view), UX-009, UX-011 (buttons position)
  - AC-005: `sample-001` (in stock), activating หยิบใส่ตะกร้า or ซื้อเลย: both controls are present with `aria-disabled="true"`; activating them changes neither the URL nor the visible content and sends no request; the text สินค้าหมด is not on the page; no heart/wishlist control, coupon card or quantity input is present in the product area.
  - AC-006: out-of-stock `sample-006`: หยิบใส่ตะกร้า and ซื้อเลย are present with `aria-disabled="true"`; the label and price still shown.
  - UX-009: `sample-001` at 360 px, keyboard only: Tab reaches both buttons, Enter and Space pressed; each shows the focus ring; nothing changes; both at least 48 px high and full width; the line `ยังสั่งซื้อออนไลน์ไม่ได้ในตอนนี้` is visible and referenced by `aria-describedby`; computed `cursor` is `default`.
  - UX-001 (buttons): at 1366x768 the h1, price and both buttons are inside 768 px.
  - UX-011 (buttons): at 360 the order is breadcrumb, gallery, h1, price, buttons, short description, details, description; DOM order equals visual order at both widths.
- **design refs**: section 4 (`ProductActions`, disabled actions in section 1)
- **ux refs**: S-01 "Buttons", section 5 "Inert action buttons", section 7
- **files touched**:
  - `src/components/product/ProductActions.tsx` (new): two `<button type="button" aria-disabled="true">` with no handler, copying the inert pattern of `src/components/shell/IconButton.tsx`; หยิบใส่ตะกร้า navy pill with white text, ซื้อเลย sky pill with navy text; 48 px high (`min-h-12`), stacked full width below 640 px, side by side from 640 px, 16 px gap; visible focus ring from `globals.css`, `cursor: default`, no hover change; below them one `<p id=...>` muted 14 px with `strings.purchaseUnavailable`, both buttons `aria-describedby` that id
  - `src/components/product/ProductDetail.tsx` (edit): place `ProductActions` directly under the price row, before the short description
  - `e2e/product-actions.spec.ts` (new)
- **depends on**: T-006
- **Definition of Done**:
  - [ ] `pnpm typecheck && pnpm build`
  - [ ] `pnpm exec playwright test e2e/product-actions.spec.ts` passes, covering AC-005 (including recording requests during activation and asserting none; scoped absence checks for heart, coupon, `input[type=number]` inside the product area), AC-006, UX-009 (box sizes, `aria-describedby` target text, computed cursor, Enter and Space), UX-001 at 1366x768, and UX-011 order at 360 and 1280 (gallery left of h1 at 1280; description section below and full width; buttons between price and short description)
  - [ ] `pnpm exec playwright test e2e/product-detail.spec.ts e2e/product-gallery.spec.ts e2e/product-description.spec.ts` still passes
  - [ ] `grep -nE "\bonClick\b|\bonKeyDown\b" src/components/product/ProductActions.tsx` prints nothing
- **do not touch**: `IconButton.tsx`, `RichText.tsx`, `ProductGallery.tsx`, `CollapsibleHtml.tsx`

### T-008 — Add loading skeleton and verify error and slow states
- **complexity**: low
- **ACs covered**: AC-018, AC-019, AC-020, AC-021, UX-007 (skeleton), UX-013
  - AC-018: `/product/mock-slow/` while the data source is still responding: the shell plus a product-shaped skeleton (container `aria-busy="true"`) is visible before the data arrives; when it arrives the skeleton is replaced by the product and none remains.
  - AC-019: `/product/mock-error/`: inside the shell the Thai error message and a button ลองอีกครั้ง; no stack trace, no internal error text, no partial product.
  - AC-020: activating ลองอีกครั้ง: a new request for the page is sent to the server; because the source still fails, the error state is shown again and the button works again.
  - AC-021: `/product/mock-malformed/`: the same error state as AC-019; the server log has a line with the product id and the field name; the page shows no part of the record.
  - UX-007 (skeleton): the gallery box, the placeholder box and the skeleton gallery block are square and within 2 px of each other in width and height, at 360 and 1280 px.
  - UX-013: `mock-slow` with `prefers-reduced-motion: reduce`: the skeleton has a gallery block, a title bar, a price bar, two 48 px button blocks and text bars; its `role="status"` text is `strings.loading`; computed `animation-name` is `none`.
- **design refs**: section 3 (error handling rows 018-021), section 4 (`ProductDetailSkeleton`)
- **ux refs**: S-01 "States", section 7 "Motion"
- **files touched**:
  - `src/components/product/ProductDetailSkeleton.tsx` (new): `aria-busy="true"` container, copying the shape of `src/components/catalogue/ProductGridSkeleton.tsx` (`max-w-[1280px] px-4 py-6 lg:px-8`, `bg-border` bars, `animate-pulse`, animation off under `motion-reduce`); a `<div role="status" className="sr-only">{strings.loading}</div>`; blocks: square gallery (same size classes as the gallery box), one thumbnail-row bar, 2-line title bar, price bar, two 48 px button blocks, 3 text-line bars, description heading bar; two columns from 1024 px
  - `src/app/product/[slug]/loading.tsx` (new): renders `ProductDetailSkeleton`
  - `e2e/product-states.spec.ts` (new)
- **depends on**: T-007
- **Definition of Done**:
  - [ ] `pnpm typecheck && pnpm build`
  - [ ] `pnpm exec playwright test e2e/product-states.spec.ts` passes, covering AC-018 (skeleton visible, then replaced, none left), AC-019 (no `mock upstream failure` text, no stack text, no product h1), AC-020 (count document requests after clicking ลองอีกครั้ง, error shown again, button usable again), AC-021 (same error block, no `MOCK-BAD` or `Malformed sample` on the page), UX-007 skeleton size match, UX-013 with `page.emulateMedia({ reducedMotion: "reduce" })`
  - [ ] `pnpm vitest run src/lib/woocommerce/mock/client.test.ts` passes (the server-log content of AC-021 is the `MappingError` message `product 9001: prices`, asserted there in T-002)
  - [ ] `pnpm exec playwright test e2e/product-detail.spec.ts` still passes
- **do not touch**: `src/app/error.tsx`, `ProductGridSkeleton.tsx`, mock files

### T-009 — Add responsive, network, accessibility and contrast specs
- **complexity**: low
- **ACs covered**: AC-024, AC-025, AC-026, AC-027, UX-006 (at 360), UX-014, UX-015
  - AC-024: at viewport 360x800, `/product/sample-003/` (120-character name) has `document.documentElement.scrollWidth` at most 360 and the name is fully visible inside the page width.
  - AC-025: at 360x800, `/product/sample-005/` (wide table and 1200 px image in the description) has `scrollWidth` at most 360; the description's own content may scroll sideways inside its container.
  - AC-026: with Playwright's host guard on, opening `/product/sample-005/` sends every request (document, scripts, fonts, images) to the app's own host and none to any other host.
  - AC-027: `/product/sample-001/` and `/product/sample-005/` each contain exactly one `<h1>`, and every control in the gallery, the "show more" control and the two action buttons has a non-empty Thai accessible name.
  - UX-014: `sample-002` and `sample-006`: token pairs (white on navy 4.5, navy on sky 4.5, sale on white 4.5, muted on white 4.5, navy border on white 3) each meet their threshold, computed from the rendered styles.
  - UX-015: `sample-003` and `sample-005` at 320x640: `scrollWidth` at most 320; the breadcrumb wraps without clipping the 120-character name.
- **design refs**: section 7 (AC-024 to AC-027), section 1 ("Wide content")
- **ux refs**: section 7, section 8 UX-014, UX-015
- **files touched**:
  - `e2e/product-responsive.spec.ts` (new): AC-024, AC-025, UX-015 (mobile viewports set with `test.use` or `page.setViewportSize`, not by project name)
  - `e2e/product-quality.spec.ts` (new): AC-026 (uses the `./fixtures` host guard and a request list like `e2e/network.spec.ts`), AC-027, UX-014
- **depends on**: T-008
- **Definition of Done**:
  - [ ] `pnpm typecheck && pnpm build`
  - [ ] `pnpm exec playwright test e2e/product-responsive.spec.ts e2e/product-quality.spec.ts` passes
  - [ ] If a spec fails because of a real product defect, the developer fixes only the named defect in the `src/components/product/**` file that owns it and lists it in the report; any fix needing a design decision is returned `BLOCKED`
  - [ ] `grep -nE "\bwaitForTimeout\b" e2e/product-responsive.spec.ts e2e/product-quality.spec.ts` prints nothing except one 1000 ms settle in the network test, if used
- **do not touch**: P-01 specs, mock files, `globals.css` tokens

### T-010 — Fix P-01 e2e specs for the new route and run the full suite
- **complexity**: low
- **ACs covered**: design 6 impact rows for `e2e/states-notfound.spec.ts` and `e2e/network.spec.ts`; AC-007 regression (cards now reach a real page); P-01 AC-021 (a 404 URL still gives the 404 page)
  - P-01 AC-021: a URL that matches no page shows the Thai 404 page with `noindex`.
- **design refs**: section 6 rows 7-9
- **files touched**:
  - `e2e/states-notfound.spec.ts` (edit): in the path list at line ~40 replace `"/product/sample-001/"` with `"/product/nope/"`
  - `e2e/network.spec.ts` (edit): update the comment at line ~10: the card links prefetch `/product/<slug>/` and those RSC requests may stay pending, so `networkidle` is not used; remove "P-02 not built". Keep the `waitUntil: "load"` plus 1000 ms strategy unless the full run shows it flaky
- **depends on**: T-009
- **Definition of Done**:
  - [ ] `pnpm typecheck && pnpm build`
  - [ ] `pnpm test` passes
  - [ ] `pnpm exec playwright test e2e/states-notfound.spec.ts e2e/network.spec.ts` passes
  - [ ] `pnpm exec playwright test` (the full suite, both projects) passes with no failing or flaky spec; if a P-01 spec fails because it counted or selected something the new route changed, fix only that selector or assertion and list it in the report; if `next-server` was started by hand at any point it was stopped by PID (`lsof -ti :3100` then `kill <pid>`), never `kill %1`
  - [ ] `grep -nE "\bsample-001\b" e2e/states-notfound.spec.ts` prints nothing
- **do not touch**: `src/**`, the P-02 specs

## Amendments
none
