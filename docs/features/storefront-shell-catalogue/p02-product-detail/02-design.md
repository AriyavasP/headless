# Design: product detail page (P-02)

P-01 is built. This part adds one route, a few components and richer mock data. Reused (found in code): `getWooClient` (`src/lib/woocommerce/index.ts`), `WooClient.getProductBySlug` (`src/lib/woocommerce/client.ts`, already declared "used by P-02"), the mock client (`src/lib/woocommerce/mock/client.ts`), `mapProduct` (`mappers.ts`, already maps `brands`, `images`, `categories`, descriptions), `getPriceDisplay` (`src/lib/pricing.ts`), `PriceView` (`src/components/catalogue/PriceView.tsx`), `formatMoney`, `pageTitle` (`src/config/site.ts`), `strings` (`src/config/strings.ts`), `src/app/error.tsx`, `src/app/not-found.tsx`, `ProductGridSkeleton` pattern, Swiper import pattern of `AnnouncementBar.tsx` (`swiper/react`, `swiper/css`). Outline section 3 is kept as written.

## 1. Overview and options considered
| topic | chosen | rejected | reason |
|---|---|---|---|
| Rendering | dynamic server rendering, `export const dynamic = "force-dynamic"`, one cached lookup shared by `generateMetadata` and the page (same as `src/app/product-category/[slug]/page.tsx`) | static generation with `generateStaticParams` | same reasoning as P-01; staging data is live |
| Gallery | client component with Swiper React (no loop, no autoplay, no extra Swiper modules), own prev/next buttons and thumbnail buttons driving the instance | Swiper `Navigation`/`Thumbs` modules; CSS scroll-snap without Swiper | Swiper is in the stack; custom buttons keep Thai accessible names and `aria-current`, as in `AnnouncementBar.tsx` |
| Gallery state | `activeIndex` kept in React state from Swiper's `onSlideChange`; disabled flags derived from it | reading Swiper's `isBeginning`/`isEnd` | one source of truth that renders on the server with index 0 |
| "Show more" | server decides `collapsible` with pure `needsShowMore(html)`; a small client component toggles a collapsed clamp (`max-height` of 4 lines, `overflow: hidden`) | measuring overflow in the browser; `<details>` | a threshold is testable in Vitest and is identical on server and client (no hydration flash); measuring depends on fonts and width |
| Description "tab" | one `<section>` headed รายละเอียดสินค้า, no tab widget | `role=tablist` with one tab | outline said "tab", but with a single panel a tab adds a control and no value (requirements assumption 2) |
| Product HTML | one server component `RichText` is the only `dangerouslySetInnerHTML` in the repo, applied to `shortDescription` and `description` only | sanitiser library; rendering through a parser | owner decision: trusted content, no new dependency (threat model) |
| Wide content in description | `RichText` container: `max-w-full`, `[&_img]:max-w-full [&_img]:h-auto`, `[overflow-wrap:anywhere]`; when the HTML contains a table the container becomes a focusable `overflow-x-auto` group labelled `tableLabel`, with `[&_table]:[overflow-wrap:normal]` | rewriting the HTML | contains markup we do not control without touching it |
| Disabled actions | `<button type="button" aria-disabled="true">`, no handler, same pattern as `src/components/shell/IconButton.tsx` | `disabled` attribute | outline "inert controls": consistent treatment, stays focusable and announced |
| Test hooks for states | mock-only slugs `mock-slow`, `mock-error`, `mock-malformed` inside `getProductBySlug` | env flags; test-only routes | same convention as P-01 section 1 |
| Image element | plain `<img>` with `width`/`height`/`loading` | `next/image` | same reason as P-01 (SVG mocks, unknown Woo host) |

## 2. Data model
No database, no new types: `Product`, `Image`, `Brand`, `Category` already exist in `src/lib/woocommerce/types.ts`; the comments "rendered only by P-02" on `shortDescription`/`description` stay true. No mapper change (`mapProduct` already maps every field this page needs).

