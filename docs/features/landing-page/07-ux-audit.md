# UX Audit: landing-page (home `/`) — 2026-12-02
VERDICT: CHANGES-REQUESTED
Findings: 0 blocker / 1 major / 2 minor
Evidence base: source + screenshots (production build served on port 3217, Playwright at 320, 360, 768, 1024, 1280; screenshots were full-page captures at 360 and 1280 taken during the run; they were not saved to the repo). The loading, error and empty states of the product sections were judged from source and unit tests only: `/` cannot reach the slow or failing mock (owner decision 2026-12-02).
Banner scope follows 02-design.md section 9 (1 / 2 / 3 per view, 4 square banners); the superseded 02b-ux S-01 banner row was not used.

## Criteria results (feature shape)
| UX ID | result | evidence |
|---|---|---|
| UX-001 | pass | 360: third hero card ends at 896 px (limit 900, only 4 px spare), first pill visible; best-sellers h2 at 1336. 1280: heroes end at 532, banner top about 572, h2 at 1047 |
| UX-002 | pass | no overlapping targets at 360 and 1280 (pairwise box test over every a, button, summary); arrows and pill spaced by `gap-[10px]` in `CarouselControls.tsx:37` |
| UX-003 | pass | 360: best sellers 4 activations, 5th page ends with 2 cards visible; 1280: 2 activations. Previous enabled afterwards; when the press disables next, focus is on `ก่อนหน้า <title>`. Banners: 3 activations at 360, 1 at 1280 |
| UX-004 | pass | Tab through 35 carousel stops at 360 and 34 at 1280, each fully inside the carousel box after the 200 ms move; `scrollWidth` stayed at the viewport width. Ring is 2 px navy, offset -2 px inset on cards (`outline` read from computed style) |
| UX-005 | not run | swipe emulation was not run; `touch-pan-y` is set on both Swiper classes (`ProductCarousel.tsx:80`, `BannerCarousel.tsx:83`), `longSwipesRatio` 0.2 |
| UX-006 | partial pass | cards fully visible: 2 at 360, 4 at 1280; banner slide widths 330 / 369 / 321 / 400 px give 1 / 2 / 3 / 3 per view at 360 / 768 / 1024 / 1280. Card width against `/products/` was not compared |
| UX-007 | not run | skeleton height equals loaded height by shared `carouselLayout.ts`; not reachable in the browser |
| UX-008 | not run | source: `Suspense` children return `null` on empty, parent is a flex gap so no doubled gap (`page.tsx:33`); `SectionError.tsx` stays one short block |
| UX-009 | pass | summary 45.6 px high at 360; clicking 1 and 2 and pressing Space on 3 leaves all three open; scroll change 0 px; focus stays on SUMMARY |
| UX-010 | pass | one Tab stop per hero card; names `ช้อปเลย โปรโมชั่นแนะนำ 1..3`; ring 2 px, offset 2 px, navy `rgb(0,30,69)` |
| UX-011 | pass (source) | text sits on page, white pill or white pill only; contrast not re-measured, token pairs as in 02b section 7 (sale `#c61010` on page `#f8fafc`, body `#444` on page) |
| UX-012 | pass (source and screenshot) | `WhyUs.tsx`: no fill, no radius, no shadow, 1 px `border-border` rules; stacked at 360, three columns at 1280 |
| UX-013 | pass | with reduced motion, `ถัดไป สินค้าขายดี` leaves `transition-duration: 0ms` on the wrapper; skeleton has `motion-reduce:animate-none` (source) |
| UX-014 | partial pass | fonts blocked at 320: `scrollWidth` 320. Clipping of headings and pill labels was not measured |

## Task walk-throughs
| task | steps now | budget | where it breaks |
|---|---|---|---|
| F-01 open a best seller | 1 tap for cards 1-2; card 10 is 4 next + 1 card at 360, 2 + 1 at 1280 | ≤ 5 at 360, ≤ 3 at 1024+ | no break |
| F-02 enter a category | 1 tap (hero, tile, ดูทั้งหมด) | 1 | no break; all three hero cards, all banners and the hero pills lead to the same `/products/` (accepted, requirements Q2) |
| F-03 read an FAQ answer | 1 tap per answer, several stay open, no scroll jump | 1 | no break |
| F-04 a section fails | heading, message, ดูสินค้าทั้งหมด, 1 tap | 1 | source only |
| keyboard, whole page | about 60 Tab presses to reach the footer at both widths, of which 34-35 are carousel cards | no budget | spec observation in 02b section 9 (no skip mechanism); noted below |

