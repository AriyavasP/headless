# UX: apply-live-design

Restyle only: no new screen, route or flow. The binding look is `docs/design/DESIGN.md` ("D s<n>"). Where it and `01-requirements.md` disagree, the requirements' section 6 defaults stand (listed in section 9). Earlier UX files: P-01 = `storefront-shell-catalogue/p01-shell-listing/02b-ux.md`, P-02 = `.../p02-product-detail/02b-ux.md`.

## 1. Users and top tasks
| role | top tasks, most frequent first | context |
|---|---|---|
| Visitor | 1 scan the listing and open a product; 2 read a product (photos, price, details); 3 move between categories and pages; 4 recover from an error or empty page | Thai shopper, mostly phone at 360 px, occasional visit, no training |
| Developer | run the photo fetch script once | not a UI user |

## 2. Navigation and page inventory
Unchanged from P-01 and P-02: `/products/`, `/product-category/{slug}/`, `/product/{slug}/`, error, 404, loading states. Each top task starts where it did before; the one change in the path is that on 360 px the header shows only the menu, logo, account and cart (search and wishlist are hidden, D s3), so categories are reached through the menu exactly as P-01 UX-002.

## 3. Task flows
Flows F-01 to F-04 of the earlier parts keep their steps and budgets. This feature must not add a step; the restyle is checked against these budgets:

| flow | steps now (kept) | what the restyle could break |
|---|---|---|
| open a product from the listing | 1 tap on the card (P-01 UX-001, P-02 UX-002) | the clamped title hides part of a long name; the card stays one link |
| category by menu | 2 taps at 360, 1 click at 1280 (P-01 UX-002) | none |
| page 1 to page 3 | 1 click (P-01 UX-003) | pagination pills restyled; hrefs unchanged |
| view photo 4 of 4 | 1 tap on a thumbnail (P-02 UX-003) | gallery loses its border; arrows and thumbnails stay at least 44 px |
| failure recovery | 1 activation of ลองอีกครั้ง (P-01 UX-012) | the button restyle must keep the pending label |

Recovery: no input is entered anywhere in this feature, so nothing can be lost. If the three web fonts do not load, the page must stay usable (UX-009).

## 4. Screen specs
Every screen is modelled on its existing version in P-01 / P-02. Only what the restyle changes for the user is listed; sizes and colours are in the ACs and D s3.

### S-01 — `/products/` and `/product-category/{slug}/`
- Primary action: open a product (the whole card is one link). No button exists on a populated page.
- Information hierarchy: product photo first, centred title second, red sale price third; the h1 and the results line sit above in a 60 / 80 px band so the h1 reads before the grid.
- Layout: product grid, borderless, 2 / 3 / 4 columns (AC-014). The h1 and the first card image still fit in the first 800 px at 360 (P-01 UX-004, re-measured because of the new 60 px band and 44 px bar).
- Lists: order, page size 12, numbered pagination and its links are unchanged; the results line `แสดง N จาก M รายการ` counts the cards on this page, not a running total.
- States:
  | state | content | next action offered |
  | loading | square grey blocks in the grid shape, title bar | none needed; shell stays usable |
  | empty | centred heading, message, pill link | the link to `/products/` (copy unchanged) |
  | error | same layout, `role="alert"` | ลองอีกครั้ง |
  | no permission | not applicable, public | not applicable |
  | success | grid, results line, pagination | open a card or a page number |

### S-02 — `/product/{slug}/`
- Primary action: หยิบใส่ตะกร้า (navy, first). ซื้อเลย (sky) is second; both are inert (P-02 decision) and the line `ยังสั่งซื้อออนไลน์ไม่ได้ในตอนนี้` stays directly under them.
- Hierarchy: photo, title, price pair, buttons, short description, meta rows, description section. Differs from P-02 only in that the wishlist round button is not built and the buttons stack at 1280 too.
- Layout: single column at 360 with a full-bleed gallery; two columns from 1024 (gallery 600, info at most 570).
- States: loading = square grey gallery block plus title, price, two 50 px button blocks and text bars; empty = not applicable (a missing slug shows the 404 content, S-03); error = as S-01; no permission = not applicable; success = the page.

### S-03 — error, 404, empty (shared)
One pattern: centred h1, one sentence, one pill button at least 50 px high. Copy and behaviour unchanged.

### S-04 — shell (bar, header, mobile menu, footer)
Modelled on P-01. Changes the user can feel: the header has no border or fill and is not sticky (it scrolls away; the menu control is therefore only at the top of the page); the footer drops to three columns and loses its fill and border.