**Mock changes** (`src/lib/woocommerce/mock/fixtures.ts`, `mock/client.ts`):
- `buildProduct(position)` additionally sets, for every product except position 4: `brands: [{ id: 301, name: "แบรนด์ตัวอย่าง", slug: "sample-brand" }]`; `short_description: "<p>คำอธิบายสั้นของสินค้าตัวอย่าง</p>"`; `description: "<p>รายละเอียดสินค้าตัวอย่าง</p>"`.
- Position 1: `short_description` under 200 plain characters including `<strong>`; `description` = `<h3>วิธีใช้</h3><ul>` with 3 `<li>` `</ul><p>…</p>`.
- Position 4: `brands` omitted, both descriptions `""`, `images: []` (already).
- Position 5: images `/mock/products/sample-005.svg` plus `sample-005-2.svg`, `-3`, `-4` (ids 1005, 2005, 3005, 4005, `alt: ""`); `short_description` of more than 200 plain characters (Thai text, two paragraphs and a list); `description` with a `<table>` of 8 columns of unbreakable text (e.g. 30 Latin characters per cell, no spaces) and `<img src="/mock/products/sample-005-2.svg" width="1200" height="1200" alt="">`.
- Position 6: `is_in_stock: false`.
- `getProductBySlug(slug)`: `mock-error` throws `WooError("mock upstream failure")`; `mock-malformed` calls `mapProduct(MALFORMED_PRODUCT)` (throws `MappingError`, id 9001); `mock-slow` waits 1500 ms (same constant `SLOW_DELAY_MS`) then returns the mapped position 1; otherwise exact match on `slug` (case-sensitive, as today), else `null`.
- `scripts/generate-mock-images.mjs`: also writes `sample-005-2.svg`, `-3`, `-4` (different hue per image, label `005-2` etc.); outputs committed.

New pure helper `src/lib/richtext.ts`:
```ts
plainTextLength(html: string): number   // strips /<[^>]*>/g, replaces &[a-z#0-9]+; with one space, collapses whitespace, trims, counts code points
needsShowMore(html: string): boolean    // plainTextLength(html) > SHORT_DESCRIPTION_COLLAPSE_AT
```
Used only to decide layout, never to sanitise. `src/config/site.ts` gains `export const SHORT_DESCRIPTION_COLLAPSE_AT = 200`.

Migration: none (no existing data; P-01 fixtures only gain fields, positions 1-4 keep every value P-01 tests assert: ids, names, prices, first image). Rollback: revert the commit.

## 3. API / service contract
No HTTP endpoint of ours. Route and client contract; all reads are idempotent GETs.

| route | behaviour | auth |
|---|---|---|
| `GET /product/{slug}/` | detail page; `trailingSlash: true` (already in `next.config.ts`) | public |

Page flow (`src/app/product/[slug]/page.tsx`): 1. `getProduct(slug)` = `cache((slug) => getWooClient().getProductBySlug(slug))`; 2. `null` means `notFound()`; 3. render `ProductDetail`. `generateMetadata`: product found, title `pageTitle(product.name, 1)`; not found, `pageTitle(strings.notFoundHeading, 1)`. `params` is awaited (async in this Next version, as in the category page).

Error handling per AC:
| AC | case | handling | internal error |
|---|---|---|---|
| 017 | slug with no exact match (`nope`, `SAMPLE-001`) | `getProductBySlug` returns `null`, `notFound()` renders `src/app/not-found.tsx`; Next adds `noindex` | none |
| 018 | slow source | `src/app/product/[slug]/loading.tsx` renders `ProductDetailSkeleton` | none |
| 019, 020 | `WooError` | thrown, caught by `src/app/error.tsx`; retry handler already does `router.refresh()` + `reset()` | `WooError` |
| 021 | `MappingError` | thrown from the client call, logged by Next on the server with the message `product 9001: prices` (id and field path, never payload); browser gets Next's generic message | `MappingError` |
| 022, 023 | missing images / brand / descriptions | not errors: components omit the part (section 4) | none |