## Findings
### U-01 — [major][heuristic: consistency and standards][80] src/config/home.ts:61-62 (usps) against :50-52 (faqs)
Problem: the why-us block states "ส่งฟรีทุกคำสั่งซื้อ ไม่มีค่าจัดส่ง" and the title says "ส่งฟรีทั่วไทยทั่วประเทศ", while the FAQ answer on the same page says overseas orders are charged the real shipping cost, and the FAQ about payment adds conditions (credit card at the door only in Bangkok). A shopper who reads "every order, no shipping fee" and then the FAQ meets two different promises on one screen. 02b section 6 and the project decision of 2026-12-02 say the commercial claims were not confirmed at GATE 1 and the owner checks them at GATE 3.
Fix: reword the why-us text so it matches the FAQ, for example "ส่งฟรีทุกคำสั่งซื้อภายในประเทศ", or have the owner confirm the claim and add the overseas exception to the FAQ line; do this in `src/config/home.ts` only.
Ref: 02b-ux section 6 (commercial claims), requirements Q4

### U-02 — [minor][heuristic: minimal noise][85] src/components/home/ContactSection.tsx:11-32 and the footer
Problem: the page ends with two blocks of the same company name, address, phone, email and social links one after the other, under two `h2` headings with the same text "ช่องทางการติดต่อ" (measured at 1280: h2 at 4090 and 4324 px; at 360: 4485 and 4874). The user reads the same data twice and a screen reader lists two identical headings. Requirements Q4 chose to reuse the footer data, so only the repetition is the defect.
Fix: give the home section a different heading (for example "ติดต่อเรา") so the two headings differ, or hide the footer's contact column on `/`. Pick one; no other change.
Ref: S-01 contact row, 02b section 6 ("one label per status", same principle for headings)

### U-03 — [minor][heuristic: system status visible][85] src/components/home/BannerCarousel.tsx:95, 123
Problem: the banner counter is `index + 1` of `banners.length` (4). With 2 or 3 banners per view the user never sees the last number: at 1280 the end of the strip shows "2 จาก 4" while next is disabled, and at 1024 and 768 the same. The product carousels count positions (`snapGrid.length`: "2 จาก 2" at the end), so the two carousels disagree.
Fix: total = `swiper.snapGrid.length` and number = `swiper.snapIndex + 1`, as `ProductCarousel.tsx:91` does; update the hidden status text the same way.
Ref: UX-003, S-01 banner row (02-design section 9)

## Low-confidence notes
- [65] S-01 hero, 360: cards are 4:3 `object-cover` on square art (`ShopCard.tsx:24`), so the top of each photo and part of the promo lettering (for example "SUPER HYA", "TRYLAGINA 15X") are cut, while banners show the whole image. This is what 02b specified; a saved screenshot compared with the live card would settle whether it hurts the promo message.
- [60] S-01 hero and tiles: all three hero links read "ช้อปเลย โปรโมชั่นแนะนำ 1/2/3" and go to `/products/`; the image has `alt=""`, so a screen-reader user cannot tell what each promotion is. Accepted by Q2 until brand pages exist; the label comes from `src/config/home.ts` and could carry the real campaign name.
- [70] Contact section prints placeholder data (123 ถนนตัวอย่าง, 02-000-0000, contact@example.com, Facebook and LINE links to example.com) in a prominent place on the home page. It is the footer data accepted in P-01, but now it is on the first-visit page; replace before ship.
- [60] About 60 Tab presses to reach the footer (35 on carousel cards). Known and left out of scope in 02b section 9; frequent keyboard users would benefit from a "skip carousel" link.
- [55] The first-screen margin of UX-001 at 360 is 4 px (896 of 900); a taller announcement bar or header wrap would fail it.
- [55] At 1280 two rows of three square photo cards (hero, then banners) follow each other with similar imagery; a screenshot against `docs/ux/screens/current-home.png` would show whether the second row reads as repetition.
- [50-59, not triaged] UX-005, UX-007, UX-008 not exercised in a browser (see criteria table).

## Checked and clean
- No horizontal scroll at 320, 360, 768, 1024, 1280 (fonts blocked at 320 too).
- Every `a`, `button` and `summary` at 360 is at least 44 px high (only the skip link, 1 x 1 px until focused, was smaller); at 1280 each is at least 24 px.
- Focus ring visible on every element reached by Tab in the first 14 stops (2 px; inset on cards, outside on hero cards).
- Arrow names `ก่อนหน้า / ถัดไป <section>` are unique per carousel; `disabled` at the ends; focus moves to the other arrow when a press disables the pressed one.
- FAQ is native `details`/`summary` with plus and minus icons that follow `open`; Space and click both work.
- Skeleton and error markup: `role="status"`, no `role="alert"`, icon plus text for the error, link to `/products/`.
- One `h1` (sr-only), `h2` per section, sections named by `aria-labelledby`; banner section has an `aria-label`.
- Copy: no `ทำการ`, `ท่าน` or stacked `มีความ`; action names ช้อปเลย / ดูทั้งหมด / ดูสินค้าทั้งหมด / ก่อนหน้า / ถัดไป are used as specified.
- Not run: axe (not in the project's dependencies).
