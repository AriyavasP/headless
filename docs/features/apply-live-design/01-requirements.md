# Requirements: apply-live-design

## 1. Context and scope
- Problem solved: the built screens use an invented look. The owner wants them to match 1577shop.co.th, using the approved `docs/design/DESIGN.md` (binding; "DESIGN s<n>" below = its section), and wants real product photos instead of placeholder squares.
- In scope:
  - Restyle the shell (announcement bar, header, mobile menu, footer), `/products/`, `/product-category/{slug}/` (cards, page header, results line, pagination, loading / empty / error / 404 states) and `/product/{slug}/` (gallery, title, price, buttons, info rows, description section, breadcrumb, loading state).
  - Tokens, fonts and container width (DESIGN s2, s7).
  - Replace the mock catalogue's SVG images with the owner's real photos, downloaded once and committed.
- **Out of scope:** the home page and banners; filter sidebar, sort, load-more, coupon chip, mini-cart, cookie banner, payment logos, quick-add (OQ-8); a real logo file (OQ-6, text wordmark stays); wishlist, search, account, cart behaviour (stay inert); routes, data flow, mock catalogue structure (30 products, categories, prices, names, order); an accordion on the description (OQ-3 below); a breadcrumb on listings (OQ-4 below).
- Part of: standalone. Extends `docs/features/storefront-shell-catalogue/` (P-01, P-02). Every AC there keeps passing unless listed below.

**Existing tests and ACs that must be updated (DESIGN changes the value they check):**
| existing | what changes |
|---|---|
| P-01 AC-016 (`e2e/listing-cards.spec.ts`), P-02 AC-001 (`e2e/product-detail.spec.ts`) | sale colour `rgb(192, 40, 30)` becomes `rgb(198, 16, 16)` |
| P-01 UX-006 and AC-028 (`e2e/responsive.mobile.spec.ts`) | the 120-character name is no longer shown whole: 2-line clamp (DESIGN s3); the name selector changes; the card link's accessible name still holds the whole name |
| P-01 UX-014 (`src/app/tokens.test.ts`), P-02 UX-014 (`e2e/product-quality.spec.ts`) | token hexes change; pairs re-asserted; new pairs added |
| P-02 UX-011 (`e2e/product-detail.spec.ts`), `e2e/product-actions.spec.ts` | content width 1216 becomes 1200; buttons stack at every width (no wishlist beside them) |
| P-02 UX-012 | inner description headings must stay smaller than the 16 px section heading |
| P-02 gallery ACs (`e2e/product-gallery.spec.ts`) | image URLs `.svg` become the new photo files; gallery box loses its border |
| P-01 count line (`src/config/menu.test.ts` `countLine`) | replaced by the results line of AC-016 |
| P-01 UX-011 (`e2e/shell-bar.mobile.spec.ts`) | unchanged: bar controls stay at least 44 x 44 at 360 |
| `tests/qa*.spec.ts` and `tests/unit/` | refresh any colour, `.svg` or border assertion |

## 2. Users and permissions
| role | can | cannot |
|---|---|---|
| Visitor (anonymous) | view every restyled page | nothing here writes data |
| Developer | run `scripts/fetch-mock-photos.mjs` once | dev, build and tests never fetch from the live site |

## 3. User stories
### US-01 — Shared look: tokens, fonts, container
As a shopper I want every page to share one look so that the shop feels like 1577shop.co.th.