Slug is exact-matched in a list lookup; it is never interpolated into a path or query by our code (the later Woo client will encode it).

## 4. UI contract
Copy comes from `src/config/strings.ts`; layout and wording beyond the names fixed by the ACs are `ux`'s (`02b-ux.md` will win on what is shown).

New strings: `addToCart` "หยิบใส่ตะกร้า", `buyNow` "ซื้อเลย", `outOfStock` "สินค้าหมด", `breadcrumbLabel` "เส้นทางนำทาง", `homeCrumb` "หน้าแรก", `skuLabel` "รหัสสินค้า", `categoriesLabel` "หมวดหมู่", `brandLabel` "แบรนด์", `descriptionHeading` "รายละเอียดสินค้า", `showMore` "ดูเพิ่มเติม", `showLess` "ดูน้อยลง", `galleryLabel` "แกลเลอรีภาพสินค้า", `galleryPrevious` "ภาพก่อนหน้า", `galleryNext` "ภาพถัดไป", function `thumbnailLabel(n, total)` returns `ภาพที่ n จาก total`.

| component / page | props in | events out | own state | new or existing (path) |
|---|---|---|---|---|
| product route | `params: Promise<{ slug }>` | | | (new) `src/app/product/[slug]/page.tsx` (+ `loading.tsx`) |
| `ProductDetail` (server) | `product` | | | (new) `src/components/product/ProductDetail.tsx`: breadcrumb, gallery, `<h1>`, `PriceView`, out-of-stock label, short description, `ProductActions`, details list (SKU, categories, brand), description section; page width `max-w-[1280px]`, as `ListingPage` |
| `Breadcrumb` (server) | `items: { label, href? }[]` | | | (new) `src/components/product/Breadcrumb.tsx`: `<nav aria-label>` + `<ol>`; last item has no link and `aria-current="page"`; items: หน้าแรก `/`, first category (`/product-category/{slug}/`) if any, product name |
| `ProductGallery` (client) | `images: Image[]`, `name` | next, previous, thumbnail click | `activeIndex` | (new) `src/components/product/ProductGallery.tsx`: region `role="group"` `aria-label={galleryLabel}`; slides `<img width=800 height=800>`; renders no thumbnails or arrows when `images.length <= 1`; `images.length === 0` renders one `/mock/placeholder.svg` (same const as `ProductCard.tsx`) with `alt=""`, same square box; first image `loading="eager"`, others `lazy`; thumbnail `aria-current="true"` on the active one only; prev disabled at index 0, next disabled at the last (`disabled` attribute on these two) |
| `CollapsibleHtml` (client) | `html`, `id` | toggle | `expanded: boolean` (starts false) | (new) `src/components/product/CollapsibleHtml.tsx`: wraps `RichText`; button `aria-expanded`, `aria-controls={id}`, label `showMore`/`showLess`; collapsed class gives max-height 4 lines + `overflow-hidden` |
| `RichText` (server) | `html`, `className?` | | | (new) `src/components/product/RichText.tsx`: sole `dangerouslySetInnerHTML` use; wide-content classes of section 1. Imported by `CollapsibleHtml` (a client file importing a server component is not allowed), so `RichText` is a plain function component with no server-only API and works in both |
| `ProductActions` | | | | (new) `src/components/product/ProductActions.tsx`: two inert buttons `addToCart` (navy pill) and `buyNow` (sky pill), `aria-disabled="true"` |
| `ProductDetailSkeleton` | | | | (new) `src/components/product/ProductDetailSkeleton.tsx` (`aria-busy="true"`, `aria-label={strings.loading}`) |
| `PriceView` | `product` | | | existing, reused unchanged (size tweaks, if `ux` wants larger type on this page, by a `className` prop added in P-02) |
| `error.tsx`, `not-found.tsx` | | | | existing, unchanged |