## 5. Interaction rules
All patterns are reused by name; none is redefined.
- **Retry button**, **Inert controls**, **Mobile menu**, **Announcement bar**, **Current page cue**, **Skip link**, **Loading (skeleton, not spinner)**, **Keyboard order** — P-01 section 5 (`src/app/error.tsx`, `src/components/shell/IconButton.tsx`, `MobileMenu.tsx`, `AnnouncementBar.tsx`, `NavLink.tsx`, `src/app/layout.tsx`, `src/components/catalogue/ProductGridSkeleton.tsx`). Their behaviour is unchanged; only tokens change.
- **Gallery** (arrows, thumbnails, `role="status"` announcement), **short-description clamp and ปุ่มแสดงเพิ่ม**, **description table container** — P-02 section 5 (`src/components/product/ProductGallery.tsx`, `CollapsibleHtml.tsx`, `RichText.tsx`).
- **Hit area by padding** (new, D s6.1; implemented in `IconButton.tsx`, `NavLink.tsx`, `Footer.tsx`, `Pagination.tsx`, `Breadcrumb.tsx`, `CollapsibleHtml.tsx`): visible size stays as the live site, the clickable box grows with padding to 44 px high below `lg`, 24 px from `lg`. Adjacent targets must not overlap.
- **Hover and press** (new, D s3): hover = underline (links) or opacity 0.9 (buttons); never a colour change to sky; nothing depends on hover to be understood on touch. Inert controls show no hover change (P-01 UX-010).
- **Forms, destructive actions, toasts, modals**: none in this feature.

## 6. Content and locale
- Thai, polite and promotional, as P-01 and P-02. Button names are kept: หยิบใส่ตะกร้า, ซื้อเลย, ลองอีกครั้ง, ถัดไป, ก่อนหน้า. No new action name.
- New copy, all in `src/config/strings.ts`: footer headings ช่องทางการติดต่อ, บริการลูกค้า, ติดตามโปรโมชั่นพิเศษ; results line `แสดง N จาก M รายการ` replaces `countLine`. No `ทำการ`, no stacked `มีความ…`, no `ท่าน`.
- Money keeps two decimals, `฿1,290.00` (open question 1). Dates are not shown on these screens.
- Thai text: IBM Plex Sans Thai Looped (body), Noto Sans Thai (headings, card titles), Prompt (footer headings and the description heading); line-height at least 1.5 on body text, exactly 1.4 on headings, no letter-spacing (AC-006). A card title is clamped to 2 lines with `overflow-wrap:anywhere`; the full name is the link's accessible name and is shown whole on the product page.
- Status words unchanged: มีสินค้า / สินค้าหมด / กำลังโหลด.

## 7. Accessibility (WCAG 2.2 AA)
- Contrast: pairs in D s2.1 hold (AC-004). Sky is never a text colour; white on sky is not used (the buy-now text is `#001633`).
- Focus: global 2 px navy ring, offset 2; white on the navy bar. With borderless cards, the ring must stay visible and unclipped (UX-002).
- Names: icon-only controls keep their Thai accessible names (P-01); the hidden texts ราคาลดเหลือ / ราคาปกติ stay.
- Colour never alone: sale price = red plus struck regular price plus hidden labels; out of stock = text plus border; current page in pagination = fill plus `aria-current`; error = text plus `role="alert"`.
- Targets: D s6.1 (UX-001). Motion: reduced-motion rule stays (P-01 UX-015). Layout holds at 320 (AC-030).

## 8. UX acceptance criteria
They cover what the ACs cannot: sweeps across all elements, real rendering with photos, fonts failing, and the criteria this feature replaces.

| UX ID | Given | When | Then |
|-------|-------|------|------|
| UX-001 | `/products/`, `/product/sample-005/` and the mobile menu open at 360; `/products/` at 1280 | every visible `a`, `button` and `[role=button]` outside running text is measured | at 360 each box is at least 44 px high and 44 px wide (text links: at least 44 high); at 1280 at least 24 x 24; no two targets' boxes overlap |
| UX-002 | `/products/` at 360 and 1280, keyboard only | Tab reaches card 1, then card 2, and the footer links | each focus ring is at least 2 px, at least 3:1 against what is behind it (page, white photo backing, navy bar uses white), fully inside the viewport, and the rings of neighbouring cards do not overlap |
| UX-003 | `/products/`, `/product/sample-002/`, `/product/sample-006/`, error and 404 pages at 360 | the computed colour of every visible text element is compared with its effective background | every ratio is at least 4.5:1 (at least 3:1 for text of 24 px or more); the footer, results line, breadcrumb and struck price are included |
| UX-004 | `/products/` and `/product/sample-001/` at 360 with the network throttled to Fast 3G | the page loads and photos arrive | each card image box and the gallery box are square before the photo loads and do not change size after; layout shift score at most 0.02; the h1 moves at most 2 px |
| UX-005 | the 29 mock photos at their card size | the visible share of each photo is computed from its natural size (cover crop) | on cards at least 85 % of each photo stays visible, otherwise that card image uses contain on white; in the gallery the main image uses contain and the whole photo is visible |
| UX-006 (replaces P-01 UX-006) | the card of position 3 (120-character name) at 360 and 1280 | it is rendered and activated | the title shows at most 2 lines, nothing overflows the card, the link's accessible name contains the whole name, and the product page shows the whole name in its h1 after 1 tap |
| UX-007 (replaces P-02 UX-009) | `sample-001` at 360 and at 1280; keyboard only | Tab reaches both buttons; Enter and Space are pressed | หยิบใส่ตะกร้า comes first in DOM order and on screen, ซื้อเลย below it, both at least 50 px high, same width, 10 px apart; each shows the focus ring; nothing changes; the unavailable line is visible, directly below, and referenced by `aria-describedby`; computed `cursor` is `default` |
| UX-008 (replaces P-02 UX-012) | `sample-001` and `sample-005` | the description is rendered | a heading inside the description is 15 px, weight at least 600, with at least 15 px space above it, so it differs from body text by weight and space; `ul` keeps its markers and indent; the wide table is still a focusable scroll container |
| UX-009 | the three font requests blocked, `/products/` and `/product/sample-001/` at 320 | pages load | the page is readable in the fallback font: `scrollWidth` at most 320, no card title, button label or heading is clipped (`scrollHeight` at most `clientHeight` + 2 px where not clamped — Thai glyphs reach ~1.6 px past the 1.4 heading line-height; amended at GATE 2, F-16), and the h1 shifts at most 2 px when fonts later arrive |
| UX-010 | `/products/` page 2 at 360 | the pagination is read | the current page differs from the others by fill and by `aria-current`, not colour alone; ก่อนหน้า and ถัดไป are named by their text; the whole row fits in 330 px without horizontal scroll |

