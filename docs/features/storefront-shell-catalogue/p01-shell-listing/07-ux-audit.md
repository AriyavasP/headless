# UX Audit: storefront-shell-catalogue / p01-shell-listing — 2026-12-01
VERDICT: PASS
Findings: 0 blocker / 0 major / 4 minor
Evidence base: source + own Playwright run against `next start` (mock data, Chromium, 360x800 and 1280x768). Screenshots are in the session scratchpad, not in the repo. The loading skeleton was not captured (mock-slow resolves too fast to catch); skeleton judgements are from markup alone. The 768 px viewport and the 320 px viewport were not rendered.
Library used: accessibility-auditor (keyboard and ARIA checks; its WCAG 2.1 floor replaced by 2.2 AA).

## Criteria results
| UX ID | result | evidence |
|---|---|---|
| UX-001 | pass | each card is one `<a>`; names read `สินค้าตัวอย่าง 2 ราคาลดเหลือ ฿990.00 ราคาปกติ ฿1,290.00` (name appears twice, see U-02) |
| UX-002 | pass | hamburger then link = 2 taps at 360; desktop nav is visible links = 1 click (counted from markup, `Header.tsx:19`) |
| UX-003 | pass | clicking ถัดไป lands on `?page=2` with `scrollY` 0; page 3 is a direct link from page 1 |
| UX-004 | pass | at 360x800 with bar: h1 at y 137-171, first image top 225; at 1280x768 first-row image bottoms at 497 |
| UX-005 | pass (partial) | 2 columns at 360 and 4 at 1280, equal heights per row (238/238, 352/352, 258/258). 3 columns at 768 not rendered |
| UX-006 | pass | 120-character name fully visible at 360 and 1280, no clamp (`ProductCard.tsx:24`) |
| UX-007 | pass | hidden `ราคาลดเหลือ` precedes the sale price and `ราคาปกติ` precedes the struck price |
| UX-008 | pass | rows 48 px; Esc closes and focus returns to `เมนู`; `body` overflow hidden while open; focus lands on ปิดเมนู on open |
| UX-009 | pass | only `สินค้าทั้งหมด` (and `บำรุงผิว` on the category page) has `aria-current`, in header and in the open menu |
| UX-010 | pass (source) | `IconButton.tsx`: `aria-disabled`, no handler, `cursor-default`, global focus ring. Enter/Space not exercised |
| UX-011 | pass | previous from slide 1 shows slide 3; close moves focus to `#site-logo`; buttons 44x44 |
| UX-012 | partial | pending label shown, exactly 1 request, `role="alert"` present, label returns. Focus is lost after a failed retry (U-01) |
| UX-013 | pass | first Tab shows the skip link, Enter focuses `#main` |
| UX-014 | pass (source) | tokens in `globals.css` match section 4 values, whose ratios in 02b section 7 were not recomputed here |
| UX-015 | pass (partial) | no horizontal scroll at 360 (`scrollWidth` 360). 320 not rendered. Reduced-motion rule in `globals.css:39` covers skeleton and menu |

## Task walk-throughs
| task | steps now | budget | where it breaks |
|---|---|---|---|
| F-01 open a category on a phone | 2 | 2 | none |
| F-02 next page / any page | 1 / 1 | 1 / 2 | none |
| F-03 retry after error | 1 per attempt | 1 | keyboard focus drops to `<body>` after a failed attempt (U-01) |
| 404 recovery | 1 (button to `/products/`) | not set | footer legal links all land here (low-confidence note) |

## Findings
### U-01 — [minor][heuristic: user control / error recovery][90] src/app/error.tsx:21-37
Problem: when a retry fails and the error state shows again, the button is re-mounted and `document.activeElement` becomes `<body>` (observed: Enter on the focused button, 100 ms later active element is BODY). A keyboard or screen-reader user must Tab from the top of the page to try again.
Fix: after the pending state ends, return focus to the retry button (a `ref` plus `useEffect` that focuses it when `isPending` goes true to false), or keep the same element mounted across the retry.
Ref: UX-012 / F-03

