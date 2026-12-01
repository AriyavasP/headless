# Design: apply-live-design

Source of values: `docs/design/DESIGN.md` ("D s<n>"). This file adds the structure; where it restates a value, DESIGN wins. No route, data flow or mock structure changes.

## 1. Overview and options considered
| topic | chosen | rejected | reason |
|---|---|---|---|
| Fonts | `next/font/google` for IBM Plex Sans Thai Looped (400, 600), Noto Sans Thai (variable), Prompt (600); variables `--font-body-loaded`, `--font-head-loaded`, `--font-footer-loaded` on `<html>`; `@theme` maps `--font-sans`, `--font-head`, `--font-footer` (D s2.2) | `next/font/local` now; CSS `@import` from Google | OQ-7 default; self-hosted at build, so no browser request to Google (AC-002, P-01 AC-002); local is the documented fallback (OQ-5) |
| Page width | one `@utility container-page` in `globals.css` (1260 px box, 15 / 30 px padding) used by every page wrapper | repeat `mx-auto max-w-[1260px] px-[15px] lg:px-[30px]` in 8 files; a layout wrapper component | D s2.4 wants one definition; a utility keeps server/client components unchanged and lets AC-005 scan for the old literal |
| Type scale | `--text-*` theme tokens (`xs 13`, `sm 14`, `base 15`, `md 16`, `title 26`, `price 24`, `price-lg 26`) giving classes `text-xs`...`text-price-lg` | arbitrary `text-[15px]` everywhere | D s2.3; tokens are scannable |
| Photo source of truth | committed manifest `src/lib/woocommerce/mock/photos.json` (`file` + `source`) read by fixtures, the download script and a unit test | URLs hard-coded in the script; fixtures scanning the folder | one list drives all three; the test can prove file and manifest agree (AC-023) |
| Photo download | one-off Node script `scripts/fetch-mock-photos.mjs` (built-in `fetch`, no dependency), run by hand, output committed | download in `postinstall` or `pnpm dev`; a library | project rule: dev, build and tests never touch the live site; no new dependency |
| Photo formats | keep the source format (jpg/webp/png), no conversion | convert everything to one format (needs an image library) | no new dependency; `<img>` serves any raster |
| Old SVG generator | `scripts/generate-mock-images.mjs` reduced to writing `placeholder.svg` only | delete it; keep SVG product images | placeholder path must stay covered (position 4); product SVGs are replaced |
| Wishlist button, listing breadcrumb, accordion, 4th footer column | not built (requirements OQ 2, 3, 4, 6) | build per D s3 | inert or no content; defaults of the requirements |

## 2. Data model
No database. Mock data only.

**Manifest** `src/lib/woocommerce/mock/photos.json` (new, imported with `resolveJsonModule`, already on in `tsconfig.json`):
```
type PhotoEntry = { file: string; source: string }  // file e.g. "sample-001.jpg"; source an https URL
```
- 32 entries: `sample-NNN.<ext>` for positions 1-3 and 5-30 (29) plus `sample-005-2`, `-3`, `-4` (3). Position 4 has no entry on purpose.
- Source URLs are the public image URLs of distinct real products on `https://1577shop.co.th/wp-content/uploads/`, taken once from the public HTML of `/products/` pages 1-3 and one product page (img `src`/`srcset`), choosing the size with the longer side 600-1200 px and at most 200 KB. Never `/wp-json/`, never an API. Developer records the entries by hand; the owner may swap any URL later and re-run the script.

**Fixtures** `src/lib/woocommerce/mock/fixtures.ts` (existing): `imagesFor` and `WIDE_DESCRIPTION` build URLs with new helper `photoUrl(base: string): string` (returns `/mock/products/<file>` found by `file.startsWith(base + ".")`; throws if missing). Ids, alts (`""`), count (1 image, 4 for position 5, 0 for position 4) unchanged.

**Files:** `public/mock/products/*.svg` (all 33) deleted; the 32 photos added; `public/mock/placeholder.svg` stays.