Ten criteria. The earlier ids this feature changes are in section 9; every other P-01 and P-02 id stays and must pass unchanged after the restyle.

## 9. Traceability and conflicts

**Changes to earlier UX ids** (all others in P-01 and P-02 are kept as written):
| earlier id | change | now |
|---|---|---|
| P-01 UX-006 | whole name no longer shown on the card | UX-006 here |
| P-01 UX-014 | token hexes and pairs changed | AC-004 plus UX-003 here |
| P-01 UX-004 | numbers re-measured: bar 44 px at 360 and 42 at 1280, 60 / 80 px band | same criterion, re-run |
| P-01 UX-009 | the current-page underline now looks like the new hover underline | same assertion (`aria-current` and underline); no change to the test |
| P-02 UX-009 | buttons at least 50 px (was 48), stack at 1280, no wishlist button | UX-007 here |
| P-02 UX-011 | content width 1200 (was 1216); at 1280 the buttons stack under the price | same order test, new width |
| P-02 UX-012 | inner headings 15 px, smaller than the 16 px section heading | UX-008 here |
| P-02 UX-013 | skeleton button blocks 50 px (was 48), gallery block radius 5 px at 1280 | same test, new numbers |
| P-02 UX-014 | token pairs changed | AC-004 plus UX-003 here |
| P-02 UX-007 | gallery has no border; flush at 360 | same test (square, equal within 2 px) |

| UX ID / pattern | screen | component or file |
|---|---|---|
| UX-001, UX-010 | S-01, S-02, S-04 | `IconButton.tsx`, `NavLink.tsx`, `Footer.tsx`, `Pagination.tsx`, `Breadcrumb.tsx`, `CollapsibleHtml.tsx` |
| UX-002, UX-003 | all | `src/app/globals.css`, `ProductCard.tsx` |
| UX-004, UX-005 | S-01, S-02 | `ProductCard.tsx`, `ProductGallery.tsx`, `public/mock/products/` |
| UX-006 | S-01 | `ProductCard.tsx` |
| UX-007 | S-02 | `ProductActions.tsx` |
| UX-008 | S-02 | `RichText.tsx`, `ProductDetail.tsx` |
| UX-009 | all | `src/app/layout.tsx` |
| Hit area by padding, Hover and press (new) | all | files in section 5 |

**Conflicts with 02-design.md:** none.

**Where the requirements override DESIGN.md (the requirements' defaults stand, no owner ruling needed):** money keeps two decimals (open question 1); no wishlist button (2); static description section, not an accordion (3); no breadcrumb on listings (4); three footer columns, not four (5, 6); bar 44 px at 360; inert buttons at full opacity instead of 0.5, because the visible unavailable line explains them.

**Observations for the developer and the audit:**
- The results line counts cards on the page (`แสดง 6 จาก 30 รายการ` on page 3). A shopper may read that as "only 6 exist". It is the specified wording; a range such as `แสดง 25-30 จาก 30 รายการ` would be clearer if the owner wants to change it later.
- Cards use `object-cover` today; real photos that are not square will crop (UX-005 catches it from the photo sizes, a screenshot at 360 and 1280 against `docs/design/samples/match-*.png` settles the look).
- The header is not sticky, so on a long listing the menu control is only reachable at the top; this is the live site's behaviour and the owner approved it.
