# Tasks: apply-live-design

Conventions used in every task below:
- "DESIGN" = `docs/design/DESIGN.md`; "D4.1/4.2" = `02-design.md` sections. The requirements' section 6 defaults override DESIGN (money keeps 2 decimals; no wishlist button; static description section; no listing breadcrumb; 3 footer columns; bar 44 px at 360).
- **Full e2e** = `pnpm exec playwright test` (both projects: desktop runs every spec, mobile runs only `*.mobile.spec.ts`). 360 px checks go inside a desktop spec via `page.setViewportSize`. Stop any server by the `next-server` PID before re-running.
- New specs wait for the visible h1 after `goto` (`gotoProduct` in `e2e/fixtures.ts` or `getByRole("heading", { level: 1 })`), scope assertions to the element under test, hard-code the AC's values, and never quote `wc -l`.
- A task may update an existing test only when the value it checks is deliberately changed by DESIGN (requirements s1 table); it may not weaken or delete other tests.
- Parallel tasks: none. The chain is sequential because tasks share `globals.css`, `strings.ts` and the new spec files.

## Order
T-001 → T-002 → T-003 → T-004 → T-005 → T-006 → T-007 → T-008 → T-022 → T-009 → T-010 → T-011 → T-012 → T-013 → T-014 → T-015 → T-016 → T-017 → T-018 → T-019 → T-020 → T-021

## Coverage
| design element | where defined | created / edited by |
|---|---|---|
| `photos.json` manifest (32 entries) | design 2 | T-001 (new: `src/lib/woocommerce/mock/photos.json`) |
| `scripts/fetch-mock-photos.mjs` | design 2 "Script contract", 8 | T-001 (new) |
| `photos.test.ts` (AC-023) | design 6 | T-001 (new: `src/lib/woocommerce/mock/photos.test.ts`) |
| 32 photos in `public/mock/products/` | design 2 | T-001 (new, downloaded by hand once) |
| `photoUrl()` helper, fixtures paths, WIDE_DESCRIPTION image | design 2, 6 | T-002 (edit `fixtures.ts`; Grep: not present, new) |
| 33 old SVGs deleted; `generate-mock-images.mjs` keeps placeholder only | design 2, 6 | T-002 |
| `mock-photos.spec.ts` (AC-022, UX-005) | design 6 | T-002 (new) |
| colour tokens (6 changed, `body`, `link`, `sky-soft`), `--radius-media`, `--text-*` tokens, body 15/1.714, `container-page` utility | design 4.1, D s7 | T-003 (edit `globals.css`; `container-page` and `rounded-media` Grepped: **not in code**, new here) |
| `--text-card-title` (15 / 1.5) used by design 4.2 ProductCard but missing from design 4.1 list | DESIGN 2.3 table | T-003 (added from DESIGN 2.3; flagged, no design change needed) |
| three `next/font/google` fonts, `--font-sans/-head/-footer`, h1-h6 family and weight, remove Noto Looped | design 1, 4.1, 4.2 `layout.tsx` | T-004 |
| `design-tokens.spec.ts` (AC-001, 002 / 003 / 006, 030) | design 6 | T-004 (new) / T-010 (append) / T-018 (append) |
| `tokens.test.ts` new hexes and pairs (AC-004) | design 6 | T-003 |
| `resultsLine`, footer heading strings; remove `countLine` | design 4.2 `strings.ts`, 6 | T-005 (add) / T-010 (remove) |
| `AnnouncementBar.tsx` (AC-007) | design 4.2 | T-006 |
| `design-shell.spec.ts` (AC-007-013) | design 6 | T-006 (new) / T-007 / T-008 (append) |
| `Header.tsx`, `IconButton.tsx` (`hideBelowLg`, badge), `Logo.tsx`, `NavLink.tsx` (AC-008-010) | design 4.2 | T-007 |
| `MobileMenu.tsx`, `Footer.tsx` (AC-011 part, 012, 013) | design 4.2 | T-008 |
| `body` and `h1-h6` rules unlayered, beating utilities (gap A-01) | design 4.1, 4.2 | T-022 (edit `globals.css` into `@layer base`, `Footer.tsx` drops `!`, append to `design-tokens.spec.ts`) |
| `ProductCard.tsx`, `PriceView.tsx` (`size` prop) (AC-014, 015, UX-006) | design 4.2 | T-009 |
| `design-listing.spec.ts` (AC-014-017) | design 6 | T-009 (new) / T-010 / T-011 (append) |
| `ListingPage.tsx` (AC-003 listing part, AC-016) | design 4.2 | T-010 |
| `Pagination.tsx` (AC-017, UX-010) | design 4.2 | T-011 |
| `EmptyState.tsx`, `error.tsx`, `not-found.tsx` (AC-025-027) | design 4.2 | T-012 |
| `ProductGridSkeleton.tsx` (AC-024) | design 4.2 | T-013 |
| `ProductGallery.tsx`, `ProductDetail.tsx` (AC-018, 019, 021 part) | design 4.2 | T-014 |
| `design-product.spec.ts` (AC-018-021, 028) | design 6 | T-014 (new) / T-015 / T-016 / T-017 (append) |
| `ProductActions.tsx` (AC-020, UX-007) | design 4.2 | T-015 |
| `Breadcrumb.tsx`, `CollapsibleHtml.tsx`, `RichText.tsx` inner headings (AC-021, UX-008, AC-011 part) | design 4.2, 4.1 last sentence | T-016 |
| `ProductDetailSkeleton.tsx` (AC-028) | design 4.2 | T-017 |
| `--radius-card` removed; `style-rules.test.ts` (AC-005); AC-006, AC-030 | design 4.1, 6 | T-018 |
| hit-area and focus sweeps (AC-011, UX-001, UX-002, UX-010) | ux 8 | T-019 (new `design-hit-focus.spec.ts`) |
| contrast, layout shift, fonts-blocked sweeps (UX-003, UX-004, UX-009) | ux 8 | T-020 (new `design-quality.spec.ts`) |
| refresh `tests/qa*.spec.ts`, `tests/unit/`; full gates (AC-029) | design 6 | T-021 |
| `.agent/project.md` "Styling" line | design 6 (owner to edit) | not a task: owner edits (NOTE in report) |
| "existing" claims Grepped: `.on-navy` (found, `globals.css`), `rounded-pill` (found), `gotoProduct` (found, `e2e/fixtures.ts`), `IconButton` badge (found), `countLine` (found, `strings.ts`) | design 4.2, ux 5 | n/a |

## Details

### T-001 — Add photo manifest, download script and the real photos
- **complexity**: low
- **ACs covered**: AC-023 (and the data half of AC-022)
  - AC-023: Given the repository, when the manifest unit test runs, then every manifest entry names an existing file and a source URL on `https://1577shop.co.th/wp-content/uploads/`; no URL contains `/wp-json/`; no file in `public/mock/products/` is missing from the manifest; the test and the app make no network request.
  - AC-022 (data part): positions 1-3 and 5-30 each have a real raster photo (`image/jpeg`, `image/webp` or `image/png`); position 5 has 4 distinct photos; position 4 has none; each file is at most 200 KB, its longer side is 600-1200 px, and `public/mock/products/` holds at most 6 MB and no `.svg`.
  - UX-005 (data part): on cards at least 85 % of each photo stays visible (cover crop), so choose photos whose aspect ratio (width/height) is between 0.85 and 1.18.