| AC ID | Given | When | Then |
|-------|-------|------|------|
| AC-001 | `/products/` loaded at 1280 | computed styles of `body` are read | background `rgb(248, 250, 252)`, text colour `rgb(0, 30, 69)`, font-size `15px`, line-height 25.71 px (±0.1) |
| AC-002 | `/products/` loaded at 1280 | computed font families are read | body text family starts with `IBM Plex Sans Thai Looped`; the h1 and card titles start with `Noto Sans Thai`; footer column headings start with `Prompt`; `document.fonts.check` is true for IBM Plex 400 and 600, Noto 600 and Prompt 600; every font file is requested from the app's own host |
| AC-003 | `/products/` at 360, then at 1280 | the left edge and width of the listing content are measured | 360: content starts at x=15, width 330; 1280: starts at x=40, width 1200 (a 1260 px box centred, side padding 15 / 30) |
| AC-004 | the token file | the unit test reads its hex values | `navy #001e45`, `sale #c61010`, `sky #74cee2`, `page #f8fafc`, `border #e6e8eb`, `muted #666666`, `body #444444`, `link #001633` are present; contrast is at least 4.5 for white on navy, link on sky, body on page, sale on page, sale on white, muted on page, navy on page |
| AC-005 | the source under `src/` | a static scan test runs | no `--radius-card`, `rounded-card`, `max-w-[1280px]`, `max-w-7xl`, `shadow-` or `letter-spacing`/`tracking-` class, `outline-none`, hex colour or raw palette colour appears in `src/components` or `src/app/*.tsx` |
| AC-006 | `/products/` and `/product/sample-001/` at 360 | computed styles of all visible text elements are read | letter-spacing is `normal` everywhere; every non-heading element has line-height at least 1.5 times its font-size; h1-h6 have line-height exactly 1.4 times |

### US-02 — Shell
As a shopper I want the bar, header and footer to look like the live site so that I recognise the shop.

| AC ID | Given | When | Then |
|-------|-------|------|------|
| AC-007 | any page, bar visible | the bar is measured at 1280, then at 360 | height 42 px at 1280 and 44 px at 360; fill `rgb(0, 30, 69)`; text white, 13 px, centred; previous / next / close hit areas at least 24 x 24 at 1280 and 44 x 44 at 360; focus ring on them is white |
| AC-008 | any page | the header is measured at 360, then at 1280 | background transparent, bottom border width 0, box-shadow `none`; height 64 px at 360 and 70 px at 1280; the header is not sticky (its top stays above the viewport after scrolling 300 px) |
| AC-009 | any page at 360 | the header is measured | the menu control is left of the logo, the logo's centre is within 2 px of x=180, the search and wishlist controls are not displayed (not focusable), the account and cart controls are at the right; every visible header control is at least 44 x 44 |
| AC-010 | any page at 1280 | the header is measured and the pointer rests on "สินค้าทั้งหมด" | order: logo, five nav links, then ค้นหา, บัญชีของฉัน, รายการโปรด, ตะกร้าสินค้า; nav links are 15 px, weight 600, Noto Sans Thai, colour navy; on hover the link has `text-decoration-line: underline` and colour stays `rgb(0, 30, 69)`; icon controls at least 40 x 40; the two count badges are 18 x 18, fill `rgb(116, 206, 226)`, text `rgb(0, 22, 51)`, 10 px, text `0` |
| AC-011 | `/products/` at 360 | the hit areas of nav links in the open mobile menu, footer links, "แสดงเพิ่ม", breadcrumb links and pagination links are measured | each is at least 44 px high (menu rows at least 48 as in P-01 UX-008); at 1280 each is at least 24 x 24 |
| AC-012 | any page at 1280 | the footer is measured | no border, fill transparent; three columns side by side with headings ช่องทางการติดต่อ, บริการลูกค้า, ติดตามโปรโมชั่นพิเศษ in Prompt 600 16 px navy; links 14 px colour `rgb(68, 68, 68)`, underline on hover; a copyright row 14 px with a 1 px top rule `rgb(230, 232, 235)`; contact details, the 2 social links (new tab, `rel` as before) and the 3 legal links with their hrefs are all still present; no form control |
| AC-013 | any page at 360 | the footer is measured | one column; the three groups are stacked in the order of AC-012 with 30 px between groups (±1) |

### US-03 — Listing and category
As a shopper I want the catalogue to look like the live site so that products, not boxes, catch my eye.

