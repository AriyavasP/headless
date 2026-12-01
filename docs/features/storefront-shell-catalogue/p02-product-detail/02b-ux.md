# UX: product detail page (P-02)

Reference: `docs/ux/screens/current-product.png` (gallery left, info right, navy and sky pill buttons, red sale price). Tokens, font, focus ring, inert-control and retry patterns come from `p01-shell-listing/02b-ux.md` sections 4, 5 and 7 and are reused by name, not restated. There is no `docs/design/DESIGN.md`.

## 1. Users and top tasks
| role | top tasks, most frequent first | context |
|---|---|---|
| Visitor (the only role) | 1. check price and whether it is in stock; 2. look at the images; 3. read the short description; 4. read how to use it (full description); 5. go back to the category or list | mostly a phone at 360-430 px, arriving from a listing card; a first visit, low expertise |

Buying is out of scope: the visitor can see the two buttons but cannot use them yet.

## 2. Navigation and page inventory
| page | reached from | purpose |
|---|---|---|
| `/product/{slug}/` | a listing card (P-01), a direct link | decide on one product |
| 404, error, loading (same URL) | a bad slug, a failed source, a slow source | P-01 pages and patterns, reused |

- Back to the list: the breadcrumb category link (1 tap), the menu, or the browser back button (returns to the listing at the same page, which is the browser's job).
- Category links in the details list go to the same place as the breadcrumb category.

## 3. Task flows
### Flow F-01 — Visitor opens a product from the list and checks price and stock
1. `/products/` — taps a card → the product page opens at scroll 0.
2. Product page — sees name, price, and the สินค้าหมด label if out of stock; both buttons are present.
- Step budget: 1 tap (card). No field, no further page change.
- Failure: source error or slow source → states in S-01; the shell stays usable, so the menu is always a way out.

### Flow F-02 — Visitor looks at every image (`sample-005`, 4 images)
1. Gallery — taps thumbnail 4 → image 4 shows, thumbnail 4 is current, the next arrow is disabled.
- Step budget: 1 tap to a chosen image; 3 taps to walk 1 to 4 with ภาพถัดไป. With a keyboard, the arrow that just became disabled hands focus to the other arrow (UX-004), so repeated Enter keeps working.
- No state is lost when leaving: `activeIndex` resets on navigation (design).

### Flow F-03 — Visitor reads the whole short description (`sample-005`)
1. Short description — taps ดูเพิ่มเติม → text expands, the button becomes ดูน้อยลง, focus stays on the button.
- Step budget: 1 tap. Collapsing returns to the same place with 1 tap.

### Flow F-04 — Visitor goes back to the category
1. Breadcrumb — taps the category name → `/product-category/{slug}/` page 1.
- Step budget: 1 tap. A product without a category has a breadcrumb of หน้าแรก and the name only; the way back is the menu.

### Flow F-05 — Visitor recovers from a failed load (`mock-error`)
1. Error state — activates ลองอีกครั้ง → P-01 retry pattern (pending label, one request, focus returned). Step budget: 1 per attempt.

## 4. Screen specs
### S-01 — Product page (`/product/{slug}/`)
Modelled on: `current-product.png` for layout and buttons; P-01 `ListingPage` for page width and padding (16 px mobile, 32 px desktop, max 1280 px).

- Primary action (exactly one): หยิบใส่ตะกร้า, the navy pill button. ซื้อเลย is the secondary action (sky pill, navy text; white text on sky is about 1.9:1 and fails, so it is not used). Both are inert in this part (pattern in section 5).
- Information hierarchy: 1. product image; 2. name (h1), then price with the out-of-stock label beside it; 3. the two buttons; 4. short description; 5. details list (SKU, categories, brand); 6. description section.
- Layout pattern: detail page with two blocks.
  - Below 1024 px, one column in this order (DOM order equals visual order): breadcrumb, gallery, h1, price row, buttons, short description, details list, description section.
  - From 1024 px, two columns: gallery on the left (about 50 %, square), info on the right in the order h1, price row, buttons, short description, details list; breadcrumb above both; the description section spans the full width underneath. At 1366×768 the h1, price and both buttons are visible without scrolling.
  - Why the buttons come before the short description at every width: a shopper's second question after price is "can I buy", and a 4-line collapsed description would push the buttons below the fold on a 360 px phone.
- Breadcrumb: small text (14 px), navy links, current item in muted text; separators are CSS and not read out; wraps onto more lines when the name is long; each link is a ≥ 44 px high target below 1024 px.
- Gallery: square box with the white card background and `--radius-card`; the image uses object-contain (a product is not cropped, unlike the card). Previous and next are 44×44 px circles on the left and right edges of the image, white with a navy icon and a 1 px border, so they hold 3:1 on any image. Thumbnails below the image in one row, 64×64 px, current one with a 2 px navy border plus `aria-current` (not colour alone); the row scrolls sideways inside itself if it does not fit. Main image `alt` is the editor's `alt`, or the product name when empty; thumbnail images have `alt=""` because the button already has the name `ภาพที่ n จาก total`. A box of the same size shows the placeholder when there are no images.
- Info block: h1 20 px bold mobile / 28 px desktop, `overflow-wrap: anywhere`, navy, never clamped. Price row: price at 24 px mobile / 28 px desktop through `PriceView`'s new `className` prop (sale rule unchanged), the สินค้าหมด label to its right and wrapping under it when narrow. The label is a pill with a 1 px border and text (not colour alone).
- Buttons: stacked and full width below 640 px, side by side from 640 px; 48 px high, label centred, 16 px gap. A single static line under the buttons, muted 14 px: `ยังสั่งซื้อออนไลน์ไม่ได้ในตอนนี้` (new string `purchaseUnavailable`; explains why nothing happens, shown for every product).
- Short description: 16 px, line-height 1.6; collapsed to 4 lines. ดูเพิ่มเติม / ดูน้อยลง is a text button in navy with an underline, ≥ 44 px high, placed directly under the text.
- Details list: a `<dl>`, one row per item, label in muted text on the left (รหัสสินค้า, หมวดหมู่, แบรนด์), value on the right; category values are navy underlined links, several separated by a comma and wrapping; brand is plain text. Rows that have no data are omitted entirely (no dash).
- Description section: `<h2>` รายละเอียดสินค้า, 20 px, with a top border separating it from the info; rich content below at 16 px / 1.6. In rich content: headings are smaller than the h2 (18 px bold), lists show markers (disc, decimal) with 24 px left indent, paragraphs 12 px apart, links navy and underlined, images `max-width: 100%; height: auto`, a table sits in a sideways-scrolling container (`overflow-x: auto`) that can be focused with the keyboard.
- Lists and tables: none of its own (the description may contain a table, handled above). No sort, filter, search or pagination.
- States:
  | state | content | next action offered |
  | loading | shell plus `ProductDetailSkeleton`: grey square (same size as the gallery), one thumbnail-row bar, a title bar (2 lines), a price bar, two button-shaped blocks 48 px high, 3 text-line bars, and a description heading bar; slow pulse; visually hidden text from `strings.loading` in a `role="status"` (as P-01 `ProductGridSkeleton`) | the menu |
  | empty | not applicable: a missing product is 404; absent parts are omitted (design section 4) | |
  | error | P-01 error block in `src/app/error.tsx` (h1 `โหลดสินค้าไม่สำเร็จ` is P-01's wording: the product page uses the same block, with message `ระบบโหลดรายการสินค้าไม่ได้ในตอนนี้ ลองอีกครั้งได้เลย`) and ลองอีกครั้ง | the button; the menu |
  | no permission | not applicable, all routes public | |
  | success | the page as above | the gallery, ดูเพิ่มเติม, the category links |
  | 404 (extra) | P-01 `not-found.tsx` content, button สินค้าทั้งหมด | the button; the menu |

## 5. Interaction rules
- **Reused by name (P-01)**: retry button (`src/app/error.tsx`), inert control (`src/components/shell/IconButton.tsx`: focusable, visible focus, full-strength colour, default cursor, Enter and Space do nothing), skip link and focus ring (`src/app/layout.tsx`, `globals.css`), skeleton with `role="status"` (`ProductGridSkeleton.tsx`), 404 (`not-found.tsx`), `PriceView`, `formatMoney`.
- **Inert action buttons** (new use of the inert-control pattern, `src/components/product/ProductActions.tsx`): `aria-disabled="true"`, not greyed (full colour keeps contrast), same hover and pressed treatment as at rest, plus the static `purchaseUnavailable` line linked with `aria-describedby` so a screen reader hears why. No toast, no dialog on activation.
- **Image gallery** (new, `src/components/product/ProductGallery.tsx`): one visible slide; the previous and next buttons use `disabled`. When activating a button makes it disabled, focus moves to the other arrow so it is never lost to `<body>`. A visually hidden `role="status"` (polite) inside the group says `ภาพที่ n จาก total` after each change, using `thumbnailLabel`. Thumbnail buttons keep focus where it is after activation. Arrow keys are not bound (Tab and Enter or Space are enough).
- **Show more** (new, `src/components/product/CollapsibleHtml.tsx`): the button toggles in place, keeps focus, and its label and `aria-expanded` change together (design). Content stays in the DOM when collapsed, so search and screen readers see all of it.
- **Rich content** (new, `src/components/product/RichText.tsx`): trusted HTML (owner decision); the wide table container is focusable (`tabindex="0"`, `role="region"` is not used; give it `aria-label` `ตารางในรายละเอียดสินค้า` only when a wrapper exists) so keyboard users can scroll it.
- **Feedback**: no toasts, no modals, no forms in this part. Status is inline text.
- **Keyboard**: Tab order is the visual order: skip link, shell, breadcrumb links, previous arrow, next arrow, thumbnails, หยิบใส่ตะกร้า, ซื้อเลย, ดูเพิ่มเติม, category links, description table. Enter submits nothing (no forms). No Esc behaviour is needed (no dialogs).
- **Destructive actions**: none.

## 6. Content and locale
- Thai, friendly and polite, per `.agent/project.md` Voice. No emoji in system text. All copy in `src/config/strings.ts`; the design lists the names, this file adds `purchaseUnavailable` (`ยังสั่งซื้อออนไลน์ไม่ได้ในตอนนี้`) and `tableLabel` (`ตารางในรายละเอียดสินค้า`).
- Labels follow the glossary: หยิบใส่ตะกร้า, ซื้อเลย. The toggle is one control with two labels: ดูเพิ่มเติม then ดูน้อยลง.
- Stock status: the single word สินค้าหมด everywhere (label, nothing else). An in-stock product shows no stock text.
- Money: `formatMoney` only (`฿1,790.00`). Dates and times: none shown. Product content is Thai; long Thai text wraps, never truncated.
- Descriptions are owner copy and are not edited; system text avoids `ทำการ`, `มีความ`, `ได้รับการ`, `ท่าน`.
- Page title: from the design (`<name> | 1577shop`).

## 7. Accessibility (WCAG 2.2 AA)
| pair | ratio | needs |
|---|---|---|
| white on navy (หยิบใส่ตะกร้า) | about 16:1 | 4.5 |
| navy on sky `#87CDE0` (ซื้อเลย) | about 8:1 | 4.5 |
| sale `#C0281E` on white | about 5.9:1 | 4.5 |
| muted `#595F6B` on white (breadcrumb current item, labels, helper line) | about 6.8:1 | 4.5 |
| navy 2 px thumbnail border and arrow border on white | above 3:1 | 3 |
- Visible focus (P-01 ring) on arrows, thumbnails, buttons, links, the toggle and the table container.
- Names: arrows ภาพก่อนหน้า / ภาพถัดไป; thumbnails `ภาพที่ n จาก total`; the gallery group `แกลเลอรีภาพสินค้า`; the nav `เส้นทางนำทาง`.
- Not colour alone: sale (strike-through plus P-01 hidden text), current image (border plus `aria-current`), out of stock (text), current breadcrumb item (not a link plus `aria-current`).
- Targets: ≥ 44×44 px below 1024 px for arrows, thumbnails, the toggle, buttons, breadcrumb and category links; ≥ 24×24 px on desktop.
- Motion: skeleton pulse only, off under `prefers-reduced-motion`; switching images has no animation. Layout holds from 320 px.

## 8. UX acceptance criteria
| UX ID | Given | When | Then |
|-------|-------|------|------|
| UX-001 | `sample-001` at 360×800 with the announcement bar visible; then at 1366×768 | the page loads | at 360 the h1 and the price are inside the first 800 px; at 1366 the h1, the price and both buttons are inside 768 px |
| UX-002 | `/products/` page 1; then `/product/sample-001/` | the visitor taps card 1; then the breadcrumb category | each takes 1 tap; the product opens at `scrollY` 0; the category opens `/product-category/skincare/` |
| UX-003 | `sample-005` with image 1 shown | the visitor taps thumbnail 4 | image 4 shows after 1 tap; with ภาพถัดไป the same takes 3 taps |
| UX-004 | `sample-005`, focus on ภาพถัดไป with the keyboard | Enter is pressed 3 times, then ภาพก่อนหน้า is activated back to image 1 | after the third Enter focus is on ภาพก่อนหน้า (not `<body>`); after returning to image 1, focus is on ภาพถัดไป |
| UX-005 | `sample-005` | image 2 becomes visible | a polite `role="status"` inside the gallery has the text `ภาพที่ 2 จาก 4` |
| UX-006 | `sample-005` at 360 px | the controls are measured and read | arrows and thumbnails are each ≥ 44×44 px; thumbnail `<img>` elements have `alt=""`; the main image has a non-empty `alt` |
| UX-007 | `sample-001`, `sample-004` and `mock-slow` at 360 and 1280 px | the gallery box, the placeholder box and the skeleton gallery block are measured | all three are square and within 2 px of each other in width and height; the box height is the same before and after the image loads |
| UX-008 | `sample-005` collapsed at 360 px | the short description and its button are measured | collapsed text shows at most 4 whole lines (height ≤ 4 × computed line-height + one 12 px paragraph gap + 2 px; amended at GATE 3, see project.md); the button is ≥ 44 px high; after activation focus is still on the button |
| UX-009 | `sample-001` at 360 px; keyboard only | Tab reaches both buttons, Enter and Space are pressed | each shows the focus ring; nothing changes; both are ≥ 48 px high and full width; the line `ยังสั่งซื้อออนไลน์ไม่ได้ในตอนนี้` is visible and referenced by `aria-describedby`; the computed `cursor` is `default` |
| UX-010 | `sample-006` | the page is read in DOM order | สินค้าหมด is in the price row (same container as the price), is text with a border (not colour alone), and is read right after the price |
| UX-011 | `sample-001` at 360 px and 1280 px | element positions are measured | at 360 the order top to bottom is breadcrumb, gallery, h1, price, buttons, short description, details, description; at 1280 the gallery is left of the h1 and the description section is below both and full width; DOM order equals visual order at both widths |
| UX-012 | `sample-001` and `sample-005` | the description is rendered | `ul` has a computed `list-style-type` other than `none` and its items are indented; an inner heading's font size is smaller than the h2 รายละเอียดสินค้า; the 8-column table scrolls inside a focusable container (Tab reaches it) |
| UX-013 | `mock-slow` with `prefers-reduced-motion: reduce` | the skeleton is visible | it has a gallery block, a title bar, a price bar, two 48 px button blocks and text bars; its `role="status"` text is `strings.loading`; computed `animation-name` is `none` |
| UX-014 | `sample-002` and `sample-006` | token pairs of section 7 are computed | each ratio meets its threshold (4.5:1 text, 3:1 UI parts), including the sky button's navy text |
| UX-015 | `sample-003` and `sample-005` at 320×640 | the page loads | `scrollWidth` ≤ 320; the breadcrumb wraps without clipping the 120-character name |

## 9. Traceability and conflicts
| UX ID / pattern | screen | component or file |
|---|---|---|
| UX-001, 011, 015 | S-01 | `src/components/product/ProductDetail.tsx` |
| UX-002 | S-01 | `src/components/product/Breadcrumb.tsx`, `src/components/catalogue/ProductCard.tsx` |
| UX-003, 004, 005, 006, 007 | S-01 | `src/components/product/ProductGallery.tsx` |
| UX-008 | S-01 | `src/components/product/CollapsibleHtml.tsx` |
| UX-009 | S-01 | `src/components/product/ProductActions.tsx` |
| UX-010 | S-01 | `ProductDetail.tsx`, `src/components/catalogue/PriceView.tsx` |
| UX-012 | S-01 | `src/components/product/RichText.tsx` |
| UX-013 | S-01 | `src/components/product/ProductDetailSkeleton.tsx`, `src/app/product/[slug]/loading.tsx` |
| UX-014 | S-01 | `src/app/globals.css` (`@theme`) |
| new patterns: gallery focus handoff and status line, inert action buttons with explanation line, rich content styling | | files above |
- Conflicts with 02-design.md that the ownership rule cannot settle: none. Two points where 02b-ux.md wins, as it owns what is shown: (1) the button row sits under the price row, before the short description (design lists `ProductActions` after it); (2) one added static line `purchaseUnavailable` and a hidden status text in the gallery, and the disabled arrow hands focus to the other arrow. `PriceView` gets the `className` prop that design section 4 already allows. No data or contract change. AC-005 stays true: the line does not contain สินค้าหมด.