Short description rule: `shortDescription.trim() === ""` renders nothing; `needsShowMore` true renders `CollapsibleHtml`, else `RichText` and no button. Description section renders only when `description.trim() !== ""`. SKU row only when `sku !== ""`; categories row only when the list is non-empty; brand row only when `brand !== null` (plain text, no link). `inStock === false` renders the label `outOfStock` after the price; the action buttons are the same either way.

Screen states (`/product/{slug}/`):
| state | triggered when |
|---|---|
| loading | `loading.tsx` while `getProductBySlug` is pending (AC-018) |
| empty | not applicable: a missing product is 404 (AC-017); absent parts are omitted (AC-022, AC-023) |
| error | `WooError` or `MappingError` thrown (AC-019, AC-021) |
| no permission | not applicable, public |
| 404 (extra) | `getProductBySlug` returns `null` (AC-017) |

- Routing: `/product/{slug}/`, no query parameters used (unknown ones are ignored).
- Metadata: `generateMetadata` as in section 3.
- Shared state: none; `activeIndex` and `expanded` are local and reset on navigation.
- Validation shared with server: none (no inputs).
- Tokens: only `@theme` tokens (`bg-border`, `rounded-card`, `text-navy`, `text-sale`, `bg-sky`, `bg-page`, `text-muted`), never raw palette colours.

## 5. Sequence (mermaid)
not applicable (single read path: route, client, mapper, render).

## 6. Impact on existing code
| existing file / module | change needed | breaking? |
|---|---|---|
| `src/lib/woocommerce/mock/fixtures.ts` | richer fixtures (section 2) | no: positions 1-4 values asserted by P-01 are unchanged |
| `src/lib/woocommerce/mock/client.ts` | `getProductBySlug` mock-only slugs | no |
| `src/lib/woocommerce/mock/client.test.ts` | cases for the three mock slugs and exact-match lookup | no |
| `scripts/generate-mock-images.mjs`, `public/mock/products/` | 3 extra SVGs for `sample-005` | no |
| `src/config/strings.ts`, `src/config/site.ts` | new strings, `SHORT_DESCRIPTION_COLLAPSE_AT` | no |
| `e2e/states-notfound.spec.ts` | line 40 lists `/product/sample-001/` as a 404 URL (valid only until P-02): replace with `/product/nope/` | **yes, the old assertion fails once the route exists** |
| `e2e/network.spec.ts` | comment about card links prefetching `/product/<slug>/` with P-02 "not built": update the comment; re-run, the wait strategy may need review because prefetches now resolve | no |
| other P-01 e2e specs | `main a[href^='/product/']` selectors stay valid (the detail page is a different route); run the whole suite | no |
| `docs/.../p01-shell-listing/01-requirements.md` AC-021 | its example `/product/sample-001/ (until P-02)` is superseded; leave the document as built, `tech-lead-plan` adds the test change above | no |
| `.agent/project.md` | folder layout line gains `src/components/product` (orchestrator step at retro) | no |
| new | `src/app/product/[slug]/page.tsx`, `loading.tsx`; `src/components/product/{ProductDetail,Breadcrumb,ProductGallery,CollapsibleHtml,RichText,ProductActions,ProductDetailSkeleton}.tsx`; `src/lib/richtext.ts`, `src/lib/richtext.test.ts`; `e2e/product-*.spec.ts` | n/a |

Package changes: none (Swiper and every other library are already installed).

Tests: Vitest for `richtext.ts` (boundary 200 vs 201 characters, tags and entities not counted, empty string) and mock client lookups; Playwright for everything rendered, using the P-01 host-guard fixture (`e2e/fixtures.ts`). Measured values (collapsed height vs content height, `scrollWidth`) are read from the DOM; none is a calibrated threshold, so no `(to calibrate)` AC.