| AC ID | Given | When | Then |
|-------|-------|------|------|
| AC-014 | `/products/` page 1 at 360, 768, 1024 and 1280 | the cards are measured | columns 2, 3, 4, 4; a card has transparent background, border width 0, radius 0, box-shadow `none`; the image is square on white with radius 0; the title is centred, 15 px, weight 600, Noto, line-height 22.5 px, at most 2 lines (clamp) and every card title block reserves 2 lines so the price tops align in a row; row gap 30 px; column padding 7.5 px at 360 and 15 px at 1280; the 120-character name of position 3 stays in 2 lines, no card text overflows its card, and its link's accessible name still contains the whole name |
| AC-015 | `/products/` page 1 | the cards of positions 1 and 2 are read | price block centred 10 px below the title; position 2: `฿990.00` weight 600, colour `rgb(198, 16, 16)`, 15 px, and `฿1,290.00` weight 400, colour `rgb(102, 102, 102)`, 15 px, line-through, 5 px apart; position 1: `฿1,790.00` weight 600 navy, once, no struck price; the hidden texts ราคาลดเหลือ / ราคาปกติ remain |
| AC-016 | `/products/` page 1, `?page=3`, and `/product-category/product-health/` at 360 and 1280 | the page header is measured | the h1 is centred, 26 px, weight 600, Noto, colour navy; the band above it has top padding 60 px at 360 and 80 px at 1280; a results line reads `แสดง 12 จาก 30 รายการ`, `แสดง 6 จาก 30 รายการ` and `แสดง 5 จาก 5 รายการ`, 14 px, colour `rgb(102, 102, 102)` |
| AC-017 | `/products/` page 2 at 360 and 1280 | the pagination is measured | items are pills 44 x 44 at 360 and 40 x 40 at 1280; the current page has fill navy, white text and `aria-current="page"`; other numbers have transparent fill, navy text and a 1 px border `rgb(230, 232, 235)`; ก่อนหน้า and ถัดไป are pills; all remain links with the hrefs of P-01 AC-017/018 |

### US-04 — Product detail
As a shopper I want the product page to look like the live site so that I trust it and can read the details.

| AC ID | Given | When | Then |
|-------|-------|------|------|
| AC-018 | `/product/sample-001/` at 360, then at 1280 | the gallery box is measured | 360: 360 x 360, flush with both viewport edges, radius 0; 1280: 600 x 600, radius 5 px; no border, background white; at 1280 the info column starts right of the gallery with a gap of 30 px (±1) and is at most 570 px wide; gallery arrows and thumbnails of P-02 still work |
| AC-019 | `/product/sample-002/` at 360, then at 1280 | the title and price row are measured | h1 26 px, weight 600, Noto, navy; sale `฿990.00` 600, `rgb(198, 16, 16)`, 24 px at 360 and 26 px at 1280; `฿1,290.00` 18 px, 400, `rgb(102, 102, 102)`, line-through, 5 px beside it; out-of-stock label of `/product/sample-006/` keeps its 1 px border and sits after the prices |
| AC-020 | `/product/sample-001/` at 360, then at 1280 | the two buttons are measured | หยิบใส่ตะกร้า and ซื้อเลย are stacked at both widths with 10 px between, equal width (330 at 360, the info column width at 1280, at most 570), height at least 50, radius 9999 px, 15 px weight 600; the first has fill `rgb(0, 30, 69)` and white text; the second has fill `rgb(116, 206, 226)` and text `rgb(0, 22, 51)`; both keep `aria-disabled="true"`, the purchaseUnavailable line and full opacity; there is no wishlist button |
| AC-021 | `/product/sample-001/` | info rows, description section and breadcrumb are measured | meta labels weight 600, values 400, 15 px; the section heading รายละเอียดสินค้า is Prompt 600 16 px navy with 1 px rules `rgb(230, 232, 235)` above and below the section, the description body stays visible (no collapse); headings inside the description are 15 px (smaller than the section heading); the breadcrumb is left-aligned, 14 px, separators `rgb(102, 102, 102)`, links navy, current page muted |

### US-05 — Real product photos
As the owner I want the mock catalogue to show my real photos so that I can judge the look with real images.