- **design refs**: section 2 (manifest, script contract), section 8 (threat model)
- **files touched**:
  - `src/lib/woocommerce/mock/photos.json` (new; 32 entries `{ file, source }`: `sample-NNN.<ext>` for 1-3 and 5-30, plus `sample-005-2`, `-3`, `-4`)
  - `scripts/fetch-mock-photos.mjs` (new; built-in `fetch`, no dependency; contract in design 2: skips existing files without `--force`, refuses host other than `1577shop.co.th` or path not starting `/wp-content/uploads/`, requires status 200, `content-type` `image/*`, at most 200 KB, one line per file, exit 1 on failure)
  - `src/lib/woocommerce/mock/photos.test.ts` (new; relative imports, fs only, no network; also asserts each file is at most 200 KB, total at most 6 MB, no `.svg`, 32 entries, position 4 absent)
  - `public/mock/products/sample-001.<ext>` ... (new binaries, written by running the script once by hand)
- **depends on**: —
- **Definition of Done**:
  - [ ] `pnpm vitest run src/lib/woocommerce/mock/photos.test.ts`
  - [ ] `node scripts/fetch-mock-photos.mjs` run once by hand (exit 0); then run again (exit 0, nothing fetched)
  - [ ] `pnpm typecheck && pnpm build`
  - [ ] Grep proves the script and manifest contain no `/wp-json/`, and `src/` never imports `scripts/`
  - [ ] Source URLs were taken only from the public HTML of `https://1577shop.co.th/products/` pages 1-3 and one product page (img `src`/`srcset`); the developer lists the page URLs used in the commit message
- **do not touch**: `fixtures.ts`, the old SVGs (T-002), every component

