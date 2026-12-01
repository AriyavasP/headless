# UX: storefront shell and product listings (P-01)

Reference screens: `docs/ux/screens/current-home.png` (bar, header), `docs/ux/screens/current-product.png` (price, pill buttons). No reference exists for the product card, the footer, the empty, error, 404 and loading states: those are specified here and marked "no reference". There is no earlier part and no `docs/design/DESIGN.md`; the visual direction is "match the current site" (project.md).

## 1. Users and top tasks
| role | top tasks, most frequent first | context |
|---|---|---|
| Visitor (anonymous) | 1. scan a page of products (name, image, price, sale) 2. jump to a category 3. page through the list 4. recover when a page fails or a link is dead | Thai shopper, mostly phone (360-430 px), one hand, mobile data; occasional desktop; first-time or returning, no expertise |

## 2. Navigation and page inventory
| page | reached from | purpose |
|---|---|---|
| `/products/` (S-02) | `/` redirect, menu สินค้าทั้งหมด, logo, 404 and empty-state links | browse every product |
| `/product-category/{slug}/` (S-02) | menu, direct URL | browse one category |
| 404 page (S-03) | any dead URL, out-of-range page, legal footer links, `/product/{slug}/` until P-02 | tell the visitor the page is missing and offer the way out |
| shell (S-01) | every page | orient and navigate |

- Every top task starts in the shell menu or on the listing itself. The way back is always the logo (to `/`, which lands on `/products/`), the menu, or the browser back button (pagination and menu are plain links, so back works).

## 3. Task flows
### Flow F-01 — Visitor opens a category from a phone
1. `/products/` — tap hamburger (เมนู) → menu panel opens
2. tap บำรุงผิว → panel closes, `/product-category/skincare/` loads at top of page
- Step budget: 2 taps (desktop: 1 click). Fails: slow source shows the skeleton (S-02), the menu stays usable; source error shows the error state with retry.

### Flow F-02 — Visitor pages through a list
1. `/products/` page 1 — scroll to pagination, tap ถัดไป (or a page number) → page 2 loads, view starts at the top
2. tap a page number or ก่อนหน้า to move on or back
- Step budget: 1 tap to the next page; any page reachable in ≤ 2 taps (3 pages are all shown as links). Fails: invalid `?page=` shows the 404 page with a link to the list.

### Flow F-03 — Visitor recovers from a failed load
1. error state — tap ลองอีกครั้ง → button shows its pending label, a new request is sent
2. success → the listing replaces the error; failure → the error state is shown again, button usable again
- Step budget: 1 tap per attempt. Nothing is typed, so nothing is lost.

## 4. Screen specs
Modelled on: the current site's header/product screens above. Tokens (estimated from the screenshots; the developer may adjust by ≤ 3 % lightness, never below the contrast rules in section 7):

| token | value | use |
|---|---|---|
| `--color-navy` | `#0B1F45` | announcement bar, primary button, text links, focus ring |
| `--color-sale` | `#C0281E` | sale price |
| `--color-sky` | `#87CDE0` | cart/wishlist badge background (navy text on it) |
| page background | `#F8F9FB`; header, footer and cards `#FFFFFF`; border `#E5E7EB` | |
| muted text | `#595F6B` | struck-through regular price, footer secondary text |
| `--radius-card` | `16px`; `--radius-pill` `9999px` | cards; buttons, badges |

Font: a Thai face with looped terminals through `next/font` (Noto Sans Thai Looped; Noto Sans Thai if that is unavailable), body 16 px / line-height 1.6, headings line-height 1.4.

### S-01 — Shell (bar, header, footer, mobile menu)
- Primary action: none by design; the shell navigates. On every page the first thing a user can act on is the menu.
- Hierarchy: header (logo, menu) first; announcement text second; footer last.
- Layout: full-width navy bar (36-44 px, text centred, previous and next arrows either side of the text, close at the right edge, as `current-home.png`); white header below it with a bottom border; header not sticky in this part.
  - Desktop ≥ 1024 px: logo left, five links centred (16 px, medium weight, ≥ 24 px gap), four icons right; badges `0` on wishlist and cart (sky circle, navy text, top-right of icon). Hamburger hidden.
  - Below 1024 px: hamburger left, logo next to it, four icons right (icon buttons 44×44 on touch widths; if the row does not fit at 360 px, the gap shrinks, never the target). Menu links hidden.
  - Mobile menu panel: opens directly below the header, full width, white, over the content; five links stacked, each row ≥ 48 px high with a bottom divider; a ปิดเมนู button at the top right of the panel; page behind does not scroll while open.
  - Announcement bar: text wraps to at most 2 lines at 360 px (bar grows); the three slides are loop-navigated (next after slide 3 shows slide 1; previous before slide 1 shows slide 3); no autoplay.
  - Footer (no reference): white, top border. Mobile: one column in this order: company name and address, contact number and email, social links, legal links, copyright. Desktop: company block left, legal and social right, copyright full width underneath. Link text in navy, copyright in muted text.