**Script contract** `scripts/fetch-mock-photos.mjs`: `node scripts/fetch-mock-photos.mjs [--force]`. For each manifest entry: skip when the file exists and no `--force`; refuse a URL whose host is not `1577shop.co.th` or whose path does not start `/wp-content/uploads/`; fetch; require status 200, `content-type` `image/*`, and at most 200 KB; write the bytes; print one line per file; exit 1 on any failure (earlier files stay). Idempotent; offline with all files present exits 0 (nothing fetched).

Migration: none (static files). Rollback: `git revert` of the feature commit; the old SVGs return from history.

## 3. API / service contract
not applicable. No endpoint, action or public method changes. Only the CLI above is new. Not imported by `src`, never run by `pnpm dev|build|test`.

## 4. UI contract
Sections below give the structure; sizes come from the AC being cited. Classes name tokens only (AC-005).

### 4.1 `src/app/globals.css` (existing)
Apply D s7 exactly: colour tokens (change six, add `body`, `link`, `sky-soft`), `--radius-media: 5px`, remove `--radius-card`, fonts (`--font-sans`, `--font-head`, `--font-footer`), `--text-*` tokens with their line-heights (`--text-xs--line-height: 1.6`, `sm 1.6`, `base 1.714`, `md 1.6`, `title 1.4`, `price 1.4`, `price-lg 1.4`); `body {font-size:15px; line-height:1.714}`; `h1..h6 {font-family:var(--font-head); font-weight:600; line-height:1.4}`; add `@utility container-page`; keep focus and reduced-motion blocks. Keep each colour as `#rrggbb` (tokens.test shape). Product HTML inside `RichText` (`src/lib/richtext.ts` / `RichText.tsx`) headings set to 15 px (AC-021).