### U-02 — [minor][heuristic: consistency / recognition][85] src/components/catalogue/ProductCard.tsx:15-19
Problem: the image has `alt={product.name}` inside a link that already contains the name as text, so the link's accessible name reads the product name twice (`สินค้าตัวอย่าง 1 สินค้าตัวอย่าง 1 ฿1,790.00`) for every one of 12 cards per page.
Fix: use `alt=""` on the card image when the name is in the same link (keep `image.alt` only when the editor wrote one that differs from the name). UX-001 still holds.
Ref: UX-001 / S-02

### U-03 — [minor][heuristic: visibility of system status / consistency][80] src/app/products/page.tsx:13 (and ListingPage `notFound()` calls)
Problem: `/products/?page=99` shows the 404 content but the tab and screen-reader title is `สินค้าทั้งหมด (หน้า 99) | 1577shop`, as if the page existed. `/product-category/nope/` titles itself correctly as `ไม่พบหน้าที่ต้องการ`; the two 404 routes disagree.
Fix: in `generateMetadata` for both routes, when the page number is out of range (page null or beyond `totalPages`), return the not-found title, as the category route already does for an unknown slug.
Ref: S-03 / AC-029

### U-04 — [minor][heuristic: recognition over recall; WCAG 2.5.8 spirit][75] src/components/shell/Footer.tsx:16-21
Problem: the phone number and email links are muted text with no underline and are 26 px tall (measured), so they look like plain text and are the smallest touch targets in the footer (everything else is 44 px). On a phone the number is the one thing a shopper taps in a footer.
Fix: give the two links `text-navy underline` and `inline-flex min-h-11 items-center`, matching the legal links.
Ref: S-01 footer, 02b section 7 (targets 44 px below 1024)

## Low-confidence notes
- [65] The three footer legal links (and `/product/{slug}/` card links) all land on the 404 page until later parts. This is the approved plan, but a visitor sees 4 of the page's most visible links dead. Settle by checking that the 404 button is enough, or by hiding the links until their pages exist.
- [60] Skeleton (`ProductGridSkeleton.tsx:14`) uses unframed `bg-gray-200` blocks with a 4 px radius while real cards are white 16 px-radius bordered boxes, so the swap shifts height and shape. Needs a screenshot of the skeleton to judge; `gray-200` equals `--color-border` and is about 1.2:1 on the page background, which is fine for a placeholder.
- [55] Mobile menu (`MobileMenu.tsx:57`) has no scrim and no focus trap: the listing shows through below the panel, and Tab can leave it into the icons. Esc and the close button work, so it is not a trap in the WCAG sense.
- [55] `หน้าแรก` and `สินค้าทั้งหมด` both end on `/products/` (`/` redirects), so two menu rows do the same thing. Approved in the outline; note for P-02 if a real home page arrives.
- [50] Empty state on `/products/` itself would say `หมวดหมู่นี้ยังไม่มีสินค้า` and offer a button to the page already open (`ListingPage.tsx:34-41`). Only reachable with an empty catalogue.
- [50] Card images in the first row use `loading="lazy"` (`ProductCard.tsx:20`); on mobile data the first visible row may paint late. Needs a throttled-network check.

## Checked and clean
- Announcement bar: text is one line at 360 px (bar 44 px high), loops both ways, controls 44x44, no autoplay, white focus ring on navy. The "at most 2 lines at 360 px" worry holds for the three current texts; a longer real text is untested.
- Footer on mobile: one column in the specified order (company, contact, social, legal, copyright), no overflow, legal and social targets 44 px. Social links open a new tab without saying so (minor, below the confidence line).
- Design-vs-UX conflict on card names: code follows UX-006 (no clamp) and renders correctly at 360 and 1280 with equal row heights and aligned prices. The conflict stays in the docs: design section 7 should be updated to say "no clamp" so a later part does not reintroduce `line-clamp-2`.
- Header at 360: hamburger, logo and four icons fit with all targets 44x44; badges `aria-hidden`; current-page cue works in the header, the menu and on category pages.
- Skip link, Esc and focus return in the menu, focus move to logo after closing the bar, pagination naming (`หน้า N`, `aria-current`, ก่อนหน้า absent on page 1), page scroll to top on page change.
- Loading, error and empty states exist, have Thai copy that follows the voice rules (none of `ทำการ`, `มีความ`, `ได้รับการ`, `ท่าน`), and keep the shell usable.
- 404 and error pages have an h1, one primary action and no internal error text.

Cleanup: the server I started on port 3100 was stopped; the port is free. No source or test file was edited.