## 7. Traceability
| AC ID | covered by |
|-------|------------|
| AC-001 | `page.tsx` `generateMetadata`, `ProductDetail` `<h1>`, `PriceView` + `getPriceDisplay`, fixture `sample-002` |
| AC-002 | `PriceView` single branch, fixture `sample-001` |
| AC-003 | `Breadcrumb`, `ProductDetail` items |
| AC-004 | `ProductDetail` details list, fixtures `brands`, `sku` |
| AC-005 | `ProductActions`; absence of heart, coupon and quantity (not built) |
| AC-006 | `ProductDetail` out-of-stock label, `ProductActions`, fixture `sample-006` |
| AC-007 | `ProductCard` link (existing) + the new route |
| AC-008, AC-009, AC-010 | `ProductGallery`, fixture `sample-005` |
| AC-011 | `ProductGallery` single-image branch |
| AC-012 | `RichText`, `needsShowMore` false, fixture `sample-001` |
| AC-013, AC-014, AC-015 | `needsShowMore` + `CollapsibleHtml`, fixture `sample-005` |
| AC-016 | description `<section>` + `RichText`, fixture `sample-001` |
| AC-017 | `getProductBySlug` null, `notFound()`, `src/app/not-found.tsx` |
| AC-018 | `product/[slug]/loading.tsx`, `ProductDetailSkeleton`, mock `mock-slow` |
| AC-019, AC-020 | `src/app/error.tsx`, mock `mock-error`, `WooError` |
| AC-021 | `MappingError`, mock `mock-malformed`, `error.tsx` |
| AC-022 | `ProductGallery` zero-image branch |
| AC-023 | omission rules in `ProductDetail`, fixture `sample-004` |
| AC-024 | `[overflow-wrap:anywhere]` and `min-w-0` on the title and its grid column |
| AC-025 | `RichText` wide-content classes |
| AC-026 | local SVG images, no external URL in fixtures or config, `e2e/fixtures.ts` host guard |
| AC-027 | single `<h1>` in `ProductDetail`, Thai `aria-label`s from `strings.ts` |

## 8. Threat model
Public read-only page, no personal data, no authentication, no stored user input. New entry point: `GET /product/{slug}/`.
| question | answer |
|---|---|
| New entry points | the route above; the only input is the path segment `slug` |
| Whose data flows | public catalogue only; no owner id exists, no IDOR surface |
| Stolen or replayed token | not applicable: no tokens, cookies or sessions |
| Substituted ids | `slug` is looked up by exact match and never concatenated into a query or path by our code; an unknown value gives 404 |
| Must never appear in a response, log or error | Woo keys (P-01 AC-030 still holds: no new env read); raw payloads and stack traces (AC-019, AC-021: only product id and field path are logged) |
| XSS (the main risk) | `shortDescription` and `description` are Woo HTML rendered unsanitised through `RichText` (`dangerouslySetInnerHTML`). **Accepted by owner decision (project.md "Decisions made", outline section 4): content is trusted because only the shop owner edits it; no sanitiser library.** Mitigations that cost nothing: it is the only use of raw HTML in the repo; the product name, SKU, brand, category names and image `alt`/`src` are always rendered through React escaping; `RichText` is applied to those two fields only. **Residual risk:** if any non-owner (a plugin, a second editor, imported supplier data) can write product content, a stored script runs for every visitor. This assumption must be re-confirmed when the staging/production connection is made. |
| Other STRIDE | spoofing, repudiation, elevation: no accounts. Tampering: the path segment is not written anywhere. Information disclosure: only public fields are mapped. Denial of service: one lookup per request, no unbounded loops; very long HTML is rendered once as is |
| New dependency | none |

## 9. Changes after GATE 1
- Fix batch 1 (R-03): the "Wide content in description" row now describes what `RichText.tsx` does (table-presence gives a focusable `overflow-x-auto` group container labelled `tableLabel`, `[&_table]:[overflow-wrap:normal]`) instead of `[&_table]:block [&_table]:overflow-x-auto`.