### 4.2 Components
| component (path, all existing) | change | props / events |
|---|---|---|
| `src/app/layout.tsx` | three `next/font/google` fonts; remove `Noto_Sans_Thai_Looped`; all three `.variable` on `<html>`; body `bg-page font-sans text-navy` | none new |
| `shell/AnnouncementBar.tsx` | `h-11 lg:h-[42px]`, `text-xs`, keep controls (`h-11 w-11`, `lg:h-9 lg:w-9`), keep `.on-navy` | none |
| `shell/Header.tsx` | drop `border-b`, `bg-white`; wrapper `container-page`, `h-16 lg:h-[70px]`; at 360 a 3-part row, logo centred (grid `grid-cols-[1fr_auto_1fr]`); nav and icons order as AC-010; search and wishlist `IconButton`s get `hideBelowLg` | none |
| `shell/IconButton.tsx` | new optional prop `hideBelowLg?: boolean` (adds `hidden lg:flex`); control `h-11 w-11 lg:h-10 lg:w-10`; badge 18 px circle, `bg-sky text-link`, 10 px | stays inert, `aria-disabled` |
| `shell/Logo.tsx` | text wordmark restyled (`font-head`, 22 px, navy); file swap point unchanged | none |
| `shell/NavLink.tsx` | `text-base font-semibold font-head text-navy hover:underline underline-offset-4`; current keeps `underline` | none |
| `shell/MobileMenu.tsx` | tokens only: rows keep `min-h-12`, drawer z 40, no border-radius/shadow | none |
| `shell/Footer.tsx` | no border or fill; `container-page`; grid `grid-cols-1 gap-[30px] lg:grid-cols-3`; headings `font-footer text-md text-navy` from new strings; contact column (name, address, phone, email), service column (3 legal links, plain `<a>` as now), follow column (2 social icons); links `text-sm text-body hover:underline`, `min-h-11 lg:min-h-6`; copyright row `text-sm text-body border-t border-border` | none |
| `catalogue/ProductCard.tsx` | link `flex h-full flex-col` only; image `aspect-square w-full bg-white object-cover`, no radius; title `font-head text-card-title font-semibold text-center line-clamp-2 min-h-[45px] [overflow-wrap:anywhere]` with `mt-[10px]`... price block `mt-[10px] text-center`; padding `px-[7.5px] lg:px-[15px]`; placeholder constant unchanged | none |
| `catalogue/PriceView.tsx` | add `size?: "card" \| "detail"` (default card); sale `font-semibold text-sale`, old `text-muted line-through` in `<del>`, `gap-x-[5px]`, `justify-center` on card, left on detail; detail sale `text-price lg:text-price-lg`, old `text-[18px]`; sr-only texts and `formatMoney` unchanged | `product`, `className`, `size` |
| `catalogue/ListingPage.tsx` | wrapper `container-page`; header band `pt-[60px] lg:pt-20 pb-2.5 text-center` with h1 `text-title`, results line `text-sm text-muted` from `resultsLine(shown, total)`; grid `grid-cols-2 gap-x-0 gap-y-[30px] md:grid-cols-3 lg:grid-cols-4` with cell padding from the card | none |
| `catalogue/Pagination.tsx` | items `inline-flex size-11 lg:size-10 rounded-pill items-center justify-center text-base`; current `bg-navy text-white`; others `border border-border text-navy`; prev/next pills `min-w-11 px-4` | `basePath`, `page`, `totalPages` |
| `catalogue/EmptyState.tsx`, `src/app/error.tsx`, `src/app/not-found.tsx` | `container-page`; h1 `text-title`; button `min-h-[50px] px-5 text-base font-semibold rounded-pill bg-navy text-white` (error button keeps its pending logic) | unchanged |
| `catalogue/ProductGridSkeleton.tsx` | `container-page`, title bar 26 px high, image block square `bg-border` with no radius, same grid as the listing | none |
| `product/ProductDetail.tsx` | `container-page`; grid `lg:grid-cols-[minmax(0,600px)_minmax(0,570px)] lg:gap-[30px]`; h1 `text-title`; price row uses `PriceView size="detail"`; out-of-stock pill unchanged; meta rows `text-base`, labels `font-semibold`; description section `border-y border-border py-[15px]`, heading `font-footer text-md text-navy` | none |
| `product/ProductGallery.tsx` | box: remove `border` and `rounded-card`; `rounded-none lg:rounded-media`; wrapper `-mx-[15px] lg:mx-0` for 360 full-bleed; arrows and Swiper unchanged | none |
| `product/ProductActions.tsx` | `flex flex-col gap-[10px]`; both buttons `min-h-[50px] w-full text-base font-semibold rounded-pill`; second `bg-sky text-link`; keep note and `aria-disabled` | none |
| `product/Breadcrumb.tsx` | `text-sm`; separators `border-muted`; links `text-navy`; keep `min-h-11 lg:min-h-6` | none |
| `product/CollapsibleHtml.tsx` | "แสดงเพิ่ม": `text-sm underline`, `min-h-11 lg:min-h-6` via padding; 4-line clamp unchanged | none |
| `product/ProductDetailSkeleton.tsx` | same container, square gallery block `lg:rounded-media`, `bg-border` | none |
| `src/config/strings.ts` | add `footerContactHeading` "ช่องทางการติดต่อ", `footerServiceHeading` "บริการลูกค้า", `footerFollowHeading` "ติดตามโปรโมชั่นพิเศษ"; add `resultsLine(shown, total)` returning `แสดง ${shown} จาก ${total} รายการ` (digits with thousands comma); remove `countLine` | copy only |

### 4.3 States (listing, product)
| state | triggered when |
|---|---|
| loading | `loading.tsx` streams: skeletons above (AC-024, AC-028) |
| empty | `listProducts` returns total 0 on page 1 (AC-025) |
| error | the data layer throws `WooError` / `MappingError`; `error.tsx` (AC-026) |
| no permission | not applicable: all pages are public |

Routing, URL parameters, shared state and validations are unchanged (`parsePageParam` in `src/lib/pagination.ts`).

## 5. Sequence (mermaid)
not applicable.