- Lists: not applicable.
- States:
  | state | content | next action offered |
  | loading | shell is static and never in a loading state | none |
  | empty | not applicable | |
  | error | not applicable (static config) | |
  | no permission | not applicable, all routes public | |
  | success | not applicable (no saves). A closed bar leaves no gap or placeholder | |

### S-02 — Listing (`/products/`, `/product-category/{slug}/`)
- Primary action (exactly one): open a product, by tapping a card. A card is one link.
- Hierarchy: 1. h1 (category name) with the count line below it (`30 รายการ`, muted); 2. first row of cards, image first, then name, then price; 3. pagination.
- Layout pattern: list as a card grid, because shoppers compare by image. Columns: 2 at < 768 px, 3 at 768-1023 px, 4 at ≥ 1024 px; gap 12 px mobile, 24 px desktop; page padding 16 px mobile, 32 px desktop, content max-width 1280 px.
- Card: white, `--radius-card`, 1:1 image area with the image fitted by cover, name below, price at the bottom of the card. Name wraps fully (no line clamp, no ellipsis), 14 px mobile / 16 px desktop, `overflow-wrap: anywhere` so a 120-character name never widens the card. Cards in one row share a height; the price block sits at the card bottom so prices align across the row. Sale: sale price in `--color-sale`, semibold, regular price `<del>` in muted text on the same line, wrapping under the sale price when it does not fit. Single price in navy. Product without images: grey placeholder with a neutral picture icon, same 1:1 area. Hover (desktop only): slightly darker border; no zoom.
- Lists and tables: order as the data source returns it (no sort control); no filters, search or bulk actions; 12 per page; pagination below the grid, centred.
- Pagination: `<nav>` with ก่อนหน้า, page numbers, ถัดไป. Current page: filled navy circle with white number (not colour alone: it is also bold and is announced as current). Page links ≥ 44×44 on touch widths. ก่อนหน้า is absent on page 1 and ถัดไป on the last page (not shown disabled). Not rendered when there is one page.
- States:
  | state | content | next action offered |
  | loading | h1 placeholder bar plus 12 skeleton cards in the grid layout above, grey blocks with a slow pulse; visually hidden text `กำลังโหลดสินค้า` in a `role="status"`. Shell and menu stay usable | any menu link |
  | empty | h1 `เร็วๆ นี้`, centred message `หมวดหมู่นี้ยังไม่มีสินค้า เราจะเพิ่มสินค้าเร็วๆ นี้`, a navy pill button `สินค้าทั้งหมด` to `/products/` (label fixed by AC-022) | the button; the menu |
  | error | centred block: h1 `โหลดสินค้าไม่สำเร็จ`, message `ระบบโหลดรายการสินค้าไม่ได้ในตอนนี้ ลองอีกครั้งได้เลย`, navy pill button `ลองอีกครั้ง`; no internal text, no partial grid | the button; the menu |
  | no permission | not applicable, all routes public | |
  | success | the grid, the count line and pagination | open a card, change page |

### S-03 — 404 page (no reference)
- Primary action (exactly one): the navy pill button `สินค้าทั้งหมด` to `/products/` (same label as the empty state, so one action has one name; AC-021 only fixes the target).
- Hierarchy: h1 `ไม่พบหน้าที่ต้องการ`, then message `ลิงก์อาจไม่ถูกต้องหรือหน้านี้ถูกย้ายแล้ว`, then the button. Centred block, `--color-navy` heading, min-height so the footer is not pulled up on a short page.
- States: loading, empty and success: not applicable (static page). Error: not applicable (the error boundary owns it). No permission: not applicable.