### T-002 — Switch the mock catalogue to the photos and remove the SVGs
- **complexity**: low
- **ACs covered**: AC-022, UX-005
  - AC-022: Given the built app, when every `src` in the mock catalogue is requested, then positions 1-3 and 5-30 each return a real raster photo (`image/jpeg`, `image/webp` or `image/png`) from the app's own host with status 200; position 5 has 4 distinct photos; position 4 has none and still shows `placeholder.svg`; each file is at most 200 KB, its longer side is 600-1200 px, and `public/mock/products/` holds at most 6 MB and no `.svg`.
  - UX-005: Given the 29 mock photos at their card size, when the visible share of each photo is computed from its natural size (cover crop), then on cards at least 85 % of each photo stays visible, otherwise that card image uses contain on white; in the gallery the main image uses contain and the whole photo is visible.
  - AC-029 (this task's share): the existing gallery and detail specs stay green with `.svg` paths replaced by the new photo paths.
- **design refs**: section 2 (Fixtures, Files), section 6 rows `fixtures.ts`, `public/mock/products/`, `generate-mock-images.mjs`
- **files touched**:
  - `src/lib/woocommerce/mock/fixtures.ts` (edit: add `photoUrl(base: string): string` returning `/mock/products/<file>` where `file.startsWith(base + ".")` in `photos.json`, throws if missing; use it in `imagesFor` and for the `WIDE_DESCRIPTION` image; ids, alts `""`, counts unchanged)
  - `scripts/generate-mock-images.mjs` (edit: writes `public/mock/placeholder.svg` only)
  - `public/mock/products/*.svg` (delete all 33)
  - `e2e/product-gallery.spec.ts` (edit: `.svg` product URLs become the new files; `placeholder.svg` stays)
  - `e2e/mock-photos.spec.ts` (new: AC-022 requests every mock image through the page, checks status, `content-type`, `naturalWidth/Height` longer side 600-1200, 4 distinct photos on `sample-005`, `placeholder.svg` on `sample-004`; UX-005 visible share at card size)
- **depends on**: T-001
- **Definition of Done**:
  - [ ] `pnpm test && pnpm typecheck && pnpm build`
  - [ ] `pnpm exec playwright test e2e/mock-photos.spec.ts e2e/product-gallery.spec.ts`
  - [ ] Full e2e: `pnpm exec playwright test` passes
  - [ ] `ls public/mock/products | grep -c svg` prints `0`
  - [ ] If a photo fails the 85 % visible share, the developer swaps its source URL in `photos.json` and re-runs the script (no component change)
- **do not touch**: `photos.json` structure, any component, `globals.css`

### T-003 — Apply the colour, radius, type and container tokens
- **complexity**: low
- **ACs covered**: AC-001 (colour/size part), AC-004
  - AC-001: Given `/products/` loaded at 1280, when computed styles of `body` are read, then background `rgb(248, 250, 252)`, text colour `rgb(0, 30, 69)`, font-size `15px`, line-height 25.71 px (±0.1).
  - AC-004: Given the token file, when the unit test reads its hex values, then `navy #001e45`, `sale #c61010`, `sky #74cee2`, `page #f8fafc`, `border #e6e8eb`, `muted #666666`, `body #444444`, `link #001633` are present; contrast is at least 4.5 for white on navy, link on sky, body on page, sale on page, sale on white, muted on page, navy on page.
  - Existing P-01 AC-016 and P-02 AC-001: sale colour `rgb(192, 40, 30)` becomes `rgb(198, 16, 16)`.
- **design refs**: section 4.1, DESIGN s2.1, s2.3, s2.4, s7
- **files touched**:
  - `src/app/globals.css` (edit: apply DESIGN s7 colours; add `--color-body`, `--color-link`, `--color-sky-soft`, `--radius-media: 5px`; add `--text-xs 13px / 1.6`, `sm 14 / 1.6`, `base 15 / 1.714`, `card-title 15 / 1.5`, `md 16 / 1.6`, `title 26 / 1.4`, `price 24 / 1.4`, `price-lg 26 / 1.4` with `--text-*--line-height`; `body {font-size:15px; line-height:1.714}`; add `@utility container-page` = centred `max-width:1260px`, padding-inline 15px, 30px from `lg`; **keep** `--radius-card` and the old `--font-sans` until T-018 / T-004 so nothing breaks; keep the focus and reduced-motion blocks; every colour stays `#rrggbb`)
  - `src/app/tokens.test.ts` (edit: new hexes; add pairs white/navy, link/sky, body/page, sale/page, sale/white, muted/page, navy/page, all at least 4.5)
  - `e2e/listing-cards.spec.ts` (edit: `rgb(192, 40, 30)` becomes `rgb(198, 16, 16)`)
  - `e2e/product-detail.spec.ts` (edit: same colour change only; the 1216 width is changed in T-014)
- **depends on**: T-002
- **Definition of Done**:
  - [ ] `pnpm vitest run src/app/tokens.test.ts`
  - [ ] `pnpm typecheck && pnpm build`
  - [ ] Full e2e: `pnpm exec playwright test` passes. Body 15 px and the new colours move measurements everywhere: any spec failing only because of this token change is updated in this task and listed in the commit message
- **do not touch**: `layout.tsx`, any component, `--radius-card`

### T-004 — Load the three web fonts and set heading typography
- **complexity**: low
- **ACs covered**: AC-001 (font-family part), AC-002, UX-009 (font wiring)
  - AC-001: Given `/products/` loaded at 1280, when computed styles of `body` are read, then background `rgb(248, 250, 252)`, text colour `rgb(0, 30, 69)`, font-size `15px`, line-height 25.71 px (±0.1).
  - AC-002: Given `/products/` loaded at 1280, when computed font families are read, then body text family starts with `IBM Plex Sans Thai Looped`; the h1 and card titles start with `Noto Sans Thai`; footer column headings start with `Prompt`; `document.fonts.check` is true for IBM Plex 400 and 600, Noto 600 and Prompt 600; every font file is requested from the app's own host.
  - UX-009 (wiring): the three font requests blocked, `/products/` and `/product/sample-001/` at 320, the page is readable in the fallback font (checked in T-020).
- **design refs**: section 1 "Fonts", 4.1, 4.2 `layout.tsx`; DESIGN s2.2
- **files touched**:
  - `src/app/layout.tsx` (edit: `next/font/google` IBM Plex Sans Thai Looped weights 400 and 600, Noto Sans Thai variable, Prompt weight 600; `subsets: ["thai","latin"]`, `display: "swap"`; variables `--font-body-loaded`, `--font-head-loaded`, `--font-footer-loaded`; all three `.variable` on `<html>`; remove `Noto_Sans_Thai_Looped`; body `bg-page font-sans text-navy`; skip link and shell order unchanged)
  - `src/app/globals.css` (edit: `@theme` `--font-sans`, `--font-head`, `--font-footer` mapped to the `-loaded` variables per DESIGN s7; `h1..h6 {font-family:var(--font-head); font-weight:600; line-height:1.4}`)
  - `e2e/design-tokens.spec.ts` (new: AC-001, AC-002 with literal values; font files requested from the app host)
- **depends on**: T-003
- **Definition of Done**:
  - [ ] `pnpm typecheck && pnpm build` (if the build cannot reach Google, return BLOCKED: switching to `next/font/local` is a documented fallback needing the owner's woff2 files, see requirements s6 #5)
  - [ ] `pnpm exec playwright test e2e/design-tokens.spec.ts`
  - [ ] Full e2e: `pnpm exec playwright test` passes
  - [ ] Grep `noto-sans-thai-looped` in `src/` returns nothing
- **do not touch**: components, `--radius-card`

### T-005 — Add the results line and footer heading strings
- **complexity**: low
- **ACs covered**: AC-016 (copy), AC-012 (headings)
  - AC-016 (copy part): a results line reads `แสดง 12 จาก 30 รายการ`, `แสดง 6 จาก 30 รายการ` and `แสดง 5 จาก 5 รายการ`.
  - AC-012 (copy part): headings ช่องทางการติดต่อ, บริการลูกค้า, ติดตามโปรโมชั่นพิเศษ.
- **design refs**: section 4.2 `strings.ts`; ux 6
- **files touched**:
  - `src/config/strings.ts` (edit: add `footerContactHeading` "ช่องทางการติดต่อ", `footerServiceHeading` "บริการลูกค้า", `footerFollowHeading` "ติดตามโปรโมชั่นพิเศษ"; add `resultsLine(shown: number, total: number): string` returning `แสดง ${shown} จาก ${total} รายการ`, both numbers with thousands comma exactly like `countLine`; **keep `countLine` for now**)
  - `src/config/menu.test.ts` (edit: add a `resultsLine` describe with `(12,30)`, `(6,30)`, `(5,5)`, `(1234,1234)`; leave the `countLine` test)
- **depends on**: T-004
- **Definition of Done**:
  - [ ] `pnpm vitest run src/config/menu.test.ts`
  - [ ] `pnpm typecheck && pnpm build`
- **do not touch**: components, `countLine` (T-010 removes it)

### T-006 — Restyle the announcement bar
- **complexity**: low
- **ACs covered**: AC-007
  - AC-007: Given any page, bar visible, when the bar is measured at 1280, then at 360, then height 42 px at 1280 and 44 px at 360; fill `rgb(0, 30, 69)`; text white, 13 px, centred; previous / next / close hit areas at least 24 x 24 at 1280 and 44 x 44 at 360; focus ring on them is white.
- **design refs**: section 4.2 `AnnouncementBar.tsx`; DESIGN s3
- **files touched**:
  - `src/components/shell/AnnouncementBar.tsx` (edit: container `h-11 lg:h-[42px]` replaces `min-h-9`; text `text-xs`, centred; keep controls `h-11 w-11 lg:h-9 lg:w-9`, `.on-navy`, behaviour)
  - `e2e/design-shell.spec.ts` (new: AC-007 at 1280 and, via `setViewportSize`, at 360)
  - `e2e/shell-bar.spec.ts`, `e2e/shell-bar.mobile.spec.ts` (edit only if a value they check moved; P-01 UX-011 stays 44 x 44 at 360)
- **depends on**: T-005
- **Definition of Done**:
  - [ ] `pnpm typecheck && pnpm build`
  - [ ] `pnpm exec playwright test e2e/design-shell.spec.ts e2e/shell-bar.spec.ts e2e/shell-bar.mobile.spec.ts`
  - [ ] Full e2e: `pnpm exec playwright test` passes (shared shell region)
- **do not touch**: `Header.tsx`, `announcements.ts`

### T-007 — Restyle the header, icon buttons, logo and nav links
- **complexity**: low
- **ACs covered**: AC-008, AC-009, AC-010
  - AC-008: Given any page, when the header is measured at 360, then at 1280, then background transparent, bottom border width 0, box-shadow `none`; height 64 px at 360 and 70 px at 1280; the header is not sticky (its top stays above the viewport after scrolling 300 px).
  - AC-009: Given any page at 360, when the header is measured, then the menu control is left of the logo, the logo's centre is within 2 px of x=180, the search and wishlist controls are not displayed (not focusable), the account and cart controls are at the right; every visible header control is at least 44 x 44.
  - AC-010: Given any page at 1280, when the header is measured and the pointer rests on "สินค้าทั้งหมด", then order: logo, five nav links, then ค้นหา, บัญชีของฉัน, รายการโปรด, ตะกร้าสินค้า; nav links are 15 px, weight 600, Noto Sans Thai, colour navy; on hover the link has `text-decoration-line: underline` and colour stays `rgb(0, 30, 69)`; icon controls at least 40 x 40; the two count badges are 18 x 18, fill `rgb(116, 206, 226)`, text `rgb(0, 22, 51)`, 10 px, text `0`.
- **design refs**: section 4.2 `Header`, `IconButton`, `Logo`, `NavLink`; DESIGN s3 Header, Nav link; ux 5 "Hit area by padding", "Hover and press"
- **files touched**:
  - `src/components/shell/Header.tsx` (edit: no `border-b`/`bg-white`; wrapper `container-page`, `h-16 lg:h-[70px]`; below `lg` grid `grid-cols-[1fr_auto_1fr]` with menu left, logo centred, account and cart right; search and wishlist get `hideBelowLg`; desktop order per AC-010)
  - `src/components/shell/IconButton.tsx` (edit: optional `hideBelowLg?: boolean` adds `hidden lg:flex`; `h-11 w-11 lg:h-10 lg:w-10`; badge 18 px circle `bg-sky text-link` 10 px; stays inert with `aria-disabled`)
  - `src/components/shell/Logo.tsx` (edit: text wordmark `font-head`, 22 px, navy; file swap point unchanged)
  - `src/components/shell/NavLink.tsx` (edit: `text-base font-semibold font-head text-navy hover:underline underline-offset-4`; current page keeps `underline`)
  - `e2e/design-shell.spec.ts` (edit: append AC-008, 009, 010)
  - `e2e/shell-header.spec.ts` (edit only values that moved)
- **depends on**: T-006
- **Definition of Done**:
  - [ ] `pnpm typecheck && pnpm build`
  - [ ] `pnpm exec playwright test e2e/design-shell.spec.ts e2e/shell-header.spec.ts`
  - [ ] Full e2e: `pnpm exec playwright test` passes
- **do not touch**: `AnnouncementBar.tsx`, `MobileMenu.tsx`, `Footer.tsx`, `menu.ts`

### T-008 — Restyle the mobile menu and footer
- **complexity**: low
- **ACs covered**: AC-011 (menu rows and footer links), AC-012, AC-013
  - AC-011: Given `/products/` at 360, when the hit areas of nav links in the open mobile menu, footer links, "แสดงเพิ่ม", breadcrumb links and pagination links are measured, then each is at least 44 px high (menu rows at least 48 as in P-01 UX-008); at 1280 each is at least 24 x 24.
  - AC-012: Given any page at 1280, when the footer is measured, then no border, fill transparent; three columns side by side with headings ช่องทางการติดต่อ, บริการลูกค้า, ติดตามโปรโมชั่นพิเศษ in Prompt 600 16 px navy; links 14 px colour `rgb(68, 68, 68)`, underline on hover; a copyright row 14 px with a 1 px top rule `rgb(230, 232, 235)`; contact details, the 2 social links (new tab, `rel` as before) and the 3 legal links with their hrefs are all still present; no form control.
  - AC-013: Given any page at 360, when the footer is measured, then one column; the three groups are stacked in the order of AC-012 with 30 px between groups (±1).
- **design refs**: section 4.2 `MobileMenu.tsx`, `Footer.tsx`; DESIGN s3 Footer
- **files touched**:
  - `src/components/shell/MobileMenu.tsx` (edit: tokens only; rows keep `min-h-12`, drawer z 40, no radius or shadow)
  - `src/components/shell/Footer.tsx` (edit: no border or fill; `container-page`; `grid grid-cols-1 gap-[30px] lg:grid-cols-3`; headings `font-footer text-md text-navy` from `footerContactHeading`, `footerServiceHeading`, `footerFollowHeading`; contact column, service column (3 legal links, plain `<a>` as now), follow column (2 social icons, new tab, same `rel`); links `text-sm text-body hover:underline min-h-11 lg:min-h-6`; copyright row `text-sm text-body border-t border-border`; no 4th column, no form)
  - `e2e/design-shell.spec.ts` (edit: append AC-012, AC-013, and the menu/footer part of AC-011 with a 360 viewport)
  - `e2e/shell-footer.spec.ts`, `e2e/shell-footer.mobile.spec.ts`, `e2e/shell-menu.mobile.spec.ts` (edit only values that moved)
- **depends on**: T-007
- **Definition of Done**:
  - [ ] `pnpm typecheck && pnpm build`
  - [ ] `pnpm exec playwright test e2e/design-shell.spec.ts e2e/shell-footer.spec.ts e2e/shell-footer.mobile.spec.ts e2e/shell-menu.mobile.spec.ts`
  - [ ] Full e2e: `pnpm exec playwright test` passes
- **do not touch**: `Header.tsx`, `config/footer.ts` contents

### T-022 — Move the element defaults into `@layer base` so utilities can override them
- **complexity**: low
- **ACs covered**: foundation — design 4.1 (h1-h6 family/weight rule, `body` rule) and design 4.2 `Footer.tsx`; `needed by: T-009, T-012, T-014, T-016` (they set heading line-height, size or font through utilities). Protects AC-001, AC-012.
  - AC-012 (existing, must stay green): footer headings compute to Prompt, 16px, 600, rgb(0, 30, 69) with no `!` in the class.
  - Cause: `globals.css` has no `@layer`, so its plain `h1..h6` rule is unlayered and beats every Tailwind v4 layered utility (T-008 had to write `font-footer!`).
- **design refs**: section 4.1, section 4.2 `Footer.tsx`
- **files touched**:
  - `src/app/globals.css` (edit: wrap the `body { font-size: 15px; line-height: 1.714 }` rule and the `h1, h2, h3, h4, h5, h6 { font-family: var(--font-head); font-weight: 600; line-height: 1.4 }` rule in one `@layer base { ... }`; leave `:focus-visible`, `.on-navy`, the reduced-motion block and `@utility` blocks where they are)
  - `src/components/shell/Footer.tsx` (edit: line 8, `headingClass` `font-footer!` becomes `font-footer`)
  - `e2e/design-tokens.spec.ts` (edit: append one test)
- **depends on**: T-008
- **Definition of Done**:
  - [ ] `pnpm typecheck && pnpm build`
  - [ ] `pnpm exec playwright test e2e/design-tokens.spec.ts e2e/design-shell.spec.ts` — the appended test "utilities override the heading defaults" loads `/nothing/` and checks that (a) the footer h2s compute to a family starting with Prompt, 600 weight, with `Footer.tsx` having no `!` (also `grep -n '!' src/components/shell/Footer.tsx | grep -c headingClass` prints 0), and (b) a plain `h2` without utility classes still computes to the heading family ("IBM Plex Sans Thai Looped" or "Noto Sans Thai") weight 600 line-height 1.4 x its font size, so the defaults are kept
  - [ ] Grep proves `font-footer!` appears nowhere in `src/`
  - [ ] Full e2e: `pnpm exec playwright test` passes
- **do not touch**: `ProductCard.tsx` and every other component, `tokens.test.ts`, existing assertions in earlier specs (no weakening)

### T-009 — Restyle the product card and price view
- **complexity**: low
- **ACs covered**: AC-014, AC-015, UX-006
  - AC-014: Given `/products/` page 1 at 360, 768, 1024 and 1280, when the cards are measured, then columns 2, 3, 4, 4; a card has transparent background, border width 0, radius 0, box-shadow `none`; the image is square on white with radius 0; the title is centred, 15 px, weight 600, Noto, line-height 22.5 px, at most 2 lines (clamp) and every card title block reserves 2 lines so the price tops align in a row; row gap 30 px; column padding 7.5 px at 360 and 15 px at 1280; the 120-character name of position 3 stays in 2 lines, no card text overflows its card, and its link's accessible name still contains the whole name.
  - AC-015: Given `/products/` page 1, when the cards of positions 1 and 2 are read, then price block centred 10 px below the title; position 2: `฿990.00` weight 600, colour `rgb(198, 16, 16)`, 15 px, and `฿1,290.00` weight 400, colour `rgb(102, 102, 102)`, 15 px, line-through, 5 px apart; position 1: `฿1,790.00` weight 600 navy, once, no struck price; the hidden texts ราคาลดเหลือ / ราคาปกติ remain.
  - UX-006: Given the card of position 3 (120-character name) at 360 and 1280, when it is rendered and activated, then the title shows at most 2 lines, nothing overflows the card, the link's accessible name contains the whole name, and the product page shows the whole name in its h1 after 1 tap.
  - Existing P-01 UX-006 and AC-028 (`responsive.mobile.spec.ts`) change to the 2-line clamp (name selector updated; link name still whole).
- **design refs**: section 4.2 `ProductCard.tsx`, `PriceView.tsx`; DESIGN s3 Product card, Price
- **files touched**:
  - `src/components/catalogue/ProductCard.tsx` (edit: link `flex h-full flex-col`; image `aspect-square w-full bg-white object-cover`, no radius; title `font-head text-card-title font-semibold text-center line-clamp-2 min-h-[45px] [overflow-wrap:anywhere]` with `mt-[10px]`; price block `mt-[10px] text-center`; padding `px-[7.5px] lg:px-[15px]`; no border/background/shadow; placeholder constant and the P-01 AC-027 alt rule unchanged)
  - `src/components/catalogue/PriceView.tsx` (edit: `size?: "card" | "detail"` default `card`; sale `font-semibold text-sale`; old price `text-muted line-through` inside `<del>`; `gap-x-[5px]`; `justify-center` for card, left for detail; detail sale `text-price lg:text-price-lg`, old `text-[18px]`; sr-only texts and `formatMoney` unchanged)
  - `e2e/design-listing.spec.ts` (new: AC-014 at 360/768/1024/1280, AC-015, UX-006)
  - `e2e/listing-cards.spec.ts`, `e2e/responsive.mobile.spec.ts` (edit: values changed by DESIGN only; the 120-character name uses the new clamp selector)
  - `tests/unit/qa.card-alt.test.tsx` (edit only if an assertion broke)
- **depends on**: T-008
- **Definition of Done**:
  - [ ] `pnpm typecheck && pnpm build && pnpm test`
  - [ ] `pnpm exec playwright test e2e/design-listing.spec.ts e2e/listing-cards.spec.ts e2e/responsive.mobile.spec.ts`
  - [ ] Full e2e: `pnpm exec playwright test` passes
- **do not touch**: `ListingPage.tsx`, `Pagination.tsx`, `ProductDetail.tsx` (it picks up `size="detail"` in T-014)

### T-010 — Restyle the listing page header, results line and grid
- **complexity**: low
- **ACs covered**: AC-003 (listing), AC-016
  - AC-003: Given `/products/` at 360, then at 1280, when the left edge and width of the listing content are measured, then 360: content starts at x=15, width 330; 1280: starts at x=40, width 1200 (a 1260 px box centred, side padding 15 / 30).
  - AC-016: Given `/products/` page 1, `?page=3`, and `/product-category/product-health/` at 360 and 1280, when the page header is measured, then the h1 is centred, 26 px, weight 600, Noto, colour navy; the band above it has top padding 60 px at 360 and 80 px at 1280; a results line reads `แสดง 12 จาก 30 รายการ`, `แสดง 6 จาก 30 รายการ` and `แสดง 5 จาก 5 รายการ`, 14 px, colour `rgb(102, 102, 102)`.
- **design refs**: section 4.2 `ListingPage.tsx`, `strings.ts`, 6 row `menu.test.ts`
- **files touched**:
  - `src/components/catalogue/ListingPage.tsx` (edit: wrapper `container-page`; band `pt-[60px] lg:pt-20 pb-2.5 text-center`; h1 `text-title`; results line `text-sm text-muted` from `resultsLine(shown, total)` where `shown` = cards on the page; grid `grid-cols-2 gap-x-0 gap-y-[30px] md:grid-cols-3 lg:grid-cols-4`)
  - `src/config/strings.ts` (edit: delete `countLine`)
  - `src/config/menu.test.ts` (edit: delete the `countLine` describe and its import)
  - `e2e/design-listing.spec.ts` (edit: append AC-016)
  - `e2e/design-tokens.spec.ts` (edit: append AC-003 at 360 and 1280)
  - existing `e2e/listing-*.spec.ts` assertions on the old count line are updated (value changed by DESIGN)
- **depends on**: T-009
- **Definition of Done**:
  - [ ] `pnpm typecheck && pnpm build && pnpm test`
  - [ ] `pnpm exec playwright test e2e/design-listing.spec.ts e2e/design-tokens.spec.ts e2e/listing-cards.spec.ts e2e/listing-category.spec.ts e2e/listing-pagination.spec.ts`
  - [ ] Full e2e: `pnpm exec playwright test` passes
  - [ ] Grep `countLine` in `src/` and `e2e/` returns nothing
  - [ ] P-01 UX-004 re-run: h1 and first card image inside the first 800 px at 360 (existing spec stays green)
- **do not touch**: `ProductCard.tsx`, `Pagination.tsx`

### T-011 — Restyle the pagination
- **complexity**: low
- **ACs covered**: AC-017, UX-010
  - AC-017: Given `/products/` page 2 at 360 and 1280, when the pagination is measured, then items are pills 44 x 44 at 360 and 40 x 40 at 1280; the current page has fill navy, white text and `aria-current="page"`; other numbers have transparent fill, navy text and a 1 px border `rgb(230, 232, 235)`; ก่อนหน้า and ถัดไป are pills; all remain links with the hrefs of P-01 AC-017/018.
  - UX-010: Given `/products/` page 2 at 360, when the pagination is read, then the current page differs from the others by fill and by `aria-current`, not colour alone; ก่อนหน้า and ถัดไป are named by their text; the whole row fits in 330 px without horizontal scroll.
- **design refs**: section 4.2 `Pagination.tsx`; DESIGN s3 Button, pagination item
- **files touched**:
  - `src/components/catalogue/Pagination.tsx` (edit: items `inline-flex size-11 lg:size-10 rounded-pill items-center justify-center text-base`; current `bg-navy text-white` with `aria-current="page"`; others `border border-border text-navy`; prev/next `min-w-11 px-4`; hrefs and props `basePath`, `page`, `totalPages` unchanged)
  - `e2e/design-listing.spec.ts` (edit: append AC-017, UX-010)
  - `e2e/listing-pagination.spec.ts` (edit only values that moved)
- **depends on**: T-010
- **Definition of Done**:
  - [ ] `pnpm typecheck && pnpm build`
  - [ ] `pnpm exec playwright test e2e/design-listing.spec.ts e2e/listing-pagination.spec.ts`
  - [ ] Full e2e: `pnpm exec playwright test` passes
- **do not touch**: `ListingPage.tsx`, `pagination.ts`

### T-012 — Restyle empty, error and 404 states
- **complexity**: low (raised from mechanical by the owner at GATE 1)
- **ACs covered**: AC-025, AC-026, AC-027
  - AC-025: Given empty: `/product-category/coming-soon/`, then heading and message centred, heading 26 px 600 navy, one pill link with fill `rgb(0, 30, 69)`, white 15 px 600 text, height at least 50; copy unchanged.
  - AC-026: Given error: `/product-category/mock-error/`, then ลองอีกครั้ง activated, same heading and button style as AC-025; the button label, pending label, single request and no-error-text rules of P-01 AC-024/025, UX-012 still hold.
  - AC-027: Given no match: `/nothing/`, `/product/nope/`, `/products/?page=9`, the 404 content uses the style of AC-025 inside the restyled shell; `noindex` and the link to `/products/` stay.
- **design refs**: section 4.2 `EmptyState.tsx`, `error.tsx`, `not-found.tsx`; ux S-03
- **files touched**:
  - `src/components/catalogue/EmptyState.tsx` (edit)
  - `src/app/error.tsx` (edit)
  - `src/app/not-found.tsx` (edit)
  - `e2e/design-states.spec.ts` (new: AC-025, AC-026, AC-027 with literal values)
  - `e2e/states-empty.spec.ts`, `e2e/states-error.spec.ts`, `e2e/states-notfound.spec.ts` (edit only values that moved)
- **depends on**: T-011
- **Exact change**: in all three files (1) the outer wrapper class `max-w-[1280px] ...` (whatever width/padding classes are there) becomes `container-page`; (2) the h1 size class becomes `text-title`; (3) the button/link class (currently `mt-6 inline-flex min-h-11 items-center rounded-pill bg-navy px-6 font-bold text-white`, `error.tsx` also has `aria-disabled:cursor-default`) becomes `mt-6 inline-flex min-h-[50px] items-center justify-center px-5 text-base font-semibold rounded-pill bg-navy text-white`, keeping `aria-disabled:cursor-default` in `error.tsx`; (4) no other line, no logic, no copy, no pending/retry code is touched. Heading and message stay centred (`text-center` already present or added to the wrapper).
- **Definition of Done**:
  - [ ] `pnpm typecheck && pnpm build`
  - [ ] `pnpm exec playwright test e2e/design-states.spec.ts e2e/states-empty.spec.ts e2e/states-error.spec.ts e2e/states-notfound.spec.ts`
  - [ ] Full e2e: `pnpm exec playwright test` passes
- **do not touch**: `ProductGridSkeleton.tsx`, copy in `strings.ts`

### T-013 — Restyle the listing loading skeleton
- **complexity**: low
- **ACs covered**: AC-024
  - AC-024: Given loading: `/product-category/mock-slow/` before data arrives, at 360 and 1280, then the skeleton shows 12 square blocks with radius 0, fill `rgb(230, 232, 235)`, in the same grid, gutters and column counts as AC-014, a title bar 26 px high, `aria-busy="true"`; with reduced motion set nothing animates; the result replaces it with no layout shift of the h1 beyond 2 px.
- **design refs**: section 4.2 `ProductGridSkeleton.tsx`; ux S-01 states
- **files touched**:
  - `src/components/catalogue/ProductGridSkeleton.tsx` (edit: `container-page`, title bar `h-[26px]`, 12 square `aspect-square bg-border` blocks with no radius, same grid classes and cell padding as the listing; `aria-busy="true"`)
  - `e2e/design-states.spec.ts` (edit: append AC-024; wait for the h1 before the layout-shift check)
  - `e2e/states-loading.spec.ts` (edit only values that moved; `bg-border` count stays 12)
- **depends on**: T-012
- **Definition of Done**:
  - [ ] `pnpm typecheck && pnpm build`
  - [ ] `pnpm exec playwright test e2e/design-states.spec.ts e2e/states-loading.spec.ts`
  - [ ] Full e2e: `pnpm exec playwright test` passes (loading.tsx region)
- **do not touch**: `src/app/products/loading.tsx` and `src/app/product-category/[slug]/loading.tsx` unless they hold their own width classes

### T-014 — Restyle the product gallery and detail layout
- **complexity**: low
- **ACs covered**: AC-018, AC-019, AC-021 (meta rows and description section)
  - AC-018: Given `/product/sample-001/` at 360, then at 1280, when the gallery box is measured, then 360: 360 x 360, flush with both viewport edges, radius 0; 1280: 600 x 600, radius 5 px; no border, background white; at 1280 the info column starts right of the gallery with a gap of 30 px (±1) and is at most 570 px wide; gallery arrows and thumbnails of P-02 still work.
  - AC-019: Given `/product/sample-002/` at 360, then at 1280, when the title and price row are measured, then h1 26 px, weight 600, Noto, navy; sale `฿990.00` 600, `rgb(198, 16, 16)`, 24 px at 360 and 26 px at 1280; `฿1,290.00` 18 px, 400, `rgb(102, 102, 102)`, line-through, 5 px beside it; out-of-stock label of `/product/sample-006/` keeps its 1 px border and sits after the prices.
  - AC-021 (this task): meta labels weight 600, values 400, 15 px; the section heading รายละเอียดสินค้า is Prompt 600 16 px navy with 1 px rules `rgb(230, 232, 235)` above and below the section, the description body stays visible (no collapse).
  - Existing P-02 UX-011 changes: content width 1216 becomes 1200; at 1280 the buttons stack under the price. Existing P-02 gallery ACs: gallery box loses its border.
- **design refs**: section 4.2 `ProductGallery.tsx`, `ProductDetail.tsx`; DESIGN s3 Product page, s4 Product
- **files touched**:
  - `src/components/product/ProductGallery.tsx` (edit: box without `border` and `rounded-card`; `rounded-none lg:rounded-media`; wrapper `-mx-[15px] lg:mx-0`; background white; arrows and Swiper unchanged; main image uses contain so the whole photo shows)
  - `src/components/product/ProductDetail.tsx` (edit: `container-page`; grid `lg:grid-cols-[minmax(0,600px)_minmax(0,570px)] lg:gap-[30px]`; h1 `text-title`; `PriceView size="detail"`; out-of-stock pill unchanged; meta rows `text-base`, labels `font-semibold`; description section `border-y border-border py-[15px]`, heading `font-footer text-md text-navy`)
  - `e2e/design-product.spec.ts` (new: AC-018, AC-019, meta/description part of AC-021)
  - `e2e/product-detail.spec.ts` (edit: 1216 becomes 1200, button stacking at 1280, any other changed value)
  - `e2e/product-gallery.spec.ts`, `e2e/product-responsive.spec.ts` (edit only values that moved: no border, flush at 360, square within 2 px)
- **depends on**: T-013
- **Definition of Done**:
  - [ ] `pnpm typecheck && pnpm build`
  - [ ] `pnpm exec playwright test e2e/design-product.spec.ts e2e/product-detail.spec.ts e2e/product-gallery.spec.ts e2e/product-responsive.spec.ts`
  - [ ] Full e2e: `pnpm exec playwright test` passes
- **do not touch**: `ProductActions.tsx`, `Breadcrumb.tsx`, `CollapsibleHtml.tsx`, `RichText.tsx`

### T-015 — Restyle the product action buttons
- **complexity**: low
- **ACs covered**: AC-020, UX-007
  - AC-020: Given `/product/sample-001/` at 360, then at 1280, when the two buttons are measured, then หยิบใส่ตะกร้า and ซื้อเลย are stacked at both widths with 10 px between, equal width (330 at 360, the info column width at 1280, at most 570), height at least 50, radius 9999 px, 15 px weight 600; the first has fill `rgb(0, 30, 69)` and white text; the second has fill `rgb(116, 206, 226)` and text `rgb(0, 22, 51)`; both keep `aria-disabled="true"`, the purchaseUnavailable line and full opacity; there is no wishlist button.
  - UX-007: Given `sample-001` at 360 and at 1280, keyboard only, when Tab reaches both buttons and Enter and Space are pressed, then หยิบใส่ตะกร้า comes first in DOM order and on screen, ซื้อเลย below it, both at least 50 px high, same width, 10 px apart; each shows the focus ring; nothing changes; the unavailable line is visible, directly below, and referenced by `aria-describedby`; computed `cursor` is `default`.
- **design refs**: section 4.2 `ProductActions.tsx`; ux S-02, 5 "Hover and press"
- **files touched**:
  - `src/components/product/ProductActions.tsx` (edit: container `flex flex-col gap-[10px]`; both buttons `min-h-[50px] w-full text-base font-semibold rounded-pill`, drop `min-h-12` and `sm:flex-1`; second `bg-sky text-link`; keep note, `aria-describedby`, `aria-disabled`, `cursor-default`, no hover colour change)
  - `e2e/design-product.spec.ts` (edit: append AC-020, UX-007)
  - `e2e/product-actions.spec.ts` (edit: 50 px height, stacking at both widths, no wishlist beside them)
- **depends on**: T-014
- **Definition of Done**:
  - [ ] `pnpm typecheck && pnpm build`
  - [ ] `pnpm exec playwright test e2e/design-product.spec.ts e2e/product-actions.spec.ts`
  - [ ] Full e2e: `pnpm exec playwright test` passes
- **do not touch**: `ProductDetail.tsx`, `strings.ts`

### T-016 — Restyle breadcrumb, "แสดงเพิ่ม" and description headings
- **complexity**: low
- **ACs covered**: AC-021 (breadcrumb, inner headings), AC-011 (breadcrumb and "แสดงเพิ่ม"), UX-008
  - AC-021: Given `/product/sample-001/`, when info rows, description section and breadcrumb are measured, then meta labels weight 600, values 400, 15 px; the section heading รายละเอียดสินค้า is Prompt 600 16 px navy with 1 px rules `rgb(230, 232, 235)` above and below the section, the description body stays visible (no collapse); headings inside the description are 15 px (smaller than the section heading); the breadcrumb is left-aligned, 14 px, separators `rgb(102, 102, 102)`, links navy, current page muted.
  - AC-011: Given `/products/` at 360, when the hit areas of nav links in the open mobile menu, footer links, "แสดงเพิ่ม", breadcrumb links and pagination links are measured, then each is at least 44 px high (menu rows at least 48 as in P-01 UX-008); at 1280 each is at least 24 x 24.
  - UX-008: Given `sample-001` and `sample-005`, when the description is rendered, then a heading inside the description is 15 px, weight at least 600, with at least 15 px space above it, so it differs from body text by weight and space; `ul` keeps its markers and indent; the wide table is still a focusable scroll container.
  - Existing P-02 UX-012: inner headings stay smaller than the 16 px section heading.
- **design refs**: section 4.2 `Breadcrumb.tsx`, `CollapsibleHtml.tsx`, 4.1 last sentence (RichText); ux 8 UX-008
- **files touched**:
  - `src/components/product/Breadcrumb.tsx` (edit: `text-sm`; separators `border-muted`/muted colour `rgb(102, 102, 102)`; links `text-navy`; current page `text-muted`; left-aligned; keep `min-h-11 lg:min-h-6`)
  - `src/components/product/CollapsibleHtml.tsx` (edit: toggle `text-sm underline`, `min-h-11 lg:min-h-6` by padding; 4-line clamp unchanged)
  - `src/components/product/RichText.tsx` (edit: heading classes `the h1-h6 descendant text-lg font-bold` become `text-base font-semibold`, plus a 15 px top margin on h1-h6 (at least 15 px above; keep `[&>*+*]:mt-3` for other blocks); `ul`/`ol` markers, table container, `tabIndex` and `role` unchanged)
  - `e2e/design-product.spec.ts` (edit: append AC-021 breadcrumb and inner headings, the product part of AC-011, UX-008)
  - `e2e/product-description.spec.ts` (edit: heading size assertions that DESIGN changes)
- **depends on**: T-015
- **Definition of Done**:
  - [ ] `pnpm typecheck && pnpm build`
  - [ ] `pnpm exec playwright test e2e/design-product.spec.ts e2e/product-description.spec.ts e2e/product-quality.spec.ts`
  - [ ] Full e2e: `pnpm exec playwright test` passes
- **do not touch**: `ProductDetail.tsx`, `ProductGallery.tsx`, `globals.css`

### T-017 — Restyle the product loading skeleton
- **complexity**: low
- **ACs covered**: AC-028
  - AC-028: Given loading: `/product/sample-001/` before it is revealed, then the product skeleton uses the container of AC-003, a square gallery block with radius 0 at 360 and 5 px at 1280, fill `rgb(230, 232, 235)`, no border, `aria-busy="true"`.
  - Existing P-02 UX-013: skeleton button blocks 50 px (was 48), gallery block radius 5 px at 1280.
- **design refs**: section 4.2 `ProductDetailSkeleton.tsx`
- **files touched**:
  - `src/components/product/ProductDetailSkeleton.tsx` (edit: `container-page`; same two-column grid as `ProductDetail`; square gallery block `aspect-square rounded-none lg:rounded-media bg-border`, no border; button blocks `h-[50px] w-full rounded-pill bg-border`; `aria-busy="true"`)
  - `e2e/design-product.spec.ts` (edit: append AC-028)
  - `e2e/product-states.spec.ts` (edit: 50 px blocks, radius values; keep the `bg-border` count)
- **depends on**: T-016
- **Definition of Done**:
  - [ ] `pnpm typecheck && pnpm build`
  - [ ] `pnpm exec playwright test e2e/design-product.spec.ts e2e/product-states.spec.ts`
  - [ ] Full e2e: `pnpm exec playwright test` passes (loading.tsx region)
- **do not touch**: `ProductDetail.tsx`, `src/app/product/[slug]/loading.tsx` unless it holds its own width classes

### T-018 — Remove the old tokens, add the style scan, check type rules and 320 px
- **complexity**: low
- **ACs covered**: AC-005, AC-006, AC-030
  - AC-005: Given the source under `src/`, when a static scan test runs, then no `--radius-card`, `rounded-card`, `max-w-[1280px]`, `max-w-7xl`, `shadow-` or `letter-spacing`/`tracking-` class, `outline-none`, hex colour or raw palette colour appears in `src/components` or `src/app/*.tsx`.
  - AC-006: Given `/products/` and `/product/sample-001/` at 360, when computed styles of all visible text elements are read, then letter-spacing is `normal` everywhere; every non-heading element has line-height at least 1.5 times its font-size; h1-h6 have line-height exactly 1.4 times.
  - AC-030: at 320 x 640 `document.documentElement.scrollWidth` is at most 320 on `/products/`, `/product/sample-005/` (4 photos, wide table) and with the mobile menu open.
- **design refs**: section 4.1 (remove `--radius-card`), 6 row `style-rules.test.ts`, 7
- **files touched**:
  - `src/app/globals.css` (edit: delete `--radius-card`)
  - `src/app/style-rules.test.ts` (new: Vitest, `node:fs` walk with relative imports, scans `src/components/**` and `src/app/*.tsx`; the pattern for raw palette colours is a Tailwind colour-name regex such as `\b(bg|text|border|ring|fill|stroke)-(red|blue|gray|slate|zinc|neutral|stone|green|yellow|orange|amber|lime|emerald|teal|cyan|sky-\d|indigo|violet|purple|fuchsia|pink|rose)-\d`; `bg-sky`, `text-sky` tokens stay allowed)
  - `e2e/design-tokens.spec.ts` (edit: append AC-006 and AC-030)
  - any file under `src/components` or `src/app/*.tsx` the scan flags (edit: only to remove the flagged class; the developer lists each in the commit message; a flagged file whose fix needs a design choice returns BLOCKED)
- **depends on**: T-017
- **Definition of Done**:
  - [ ] `pnpm vitest run src/app/style-rules.test.ts`
  - [ ] `pnpm test && pnpm typecheck && pnpm build`
  - [ ] `pnpm exec playwright test e2e/design-tokens.spec.ts`
  - [ ] Full e2e: `pnpm exec playwright test` passes
  - [ ] Grep `rounded-card|radius-card` in `src/` returns nothing
- **do not touch**: tokens other than `--radius-card`, `tokens.test.ts`

### T-019 — Add the hit-area and focus sweeps
- **complexity**: low
- **ACs covered**: AC-011, UX-001, UX-002, UX-010
  - AC-011: Given `/products/` at 360, when the hit areas of nav links in the open mobile menu, footer links, "แสดงเพิ่ม", breadcrumb links and pagination links are measured, then each is at least 44 px high (menu rows at least 48 as in P-01 UX-008); at 1280 each is at least 24 x 24.
  - UX-001: Given `/products/`, `/product/sample-005/` and the mobile menu open at 360; `/products/` at 1280, when every visible `a`, `button` and `[role=button]` outside running text is measured, then at 360 each box is at least 44 px high and 44 px wide (text links: at least 44 high); at 1280 at least 24 x 24; no two targets' boxes overlap.
  - UX-002: Given `/products/` at 360 and 1280, keyboard only, when Tab reaches card 1, then card 2, and the footer links, then each focus ring is at least 2 px, at least 3:1 against what is behind it (page, white photo backing, navy bar uses white), fully inside the viewport, and the rings of neighbouring cards do not overlap.
  - UX-010: see T-011 (kept passing).
- **design refs**: ux 5 "Hit area by padding", 7, 8
- **files touched**:
  - `e2e/design-hit-focus.spec.ts` (new; 360 checks run inside a desktop spec via `setViewportSize`)
  - fixes only to the component classes a sweep finds too small or overlapping (`IconButton`, `NavLink`, `Footer`, `Pagination`, `Breadcrumb`, `CollapsibleHtml`, `MobileMenu`); the developer lists them in the commit message and stops with BLOCKED if more than 5 files need a fix
- **depends on**: T-018
- **Definition of Done**:
  - [ ] `pnpm typecheck && pnpm build`
  - [ ] `pnpm exec playwright test e2e/design-hit-focus.spec.ts`
  - [ ] Full e2e: `pnpm exec playwright test` passes
- **do not touch**: tests already updated by earlier tasks (no weakening)

### T-020 — Add the contrast, layout-shift and fonts-blocked sweeps
- **complexity**: high
- **ACs covered**: UX-003, UX-004, UX-009
  - UX-003: Given `/products/`, `/product/sample-002/`, `/product/sample-006/`, error and 404 pages at 360, when the computed colour of every visible text element is compared with its effective background, then every ratio is at least 4.5:1 (at least 3:1 for text of 24 px or more); the footer, results line, breadcrumb and struck price are included.
  - UX-004: Given `/products/` and `/product/sample-001/` at 360 with the network throttled to Fast 3G, when the page loads and photos arrive, then each card image box and the gallery box are square before the photo loads and do not change size after; layout shift score at most 0.02; the h1 moves at most 2 px.
  - UX-009: Given the three font requests blocked, `/products/` and `/product/sample-001/` at 320, when pages load, then the page is readable in the fallback font: `scrollWidth` at most 320, no card title, button label or heading is clipped (`scrollHeight` at most `clientHeight` where not clamped), and the h1 shifts at most 2 px when fonts later arrive.
- **design refs**: ux 7, 8; design 4.2 `layout.tsx`
- **files touched**:
  - `e2e/design-quality.spec.ts` (new; compute effective background by walking ancestors, use `PerformanceObserver` `layout-shift` and CDP throttling in the Chromium desktop project, `page.route` to abort the three font requests)
  - fixes only to the classes a sweep finds failing (list them in the commit message; stop with BLOCKED if more than 5 files need a fix, or if a fix needs a new token)
- **depends on**: T-019
- **Definition of Done**:
  - [ ] `pnpm typecheck && pnpm build`
  - [ ] `pnpm exec playwright test e2e/design-quality.spec.ts`
  - [ ] Full e2e: `pnpm exec playwright test` passes
- **do not touch**: `tokens.test.ts`, earlier specs (no weakening)

### T-021 — Refresh QA specs and run every gate
- **complexity**: low
- **ACs covered**: AC-029
  - AC-029: `pnpm test`, `pnpm typecheck`, `pnpm build` and the full `pnpm exec playwright test` (both projects) pass, with the tests in the table of requirements section 1 updated and no other existing test weakened or deleted; the network guard shows no request to another host.
- **design refs**: section 6 rows `tests/qa*.spec.ts`, `tests/unit/`
- **files touched**:
  - `tests/qa.spec.ts` (edit: refresh colour, `.svg`, border and width assertions that DESIGN changed)
  - `tests/qa.p02.spec.ts` (edit: same)
  - `tests/unit/qa.card-alt.test.tsx` (edit only if an assertion still fails)
- **depends on**: T-020
- **Definition of Done**:
  - [ ] `pnpm test && pnpm typecheck && pnpm build`
  - [ ] `pnpm exec playwright test` (full, both projects) passes
  - [ ] `pnpm build && pnpm exec next start -p 3100`, then `pnpm exec playwright test -c tests/playwright.qa.config.ts` and `pnpm exec playwright test -c tests/playwright.qa.p02.config.ts` pass; stop `next-server` by its PID afterwards
  - [ ] `pnpm exec vitest run -c tests/vitest.qa.config.ts` passes
  - [ ] the network guard test (`e2e/network.spec.ts`) stays in the full run
- **do not touch**: source files under `src/` (a failure that needs a source change returns a GAP for AMEND)

## Amendments
- A-01 (2026-12-01) — gap: unlayered `h1-h6`/`body` rules in `globals.css` beat Tailwind v4 utilities (T-008 needed `font-footer!`) — added T-022 (before T-009); no existing task edited; no AC changed
- A-02 (2026-12-01, recorded at GATE 2 for review R-02) — files edited outside a task's "files touched", each required by an AC in that task's DoD: T-009 `e2e/responsive.spec.ts` (price bottoms -> price tops, AC-014); T-014 `e2e/product-actions.spec.ts` (content width 1216 -> 1200); T-018 `Footer.tsx`, `ProductDetail.tsx`, `PriceView.tsx`, `IconButton.tsx`, `RichText.tsx` (AC-006 line-heights); T-019 `Logo.tsx`, `ProductCard.tsx` (AC-011 / UX-002). No AC changed.
