# UX Audit: storefront-shell-catalogue / p02-product-detail — 2026-12-01
VERDICT: PASS
Findings: 0 blocker / 0 major / 4 minor
Evidence base: source + own Playwright run against `next start` on port 3200 (stopped afterwards), Chromium at 360x800, 320x640 and 1366x768, products sample-001 to 006 plus mock-error, mock-malformed, mock-slow and an unknown slug. Screenshots are in the session scratchpad, not in the repo. The loading skeleton was not captured (mock-slow resolves too fast), so skeleton judgements come from markup alone. Touch swiping in Swiper and iOS Safari were not exercised.
Library used: accessibility-auditor (keyboard and ARIA checks, WCAG 2.2 AA floor).

## Criteria results
| UX ID | result | evidence |
|---|---|---|
| UX-001 | pass | 360: h1 y 549-577, price y 589-621 (sample-001). 1366: h1 y 161, price y 212, buttons y 266-314 (inside 768). sample-003 (120 chars) at 360 pushes the buttons to y 781-829, partly below 800; the criterion only names sample-001 |
| UX-002 | pass (source) | card is one link, breadcrumb category link is 1 tap to `/product-category/skincare/` (`Breadcrumb.tsx:23`). Card tap not re-measured |
| UX-003 | pass | thumbnails are buttons calling `slideTo(i)`; 3 Enters on ภาพถัดไป reach image 4 |
| UX-004 | pass | after 3 Enters focus is on ภาพก่อนหน้า; Enter on it moves to the next arrow side as designed |
| UX-005 | pass | `role="status"` text after 3 Enters is `ภาพที่ 4 จาก 4` |
| UX-006 | pass | arrows 44x44, thumbnails 64x64 at 360; thumbnail `alt=""`, main image alt falls back to the name (`ProductGallery.tsx:66,109`) |
| UX-007 | pass (partial) | gallery box 328x328 at 360 for sample-001, 004 and 005; 592x592 at 1366. Skeleton box uses the same `aspect-square w-full` classes but was not rendered |
| UX-008 | pass | collapsed height 102.4 px against the limit 104.4; button 44 px; focus stays on the button after activation (see U-01 for the clipped line) |
| UX-009 | pass | Enter and Space leave the URL unchanged; computed cursor `default`; buttons 48 px high and 328 px wide at 360; `aria-describedby` on both |
| UX-010 | pass (source) | label is in the same flex row as the price, directly after it in DOM (`ProductDetail.tsx:33-40`), bordered pill with text |
| UX-011 | pass | measured y order at 360: breadcrumb 137, gallery 197, h1 549, price 589, buttons 637, then details; at 1366 gallery x 75 and h1 x 699, description full width below |
| UX-012 | pass (partial) | table container is focusable and scrolls (scrollWidth 2484 against 1216); inner headings 18 px against the h2 at 20 px; list classes present in source. Container scope differs from the spec, see U-03 |
| UX-013 | pass (source) | `ProductDetailSkeleton.tsx` has the gallery block, title bars, price bar, two 48 px button blocks, text bars, `role="status"` and `motion-reduce:animate-none` plus the global reduced-motion rule. Not rendered |
| UX-014 | pass | recomputed from the tokens: navy on sky about 9:1, muted on the real page background `#f8f9fb` about 6.1:1, sale on the page background about 5.5:1 |
| UX-015 | pass | `scrollWidth` 320 at 320 px for sample-003 and 005; breadcrumb wraps to 104 px at 360 without clipping |

## Task walk-throughs
| task | steps now | budget | where it breaks |
|---|---|---|---|
| F-01 check price and stock | 1 tap | 1 | none |
| F-02 all images (sample-005) | 1 tap to a chosen image; 3 Enters to walk | 1 / 3 | none |
| F-03 read the short description | 1 tap | 1 | the collapsed text ends in a clipped line (U-01) |
| F-04 back to the category | 1 | 1 | none |
| F-05 retry after mock-error | 1 per attempt | 1 | error block and wording are P-01's, which already returns focus to the button |
| 404 (unknown slug) | 1 (สินค้าทั้งหมด) | not set | title is the not-found title (correct) |