## 5. Interaction rules
- **Forms**: none in this part (the newsletter form is removed from the feature); no pattern defined.
- **Feedback**: no toasts and no modals in this part. Status goes inline: skeleton for loading, a full-block message for empty and error. Error block uses `role="alert"` so a repeated failure after retry is announced. New, in `src/app/error.tsx` and `src/components/catalogue/EmptyState.tsx`.
- **Retry button** (new, `src/app/error.tsx`): while the transition is pending the label is `กำลังลองอีกครั้ง…`, the button has `aria-disabled="true"` and ignores further activations; it returns to `ลองอีกครั้ง` when the error state shows again.
- **Inert controls** (new, `src/components/shell/IconButton.tsx`): focusable with visible focus (so keyboard and screen-reader users find them), `aria-disabled="true"`, no hover or pressed change, default cursor, Enter and Space do nothing, full-strength colour (not greyed, so contrast holds). The badge is `aria-hidden` so the accessible name stays exactly the label.
- **Mobile menu** (new, `src/components/shell/MobileMenu.tsx`): hamburger toggles `aria-expanded` and `aria-controls`; on open focus moves to ปิดเมนู; Esc and ปิดเมนู close it and return focus to the hamburger; choosing a link closes it (the navigation moves focus to the new page); the page behind is not scrollable while open.
- **Announcement bar** (new, `src/components/shell/AnnouncementBar.tsx`): text region `aria-live="polite"`; controls named ข้อความก่อนหน้า, ข้อความถัดไป, ปิดประกาศ; after close, focus moves to the logo link so keyboard users do not lose their place.
- **Current page cue** (new, header and menu): the link of the current route is underlined and `aria-current="page"`.
- **Skip link** (new, `src/app/layout.tsx`): first tab stop, `ข้ามไปที่เนื้อหาหลัก`, hidden until focused, targets `#main`.
- **Loading**: skeleton (not a spinner) because the grid shape is known; shell stays usable. Skeleton pulse is disabled under `prefers-reduced-motion`.
- **Keyboard**: Tab order follows the visual order: skip link, bar controls, logo, menu or hamburger, icons, content, pagination, footer. A card is one tab stop. Focus ring: 2 px navy outline, 2 px offset (white outline on the navy bar), on every interactive element.
- **Destructive actions**: none exist.
- Existing shared patterns to reuse: none (first part).

## 6. Content and locale
- UI language Thai, friendly and polite, no emoji in system messages. Copy lives in `src/config/strings.ts`; the strings in section 4 are the proposal for it.
- Menu labels are fixed by AC-008. Note: the live site names the categories `ผลิตภัณฑ์บำรุงผิว` etc.; the shorter names are the owner's approved outline, kept as is.
- Button labels name the result: `ลองอีกครั้ง`, `สินค้าทั้งหมด` (fixed by AC-022, which is a destination name rather than a verb; kept the same on 404 so one action has one name).
- Money: `formatMoney` only, `฿1,790.00`. Count line: `{n} รายการ`, plain digits with thousands comma. Dates: none shown in this part (Buddhist era if a later part adds them, per project.md). Time zone: not shown.
- Page titles follow AC-029. Status names: none in this part.
- Thai text never truncated: card names wrap; the bar text wraps.
- Pagination names: `<nav aria-label="เลือกหน้า">`; number links named `หน้า 2`.
- Sale price accessible text: a visually hidden `ราคาลดเหลือ` before the sale price and `ราคาปกติ` before the struck price, so the meaning does not rely on colour or strike-through.
- Check copy against the Thai bad-pattern list: none of `ทำการ`, `มีความ`, `ได้รับการ`, `ท่าน` is used.

## 7. Accessibility (WCAG 2.2 AA)
Token contrast, computed from the values in section 4 (the developer re-checks after any adjustment):
| pair | ratio | needs |
|---|---|---|
| white on navy (bar text, primary button) | ≈ 16:1 | 4.5 |
| sale `#C0281E` on white / on `#F8F9FB` | ≈ 5.9 / 5.6 | 4.5 |
| muted `#595F6B` on `#F8F9FB` | ≈ 6.3 | 4.5 |
| navy on sky badge | ≈ 8:1 | 4.5 |
| card border `#E5E7EB` on page background | below 3:1 | cards are also separated by white-on-grey fill and the image; the border is decoration, not the only boundary of an input, so it is not a UI-boundary requirement |
- Not in this part but noted for P-02: white text on `--color-sky` (the buy-now button in `current-product.png`) is about 1.9:1 and fails; P-02 must use navy text or a darker blue.
- Visible focus on every interactive element (section 5). Programmatic labels: the four icon buttons, hamburger, close buttons, bar arrows and pagination all have Thai accessible names. Status is never colour alone (sale: strike-through plus hidden text; current page: underline or bold plus `aria-current`).
- Targets: ≥ 44×44 px below 1024 px for bar controls, header icons, menu rows, pagination; ≥ 24×24 px minimum on desktop.
- Motion: only the skeleton pulse and menu open/close, both off under `prefers-reduced-motion`. Layout holds from 320 px with no horizontal scroll.