## 6. Impact on existing code
| file | change | breaking? |
|---|---|---|
| `src/app/globals.css`, `layout.tsx`, `error.tsx`, `not-found.tsx` | 4.1, 4.2 | tokens renamed: `rounded-card` and `--font-noto-sans-thai-looped` disappear; every user is edited here |
| all files listed in 4.2 | restyle | no behaviour change |
| `src/config/strings.ts`, `src/config/menu.test.ts` | `countLine` replaced by `resultsLine`; its test cases move to the new function | yes: tests |
| `src/lib/woocommerce/mock/fixtures.ts` | `photoUrl`, new `.ext` paths, WIDE_DESCRIPTION image | no |
| `src/lib/woocommerce/mock/photos.json` (new), `photos.test.ts` (new) | manifest and AC-023 test | no |
| `scripts/fetch-mock-photos.mjs` (new); `scripts/generate-mock-images.mjs` | download script; generator keeps only `placeholder.svg` | no |
| `public/mock/products/` | 33 SVGs out, 32 photos in | no |
| `src/app/tokens.test.ts` | new hexes, new pairs (AC-004) | yes: values |
| `src/app/style-rules.test.ts` (new) | AC-005 scan of `src/components` and `src/app/*.tsx` | no |
| `.agent/project.md` "Styling" (owner to edit) | replace `max-w-[1280px]` / `rounded-card` mention with `container-page` / `rounded-media` | doc |
| e2e, to update (section 1 of the requirements): `listing-cards`, `product-detail`, `product-gallery`, `product-actions`, `responsive.mobile`, `product-quality`; `product-states` keep `bg-border` count 12; check `shell-header`, `shell-menu.mobile`, `states-loading` for removed classes; refresh `tests/qa*.spec.ts`, `tests/unit/qa.card-alt.test.tsx` | values and paths | yes: tests |
| e2e, new: `design-tokens.spec.ts` (AC-001, 002, 003, 006, 030), `design-shell.spec.ts` (AC-007-013), `design-listing.spec.ts` (AC-014-017, 024-027), `design-product.spec.ts` (AC-018-021, 028), `mock-photos.spec.ts` (AC-022) | scoped assertions with literal values | no |

## 7. Traceability
| AC ID | covered by |
|---|---|
| AC-001, 002, 003 | `globals.css`, `layout.tsx`, `container-page`; `design-tokens.spec.ts` |
| AC-004 | `globals.css`; `tokens.test.ts` |
| AC-005 | `style-rules.test.ts` |
| AC-006 | `globals.css` body/headings, card and page classes; `design-tokens.spec.ts` |
| AC-007 | `AnnouncementBar.tsx` |
| AC-008, 009, 010 | `Header.tsx`, `IconButton.tsx`, `NavLink.tsx`, `Logo.tsx` |
| AC-011 | `MobileMenu.tsx`, `Footer.tsx`, `CollapsibleHtml.tsx`, `Breadcrumb.tsx`, `Pagination.tsx` |
| AC-012, 013 | `Footer.tsx`, `strings.ts` |
| AC-014, 015 | `ProductCard.tsx`, `PriceView.tsx`, `ListingPage.tsx` |
| AC-016 | `ListingPage.tsx`, `resultsLine` in `strings.ts` |
| AC-017 | `Pagination.tsx` |
| AC-018 | `ProductGallery.tsx`, `ProductDetail.tsx` |
| AC-019 | `ProductDetail.tsx`, `PriceView.tsx` |
| AC-020 | `ProductActions.tsx` |
| AC-021 | `ProductDetail.tsx`, `Breadcrumb.tsx`, `RichText.tsx` / `globals.css` |
| AC-022 | `photos.json`, `fixtures.ts`, `public/mock/products/`; `mock-photos.spec.ts` |
| AC-023 | `photos.json`, `fetch-mock-photos.mjs`; `photos.test.ts` |
| AC-024 | `ProductGridSkeleton.tsx` |
| AC-025 | `EmptyState.tsx` |
| AC-026 | `error.tsx` |
| AC-027 | `not-found.tsx`, `EmptyState.tsx` |
| AC-028 | `ProductDetailSkeleton.tsx` |
| AC-029 | whole suite; the updated tests of section 6 |
| AC-030 | `container-page`, card and gallery classes; `design-tokens.spec.ts` (320 px) |

## 8. Threat model
No sensitive data, no new entry point, no change to who sees what: every page is public and read-only. The only new moving part is the dev-only download script: it fetches a fixed manifest of HTTPS URLs and refuses any host other than `1577shop.co.th`, any path outside `/wp-content/uploads/`, any non-image response and any file over 200 KB, so a swapped URL cannot pull other content into the repo. It never runs in build, test or runtime, and sends no credentials. The photos are the owner's own. No new dependency (`next/font/google` is part of Next, fonts are self-hosted at build). Nothing sensitive in the manifest.

## 9. Changes after GATE 1
none