| AC ID | Given | When | Then |
|-------|-------|------|------|
| AC-022 | the built app | every `src` in the mock catalogue is requested | positions 1-3 and 5-30 each return a real raster photo (`image/jpeg`, `image/webp` or `image/png`) from the app's own host with status 200; position 5 has 4 distinct photos; position 4 has none and still shows `placeholder.svg`; each file is at most 200 KB, its longer side is 600-1200 px, and `public/mock/products/` holds at most 6 MB and no `.svg` |
| AC-023 | the repository | the manifest unit test runs | every manifest entry names an existing file and a source URL on `https://1577shop.co.th/wp-content/uploads/` or `https://cdn.1577shop.co.th/wp-content/uploads/` (the owner's CDN; amended at GATE 2, F-05); no URL contains `/wp-json/`; no file in `public/mock/products/` is missing from the manifest; the test and the app make no network request |

## 4. Error / edge cases
No user-facing error path exists for US-01 (the failure is a build-time font fetch, OQ-5) and US-05 is covered by AC-023 (missing file or foreign URL fails the test).
| AC ID | situation | expected behaviour | HTTP/UI |
|-------|-----------|--------------------|---------|
| AC-024 | loading: `/product-category/mock-slow/` before data arrives, at 360 and 1280 | the skeleton shows 12 square blocks with radius 0, fill `rgb(230, 232, 235)`, in the same grid, gutters and column counts as AC-014, a title bar 26 px high, `aria-busy="true"`; with reduced motion set nothing animates; the result replaces it with no layout shift of the h1 beyond 2 px | loading UI |
| AC-025 | empty: `/product-category/coming-soon/` | heading and message centred, heading 26 px 600 navy, one pill link with fill `rgb(0, 30, 69)`, white 15 px 600 text, height at least 50; copy unchanged | empty UI |
| AC-026 | error: `/product-category/mock-error/`, then ลองอีกครั้ง activated | same heading and button style as AC-025; the button label, pending label, single request and no-error-text rules of P-01 AC-024/025, UX-012 still hold | error UI |
| AC-027 | no match: `/nothing/`, `/product/nope/`, `/products/?page=9` | the 404 content uses the style of AC-025 inside the restyled shell; `noindex` and the link to `/products/` stay | 404 UI |
| AC-028 | loading: `/product/sample-001/` before it is revealed | the product skeleton uses the container of AC-003, a square gallery block with radius 0 at 360 and 5 px at 1280, fill `rgb(230, 232, 235)`, no border, `aria-busy="true"` | loading UI |

## 5. Non-functional
| AC ID | type | measurable criterion |
|-------|------|----------------------|
| AC-029 | regression | `pnpm test`, `pnpm typecheck`, `pnpm build` and the full `pnpm exec playwright test` (both projects) pass, with the tests in the table of section 1 updated and no other existing test weakened or deleted; the network guard shows no request to another host |
| AC-030 | responsive | at 320 x 640 `document.documentElement.scrollWidth` is at most 320 on `/products/`, `/product/sample-005/` (4 photos, wide table) and with the mobile menu open |

## 6. Assumptions and open questions
| # | question | default if unanswered | impact if wrong |
|---|----------|----------------------|-----------------|
| 1 | DESIGN s3/s5 says money `฿1,290` without decimals, but its own live captures show `฿2,900.00`, and AC-004/AC-015/016 and `project.md` say 2 decimals | keep `฿1,290.00` (two decimals everywhere) | one `PriceView` change plus every price assertion |
| 2 | DESIGN s3 puts a wishlist round button beside add-to-cart; wishlist is inert and P-02 asserts there is none | not built; buttons stack full width (AC-020) | add a 50 px button and update one test |
| 3 | DESIGN s3 describes a collapsible accordion "คำอธิบาย"; P-02 owner decision is a static section "รายละเอียดสินค้า" | keep static section and heading, restyle only (AC-021) | a new behaviour AC plus copy change |
| 4 | DESIGN s4 lists a breadcrumb band on listings; none exists and P-01 UX-001 counts links in `main` | no listing breadcrumb; the h1 sits in the 60/80 px band | one more component and link count test |
| 5 | DESIGN s2.2 fonts need Google reachable at `pnpm build` (OQ-7) | `next/font/google`; if the build fails offline, switch to `next/font/local` with woff2 files in the repo | build fails on the VPS until switched |
| 6 | DESIGN lists a fourth footer column "1577 Infinite" and a 3-line short-description clamp; we have no content for the column, and the owner fixed 4 lines (P-02 UX-008) | omit the column (three columns); keep the 4-line clamp | a missing column; a 3-line clamp changes UX-008 |

Other assumptions (no question): the bar is 44 px below `lg` so its 44 px controls fit (DESIGN says 42); inert buttons keep full opacity because they carry an explanatory line; mock names, prices and categories do not change; the photos are the shop's own and are committed as-is.
