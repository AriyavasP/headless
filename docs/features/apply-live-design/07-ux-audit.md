# UX Audit: apply-live-design — 2026-12-01
VERDICT: CHANGES-REQUESTED
Findings: 0 blocker / 1 major / 3 minor
Evidence base: source + screenshots (docs/features/apply-live-design/audit/*.png, 360x800 and 1280x800, `pnpm build` + `next start -p 3217`, stopped by PID). Measurements by Playwright script (target sizes, computed contrast of every text node, focus outlines, button boxes, heading styles, fonts-blocked run at 320). The e2e suite was not re-run; UX-004 (layout shift under Fast 3G) was not measured.

## Criteria results
| UX ID | result | evidence |
|---|---|---|
| UX-001 | pass | every visible a/button/[role=button] on /products/, page 2, both product pages, 404 and open mobile menu at 360 is >= 44x44 (only the off-screen skip link is 1x1); at 1280 all >= 24x24; header icons and pagination pills sit 0-4 px apart, no overlap |
| UX-002 | pass | Tab shows 2 px solid outlines: white on the navy bar, navy `#001e45` elsewhere; card ring is inset (offset -2) so it stays inside the viewport and neighbouring rings do not overlap |
| UX-003 | pass | script found 0 text nodes under 4.5:1 (3:1 for large) on /products/, page 2, sample-002, sample-006, 404 at 360 |
| UX-004 | not measured | aspect-square on card images and gallery is in the markup (ProductCard.tsx:20); no throttled run done |
| UX-005 | pass | all card images render 600x600 squares, whole photo visible; gallery uses object-contain (ProductGallery.tsx:14) |
| UX-006 | pass | card 3: 2-line clamp (ProductCard.tsx:23), no overflow (scrollWidth = clientWidth = 165), link text carries the whole name |
| UX-007 | pass | หยิบใส่ตะกร้า first (y 676) then ซื้อเลย (y 736), both 330x50, 10 px apart, `aria-describedby="purchase-unavailable"`, cursor default, line directly below |
| UX-008 | pass | inner h3 is 15 px, weight 600, margin-top 15 px; list markers visible; wide table is a focusable `role=group` scroller (RichText.tsx:22-25) |
| UX-009 | pass | fonts requests blocked at 320: scrollWidth 320 on both pages, nothing clipped; font-size-adjust fallbacks are declared (IBM Plex ... Fallback) |
| UX-010 | **fail** | on page 2 at 360 the row is not one row: prev, 1, 2, 3 on the first line, ถัดไป alone on a second line (screenshot pagination-p2-360.png). Current page fill + aria-current and text names pass; "whole row fits in 330 px" fails (see U-01) |

## Task walk-throughs
| task | steps now | budget | where it breaks |
|---|---|---|---|
| open a product from the listing | 1 | 1 | none |
| category by menu | 2 taps at 360 (menu, item); menu panel readable, close X present | 2 | none |
| page 1 to page 3 | 1 click | 1 | on page 2 at 360 ถัดไป drops to a second line (U-01) |
| view photo 4 of 4 | 1 tap | 1 | none |
| failure recovery | 1 (ลองอีกครั้ง, 50 px, pending label kept) | 1 | none |

## Findings
### U-01 — [major][heuristic: consistency / UX-010][90] src/components/catalogue/Pagination.tsx:10,21
Problem: at 360 on page 2 (and any page with both ก่อนหน้า and ถัดไป) the pills need about 350 px but 330 are available, so `flex-wrap` pushes ถัดไป onto its own centred row. UX-010 requires the whole row to fit in 330 px. Page 3 and page 1 fit, so the control changes shape from page to page.
Fix: below `lg` shrink the step pills so prev + 3 numbers + next fit in 330 px (for example `px-3` instead of `px-4` and `gap-0.5` on the list, keeping 44 px height), then re-check with 3 pages at 360 and 320.
Ref: UX-010 / S-01

### U-02 — [minor][heuristic: aesthetic and minimalist design][85] src/components/shell/Header.tsx:17-19
Problem: at 1280 the logo starts at x=80 while the breadcrumb, h1 band and footer start at x=40. The empty MobileMenu wrapper stays a flex item below `lg:` hidden state and `lg:gap-10` puts 40 px in front of the logo. The live site puts the logo at the left content edge (docs/design/samples/live-list-1280.png).
Fix: hide the wrapper from `lg` up (`lg:hidden` on the wrapper div, not only on the button) so the logo aligns with the 1200 px content edge.
Ref: DESIGN s3 Header / D s4

### U-03 — [minor][heuristic: aesthetic and minimalist design][80] src/components/catalogue/ProductCard.tsx:23-26
Problem: the title box reserves two lines (`min-h-[45px]`) plus a 10 px gap, so a one-line title leaves about 40 px of empty space above the price. It reads as a hole in 8 of 12 cards on /products/ (list-360.png, list-1280.png). The live site keeps the price directly under the title.
Fix: keep the 2-line reserve but align a one-line title to the bottom of the box (`flex items-end` / `justify-end`) or place the price at the bottom with `mt-auto`, so title and price stay together and rows still align.
Ref: DESIGN s3 Product card ("reserve 2 lines")

### U-04 — [minor][heuristic: aesthetic and minimalist design][80] src/components/product/CollapsibleHtml.tsx:13
Problem: with a paragraph gap inside the 4-line clamp (owner-accepted height, BUG-03) the top of a fifth line shows as a sliver of tone marks under the ellipsis on sample-005 at 360 (prod5-clamp-360.png). It looks like a rendering fault.
Fix: clip the box to the clamped height with `overflow-hidden` and a max-height equal to 4 lines + the gap, or put the clamp on the last visible paragraph only. Keep the amended UX-008 height limit.
Ref: UX-008 (amended)

## Low-confidence notes
- [60] src/components/product/RichText.tsx:22 — the description table scroller at 360 shows "AAAA...BBBBB" cut at the edge with no scroll cue; it is focusable with a label and the owner accepted the design (P-02 U-03), so only a visual cue would help.
- [55] src/app/error.tsx:30 — `role="alert"` wraps the heading, text and retry button, so a screen reader announces the button too; wrapping only the heading and message would be quieter. Needs a screen-reader pass.
- [55] src/components/shell/Footer.tsx:47-53 — social links open a new tab with no spoken or visible hint.
- [50] docs: AC-011 and DESIGN call the toggle "แสดงเพิ่ม" but the shipped copy is ดูเพิ่มเติม (src/config/strings.ts:36, kept from P-02); documentation mismatch only, the UI is consistent.
- [60] UX-004 layout shift under Fast 3G was not measured; run `e2e/design-quality.spec.ts` before closing.

## Checked and clean
- Target sizes, contrast of every text node, focus rings, fonts-blocked 320 px layout, no horizontal scroll at 320/360/1280.
- Colour never alone: sale price = red + strike + hidden labels; current page = fill + aria-current.
- Buttons: 50 px, stacked, unavailable line referenced; icon-only controls have Thai accessible names; mobile menu has close, 48 px rows (screenshot menu-360.png).
- Error/404/empty share one pattern (h1, sentence, one 50 px pill); 404 content with the shell.
- Copy: no ทำการ / ท่าน / stacked มีความ; one name per action.

## Closeness to the live site (screenshots, sample captures)
Close on structure and tone: borderless square photo cards, centred navy 15/600 titles, red sale price beside the struck price, transparent borderless header, navy announcement bar, pill buttons (navy primary, sky secondary), 3-column footer, single column product page with full-bleed gallery at 360. Known and approved differences: text wordmark instead of the logo image, no filter/sort/breadcrumb on the listing, no coupon chip, no wishlist circle, numbered pagination instead of load-more, no accordion, header and footer not sticky/accordion. Unapproved visible differences: the logo offset at 1280 (U-02) and the title-to-price gap (U-03). Judgement from screenshots: about 85-90 percent of the live look.