## Findings
### U-01 — [minor][heuristic: aesthetic and minimalist design / recognition][90] src/components/product/CollapsibleHtml.tsx:13
Problem: the collapsed box is `max-h-[6.4em]` but paragraphs are separated by 12 px (`[&>*+*]:mt-3` in `RichText.tsx:8`), so when the text has more than one paragraph the box ends in the middle of a line. At 360 and 1366 the top half of the next line is visible above ดูเพิ่มเติม (screenshot s005-m3). It looks like a rendering fault and does not tell the reader where the text stops.
Fix: clamp by lines instead of a fixed height (`line-clamp-4` on the text wrapper, or collapse the paragraph gaps inside the collapsed box), or add a bottom fade so the cut is deliberate. Keep the content in the DOM.
Ref: UX-008 / S-01

### U-02 — [minor][heuristic: consistency / aesthetic][85] src/components/product/ProductDetail.tsx:58-75
Problem: the details rows use the default `items-stretch` and a category link with `min-h-11` (44 px) below 1024 px. The label `หมวดหมู่` sits at the top of the row while the link is centred in 44 px, so they are about 9 px apart vertically (label y 194, link y 203 at 360); รหัสสินค้า and แบรนด์ rows align. The category row also makes the list uneven in height.
Fix: use `items-baseline` on each row (or `items-center` on the category row only), and keep the 44 px target on the link.
Ref: S-01 details list

### U-03 — [minor][heuristic: match between system and real world / error prevention; WCAG 4.1.2][80] src/components/product/RichText.tsx:20-24
Problem: when the HTML contains a table, the whole rich-text block becomes the scroll container, the tab stop and the labelled group. The label `ตารางในรายละเอียดสินค้า` therefore names the entire description, including paragraphs and images (1,238 px tall on sample-005), the focus ring surrounds all of it, and the horizontal scrollbar sits at the bottom of the block, far from the table. 02b section 5 specifies a container around the table only. Nothing on a phone hints that the table scrolls sideways (cells are cut at the edge, screenshot s005-m3).
Fix: in `RichText` wrap each `<table>` in its own `div` with `overflow-x-auto`, `tabindex="0"`, `role="group"` and the `tableLabel`, and leave the rest of the content unwrapped. Applies to the short description and the description section.
Ref: UX-012 / S-01 rich content

### U-04 — [minor][WCAG 2.5.8 / criterion 02b section 7][80] src/components/product/Breadcrumb.tsx:23
Problem: at 1366 the breadcrumb links are 20 px high (measured), under the 24 px that 02b section 7 sets for desktop. Spacing between links keeps WCAG 2.5.8 itself satisfied, so this is a miss against the project's own number, not an AA failure. The category link in the details list is about 26 px and passes.
Fix: replace `lg:min-h-0` with `lg:min-h-6` on the breadcrumb link (the same for the category link, to keep one rule).
Ref: 02b section 7 targets

## Low-confidence notes
- [60] Skeleton and page differ in height at load: the skeleton breadcrumb bar is 20 px (the page's is 44 px at 360), it always shows a thumbnail-row bar (single-image products have none), and its buttons are `sm:w-48` while the real ones are `sm:flex-1`. The swap likely shifts content by about 24-70 px. A captured skeleton would settle it.
- [55] ดูเพิ่มเติม appears above 200 plain characters, but at 1366 a 201-260 character text fits in about 3 lines, so the button would toggle nothing visible. The mock text is long enough that the test products do not show it. Check with a text just above the threshold.
- [55] Links inside the collapsed short description stay focusable while clipped out of view (content stays in the DOM by design). No test product has a link there. A visible-focus check on such a product would settle it.
- [50] sample-006 is out of stock but shows the same two buttons and the line `ยังสั่งซื้อออนไลน์ไม่ได้ในตอนนี้`, which gives "cannot order yet" as the reason for an item that is also sold out. Fine while buying is inert; revisit when the buttons go live.

## Checked and clean
- Gallery keyboard use: Tab order arrows, thumbnails, buttons, toggle, category link, table, footer; focus never lost to `<body>`; disabled arrow is skipped.
- Inert buttons: focusable, `aria-disabled`, no action on Enter or Space, cursor default, full-colour, 48 px, explanation line referenced.
- No horizontal scroll at 320, 360 and 1366 on all six sample products; a long Thai name wraps (h1 112 px at 360).
- DOM order equals visual order at both widths; one h1; breadcrumb nav labelled; `aria-current` on the current crumb.
- 404 and error: titles and copy match the spec; the shell stays usable.
- Contrast pairs and out-of-stock label (text with border, not colour alone).