## 8. UX acceptance criteria
| UX ID | Given | When | Then |
|-------|-------|------|------|
| UX-001 | `/products/` page 1 | the links on the page are counted inside `<main>` | each card contributes exactly one link, and that link's accessible name contains the product name and its price |
| UX-002 | a 360 px viewport on `/products/`; then a 1280 px viewport | the visitor goes to `/product-category/skincare/` using the menu | it takes 2 taps (hamburger, link) on 360 px and 1 click on 1280 px |
| UX-003 | `/products/` page 1 scrolled to the pagination | the visitor activates ถัดไป or a page number | the new page loads with `window.scrollY` 0 and the h1 inside the viewport; page 3 is reachable from page 1 in 1 click |
| UX-004 | viewport 360×800 with the bar visible, `/products/` page 1 | the page loads | the h1 and the top edge of the first card image are inside the first 800 px (no scrolling needed to see a product); at 1366×768 the whole first row of images is visible |
| UX-005 | `/products/` page 1 | viewport is 360, 768, 1024 | the grid has 2, 3, 4 columns; in each row all cards have equal height and the bottom edges of the price blocks are equal |
| UX-006 | card of position 3 (120-character name) at 360 px | the card is rendered | the whole name is visible: the name element's `scrollHeight` equals its `clientHeight`, no `text-overflow: ellipsis`, no line clamp |
| UX-007 | the card of position 2 | the accessibility tree is read | the text `ราคาลดเหลือ` precedes `฿990.00` and `ราคาปกติ` precedes `฿1,290.00` |
| UX-008 | the mobile menu is open | the visitor presses Esc; and separately measures the link rows | Esc closes the menu and focus is on the hamburger; every link row is ≥ 48 px high; the document does not scroll while the menu is open |
| UX-009 | `/products/` at 1280 px, then `/product-category/healthy/` | the menu is read | only the link of the current route has `aria-current="page"` and an underline; on 360 px the same holds inside the open menu |
| UX-010 | any page, keyboard only | Tab reaches an inert icon and the visitor presses Enter and Space | the icon is focusable with a visible focus ring, and nothing changes (URL, DOM, focus); the control's computed `cursor` is `default` |
| UX-011 | the bar on slide 3; then the bar is closed with the keyboard | the visitor activates next; later activates ปิดประกาศ | slide 1 is shown; after closing, focus is on the logo link; all three bar controls are ≥ 44×44 px at 360 px |
| UX-012 | the error state of `/product-category/mock-error/` | ลองอีกครั้ง is activated | during the request the label is `กำลังลองอีกครั้ง…` and a second activation sends no second request; the error block has `role="alert"` and the label returns to `ลองอีกครั้ง` when the error shows again |
| UX-013 | any page just loaded | the visitor presses Tab once, then Enter | focus is on the skip link, visible; Enter moves focus into `#main`; every interactive element shows a focus outline of ≥ 2 px with ≥ 3:1 contrast against its background |
| UX-014 | the tokens in `globals.css` | each text and token pair of section 7 is computed | every ratio meets its threshold (4.5:1 text, 3:1 large text and UI parts) |
| UX-015 | viewport 320×640 with `prefers-reduced-motion: reduce` | `/products/` and the open mobile menu are loaded | `scrollWidth` ≤ 320; the skeleton (`mock-slow`) and the menu animate nothing (computed `animation-name` is `none`, transition duration 0) |

## 9. Traceability and conflicts
| UX ID / pattern | screen | component or file |
|---|---|---|
| UX-001, 004, 005, 006, 007 | S-02 | `src/components/catalogue/ProductCard.tsx`, `PriceView.tsx`, `ListingPage.tsx` |
| UX-002, 008, 009 | S-01 | `src/components/shell/Header.tsx`, `MobileMenu.tsx`, `src/config/menu.ts` |
| UX-003 | S-02 | `src/components/catalogue/Pagination.tsx` |
| UX-010 | S-01 | `src/components/shell/IconButton.tsx` |
| UX-011 | S-01 | `src/components/shell/AnnouncementBar.tsx` |
| UX-012 | S-02 | `src/app/error.tsx` |
| UX-013 | S-01 | `src/app/layout.tsx` |
| UX-014, 015 | all | `src/app/globals.css` (`@theme` tokens), `ProductGridSkeleton.tsx` |
| tokens in section 4 | all | `src/app/globals.css` `@theme` (design section 4 leaves the values to this file) |
| new patterns: retry button, inert control, mobile menu, announcement bar, current-page cue, skip link | | files above |
- Conflicts with 02-design.md: none. Two additions to `strings.ts` that 02-design does not list: the count line (`{n} รายการ`) and the 404 and error headings; no data or contract change.
