# Requirements: landing-page-redesign P-01 — shell and hero

> Amended 2026-12-02 by the owner ruling "Match the reference `docs/example/landingPage.html` 100%" (`.agent/project.md`, Decisions made, row "P-01 reference fidelity"). The ruling overrides the old defaults Q-01..Q-06. Changed ACs are marked **(changed)**, new ones **(new)**, withdrawn ones **(withdrawn)**. Section 9 of `02-design.md` has the log.

## 1. Context and scope
- Problem solved: the storefront's top of page (announcement bar, header, desktop nav, mobile menu, footer shell) and the home first screen do not match the reference. The reference opens with a rotating bar, a sticky header with a centred nav, and a banner carousel directly under it; ours opens with a static bar and three hero cards before the banners.
- In scope: announcement bar (messages, link, autoplay, pause); header and nav (arrangement, labels, 1200 px breakpoint, sticky, hover); mobile menu drawer; home first screen (banner carousel with the reference's order, "ช้อปเลย" buttons, overlaid arrows, dots, 12 px corners, zoom on hover, autoplay with a pause control); footer **shell** on every page (band colour, vertical padding, divider, bottom row).
- **Out of scope:** footer content (columns, certifications, subscribe form, "1577 Infinite": P-04); every section below the banners (P-02..P-04); a working login / register modal, mini-cart, search panel, wishlist (they stay inert but look as in the reference); real brand and promotion pages (links go to the nearest existing page, see section 6 and the link log in `02-design.md` section 2); instalment, card and transfer wording (P-04).
- Part of: `docs/features/landing-page-redesign/00-outline.md`, part P-01.
- **Where the numbers come from.** The saved reference holds inline CSS and markup only; its theme stylesheets are external and are not in the file. Values below are measured from the file (marked "ref") or from `docs/design/DESIGN.md` (live measurements of 2026-12-01, marked "DESIGN"). A value that exists in neither (arrow circle size, bullet size, hover colours and scale, the stuck-header look) is marked `(to calibrate)`: `tech-lead-plan` schedules a read-only look at the live site's public CSS (allowed by the decision of 2026-12-01 "Match the live site") before anything is built on it.
- Kept unchanged and still guarded by the existing tests (not restated): bar height 44 / 42 px (below / from `lg`) and 44 px controls; bar close removes it, reload restores it, focus goes to the logo; header 64 / 70 px, flat; mobile header order (menu, centred logo, account, cart) with search and wishlist hidden; inert icons with badge `0`; skip link; menu closes on Esc, on a link and on route change, and locks page scroll while open; `GET /` is 200 with no redirect; the four-state rules of every data section below the banners.
- Superseded from `landing-page`: AC-010 (no autoplay), AC-006 / AC-007 (three hero cards), AC-011 / AC-031 / AC-032 where they say "4 banners".

## 2. Users and permissions
| role | can | cannot |
|---|---|---|
| any visitor (no login, no cookie) | see the bar, header, menu, banners, footer shell; use every control here | log in, collect coupons, search, open a cart panel (inert) |

No role differs; nothing here reads personal data.

## 3. User stories
### US-01 — Announcement bar
As a shopper I want the bar to show the shop's current offers, rotating by itself like the shop's current site, so that I see all three without clicking.

| AC ID | Given | When | Then |
|-------|-------|------|------|
| AC-001 **(changed)** | any page is open, reduced motion not requested | the shopper steps through the bar with "ข้อความถัดไป" from the first message | the three messages appear in this order, each in white 13 px text centred on the navy bar: "สมัครสมาชิกใหม่รับทันทีคูปอง ฿150", "ลูกค้าเก่ารับคูปอง ฿300", "11.11 Sale เริ่มแล้วลดสูงสุดถึง 75% คลิกที่นี่"; no message mentions free shipping or "ใน 1 วัน" |
| AC-002 | the bar shows message 3 of 3 | the shopper activates "ข้อความถัดไป" | message 1 is shown alone; from message 1, "ข้อความก่อนหน้า" shows message 3 |
| AC-030 **(new)** | message 3 is shown | the shopper activates its "คลิกที่นี่" link | the browser goes to `/products/` (the reference's `/promotions/all-brand` does not exist here); the link is underlined, and is at least 44 px high below `lg`, 24 px from `lg` |
| AC-031 **(new)** | any page has been open 5 s, pointer outside the bar, no focus in it, no reduced-motion setting | nothing is touched | the shown message changed by one after at least 2.5 s and at most 5 s, and keeps changing about every 3 s (ref: autoplay delay 3000 ms, slide speed 400 ms, endless loop: after message 3 comes message 1 moving the same direction) |
| AC-032 **(new)** | the bar is rotating | the pointer rests on the bar for 8 s | the shown message does not change during those 8 s; rotation resumes after the pointer leaves |
| AC-033 **(new)** | the bar is rotating | keyboard focus enters any control in the bar and stays 8 s | the shown message does not change during those 8 s |
| AC-034 **(new)** | the bar is rotating | the shopper activates "หยุดข้อความอัตโนมัติ" | the message stops changing (checked for 8 s), the button is now named "เล่นต่อ"; activating it again resumes rotation and restores the first name |
| AC-035 **(new)** | the visitor's system asks for reduced motion | any page is open 8 s | the message never changes by itself, "ข้อความถัดไป" changes it within one animation frame, and no pause button is rendered |

### US-02 — Desktop header and nav
As a shopper on a computer I want the header laid out like the shop's current site so that it feels familiar.

| AC ID | Given | When | Then |
|-------|-------|------|------|
| AC-003 **(changed)** | the window is 1280 px wide, the page is scrolled to the top | the shopper looks at the header | it is 70 px high; the logo (110 px wide, ref) is at the left, the nav sits between logo and icons with its horizontal centre within 2 px of the window centre, and the four icons (ค้นหา, บัญชีของฉัน, รายการโปรด, ตะกร้าสินค้า) end at the right in that order with 5 px (ref) between them |
| AC-004 **(changed)** | the window is 1280 px wide | the shopper reads the nav | six links in this order with these labels and targets: หน้าแรก `/`, สินค้าทั้งหมด `/products/`, ผลิตภัณฑ์บำรุงผิว `/product-category/skincare/`, ผลิตภัณฑ์เพื่อสุขภาพ `/product-category/product-health/`, ผลิตภัณฑ์อาหารเสริม `/product-category/healthy/`, บทความ / รีวิวผลิตภัณฑ์ `/products/` (no blog exists; Q-07); labels are 15 px, weight 600 (DESIGN) |
| AC-005 **(changed, to calibrate)** | the window is exactly 1200 px wide | the shopper looks at the header | the desktop layout of AC-003 is shown (the reference switches at 1200), the six nav links are on one line, none is clipped, and the nav is at least 16 px from the logo and from the icons |
| AC-036 **(new)** | the window is exactly 1199 px wide | the shopper looks at the header | the mobile header is shown (ref: below 1200): "เมนู" button at the left, centred logo, account and cart at the right, no nav row, no search, no wishlist; height 64 px |
| AC-037 **(new, to calibrate)** | `/` is open at 1280 x 800 (and again at 360 x 800) | the shopper scrolls down 600 px | the header is fixed at the top of the window (its top is 0), keeps its 70 px (64 px at 360) height and is opaque in the page colour so content never shows through; the bar has scrolled away; scrolling back to the top puts the header under the bar again with no jump in the content (ref settings: sticky on, mobile sticky on, "on down"; whether it hides when scrolling up is read from the live site) |
| AC-038 **(new, to calibrate)** | the window is 1280 px wide | the pointer rests on a nav link | the link shows its hover state as measured on the live site (colour or underline; value recorded in `02b-ux.md`); the state differs from the resting state and moves no other element |
| AC-039 **(new)** | the menu is open at 1000 px wide | the window is widened to 1200 px | the menu closes, scrolling is unlocked and the desktop header of AC-003 is shown (the old crossing point 1024 px becomes 1200 px) |
| AC-047 **(new)** | `/` is scrolled down so the header is fixed (AC-037) | the shopper presses Tab until a link lower on the page gets focus | the focused element is not covered by the header: its top edge is at or below the header's bottom edge |

### US-03 — Mobile menu drawer
As a shopper on a phone I want the menu to slide in from the left like the current site so that I can reach a category in two taps.

| AC ID | Given | When | Then |
|-------|-------|------|------|
| AC-006 **(changed)** | the window is 360 px wide | the shopper activates "เมนู" | a panel opens with its left edge at x = 0, 306 px wide (85 % of the window, at most 320 px; ref gives no width: to calibrate), full window height, and a backdrop covers the rest; its first row is a navy band with 15 px / 600 white title "เมนู" and a "ปิดเมนู" button at the right (ref: padding 15 px top and bottom, 30 px sides); below it the six links of AC-004, each row at least 48 px high |
| AC-007 | the menu is open | the shopper taps the backdrop | the menu closes and focus returns to the "เมนู" button |

### US-04 — Home first screen
As a shopper I want the promotion banners straight under the header so that I see current campaigns first.

| AC ID | Given | When | Then |
|-------|-------|------|------|
| AC-008 **(changed)** | `/` is open | the shopper looks at the content under the header | the banner carousel is the first content block and no hero card is rendered; the rest of the page keeps its heading order (สินค้าขายดี, เลือกช้อปผ่านหมวดหมู่, the three category sections, …) |
| AC-009 **(changed)** | `/` is open | the shopper steps through the banners with "ถัดไป" | seven banners appear in the reference's order of source image: 15xparn, 3011002600001, Banner15771_0, imageM20-2_0, pmbanner, 1-1-web-4, banner-laura; each image has a non-empty alt |
| AC-040 **(new)** | a banner is shown | the shopper looks at it and activates its button | the banner has one white pill button "ช้อปเลย" centred at its bottom edge, 25 px (ref) above the bottom edge; activating it goes to `/products/` (the reference's seven brand pages do not exist; log in design section 2); the image itself is not a link; the button is at least 44 px high below `lg`, 24 px from `lg` |
| AC-010 | the window is 360 px wide, banner 1 is shown | the shopper looks at the carousel | exactly one banner is visible, in a square box showing the whole image, with 15 px of space either side of it |
| AC-011 | the window is 768 px wide | the shopper looks at the carousel | exactly two banners are visible side by side in square boxes, 15 px apart |
| AC-012 | the window is 1280 px wide | the shopper looks at the carousel | exactly three banners are visible side by side in square boxes, 16 px apart, and the carousel is no taller than one banner |
| AC-041 **(new)** | any banner is visible | the shopper looks at its corners | each banner box has 12 px rounded corners (ref `--gz-image-rounded`) and the image is clipped to them |
| AC-013 **(changed)** | the last banner is the last one visible | the shopper activates "ถัดไป" | the carousel continues in the same direction to banner 1 (it enters from the right while the last moves out to the left; no backward sweep through all banners); from banner 1, "ก่อนหน้า" shows the last banner; each press moves exactly one banner; neither arrow is ever disabled |
| AC-014 | `/` has been open 5 seconds with the pointer outside the carousel, no focus in it, no reduced-motion setting | nothing is touched | the visible banners moved on by one banner after at least 2.5 s and at most 5 s, and keep moving one banner about every 3 s (ref: delay 3000 ms, speed 800 ms) |
| AC-015 | autoplay is running | the pointer rests on the carousel for 8 s | the visible banners do not change during those 8 s, and autoplay resumes after the pointer leaves (ref: pause on hover) |
| AC-016 | autoplay is running | keyboard focus enters any control in the carousel and stays 8 s | the visible banners do not change during those 8 s |
| AC-017 | autoplay is running | the shopper activates "หยุดเลื่อนอัตโนมัติ" | the banners stop moving (checked for 8 s), the button is now named "เล่นต่อ"; activating it again resumes autoplay and restores the first name |
| AC-018 | the visitor's system asks for reduced motion | `/` is open 8 s | the banners never move by themselves, a manual "ถัดไป" changes the banners within one animation frame, no pause button is rendered, and the hover zoom of AC-044 does not happen |
| AC-019 **(changed)** | the window is 1280 px wide and banner 5 is off-screen | the shopper presses Tab until banner 5's "ช้อปเลย" button has focus | banner 5 is fully visible, the page has not scrolled sideways, and focus shows a ring of at least 2 px |
| AC-020 | the window is 360 px wide | the shopper drags the carousel horizontally 150 px, then drags 150 px vertically starting on a banner | the first drag moves one banner; the second scrolls the page and does not move the carousel |
| AC-042 **(new, to calibrate)** | the window is 1280 px wide, first banner shown | the shopper looks at the carousel edges | "ก่อนหน้า" and "ถัดไป" are round buttons laid over the left and right edges of the carousel (not in a row below it), vertically centred within 2 px of the carousel's centre, with a 7 x 11 px chevron (ref); the carousel's height is the same as without them; no arrow rectangle intersects any "ช้อปเลย" button (the reference avoids overlap because its buttons sit at the bottom centre); circle size and colours as measured on the live site |
| AC-043 **(new, to calibrate)** | `/` is open | the shopper activates the dot number 4 | the carousel shows banner 4; seven dots exist under or over the carousel (ref `swiper-pagination`), the dot of the first visible banner is marked as current; each dot is named "ไปที่แบนเนอร์ n" and is at least 44 px high below `lg` (visual size as measured on the live site) |
| AC-044 **(new, to calibrate)** | the window is 1280 px wide, a pointer device, no reduced-motion setting | the pointer rests on a banner | its image scales up inside the clipped box (ref class `gz-hover-zoom`; scale and duration as measured on the live site) and returns when the pointer leaves; the box size does not change |

### US-05 — One source for shipping and payment wording
**AC-021 (withdrawn).** The bar no longer states shipping or payment terms (AC-001), so there is nothing to compare. The shared block `src/config/policy.ts` of outline section 3 is still created in this part for P-04, but no AC of P-01 uses it. The old finding F-01 (free shipping versus FAQ) therefore stays with P-04.

### US-06 — Footer shell
As a shopper I want the bottom of every page to be framed as on the shop's current site.

| AC ID | Given | When | Then |
|-------|-------|------|------|
| AC-045 **(new)** | any page is open at 1280 px wide | the shopper scrolls to the footer | the footer band is white (ref `#FFFFFF`); its columns start 80 px below the band's top edge and end 55 px above the divider (ref `--padding-top:80px; --padding-bottom:55px`); a 1 px divider (ref `#EBEBEB`, token `border`) separates them from the bottom row; the bottom row has 17 px above and 32 px below its text (ref) |
| AC-046 **(new)** | any page is open at 360 px wide | the shopper scrolls to the footer | the columns start 65 px below the band's top edge (ref mobile rule); the divider is the same; the bottom row has 15 px above and 30 px below its text (ref); no horizontal overflow |

## 4. Error / edge cases
| AC ID | situation | expected behaviour | HTTP/UI |
|-------|-----------|--------------------|---------|
| AC-022 | the banner list in config is empty | the banner region is not rendered (no heading, no empty box, no controls, no dots) and the rest of the page renders normally | 200 / empty |
| AC-023 | a banner image file cannot be loaded | that banner's box keeps its square size and 12 px corners and shows the alt text; its "ช้อปเลย" button, neighbouring banners, controls and layout are unaffected | 200 / image error |
| AC-024 **(changed)** | the menu is open at 360 px and focus is on the last link | the shopper presses Tab, then Shift+Tab | focus goes to "ปิดเมนู", then back to the last link (focus cannot reach the page behind the backdrop) | 200 / drawer |

Not applicable by design: failed save and malformed saved record (nothing is read from or written to storage); change made elsewhere (no editable record); loading / no-permission states (every part here is static public content).

## 5. Non-functional
| AC ID | type | measurable criterion |
|-------|------|----------------------|
| AC-025 **(changed)** | responsive / accessibility | at 360, 768 and 1280 px wide `/` has no horizontal overflow; below 1024 px every link and button on `/` (drawer rows, bar link and pause button, banner arrows, dots, "ช้อปเลย" buttons, banner pause button) is at least 44 px high, from 1024 px at least 24 px; no two targets overlap, except that an arrow may overlap banner image area but never another target |
| AC-026 **(changed, to calibrate)** | performance | cumulative layout shift of `/` at 360 and 1280 px is below 0.1 with banners, autoplay, bar rotation, the drawer and a 600 px scroll (sticky header) present; measured by the existing sweep in `e2e/design-quality.spec.ts` and `e2e/home-quality.spec.ts` |
| AC-027 | privacy / assets | every resource on `/` comes from the app's own host; every file in `public/home/` is at most 300 KB and the image manifest and the folder match one to one |
| AC-028 | first screen at 360 | at 360 x 800 the first banner, from its top edge to its bottom edge, lies inside the window without scrolling (bar 44 + header 64 + 15 + banner 330 = 453 px by calculation) |
| AC-029 | first screen at 1280 | at 1280 x 800 the three visible banners lie completely inside the window without scrolling (bar 42 + header 70 + about 390 px by calculation) |

## 6. Assumptions and open questions
Answered by the ruling of 2026-12-02 (no longer open):
| old # | question | answer |
|---|---|---|
| Q-01 | bar messages | the reference's three, incl. the 11.11 sale and the coupons (AC-001) |
| Q-02 | bar rotation | rotates by itself like the reference, with a pause button and reduced-motion handling (AC-031..AC-035) |
| Q-03 | banner autoplay | as before (AC-014..AC-018) |
| Q-04 | banner links and "ช้อปเลย" | the button as in the reference, linking to the nearest existing page (AC-040) |
| Q-05 | header breakpoint | 1200 px, sticky as in the reference (AC-005, AC-036, AC-037) |
| Q-06 | hero cards | removed (AC-008); footer shell as in the reference (AC-045, AC-046), footer content stays P-04 |

Open:
| # | question | default if unanswered | impact if wrong |
|---|----------|-----------------------|-----------------|
| Q-07 | The reference menu item "บทความ / รีวิวผลิตภัณฑ์" points at `/blogs`; no blog exists (outline Q-04 had it omitted; the ruling brings it back) | shown, links to `/products/` (log in design section 2) | a visitor expecting articles lands on the product list; the target changes in config when a blog exists |
| Q-08 | "11.11 Sale เริ่มแล้ว" and the ฿150 / ฿300 coupon messages are dated, unconfirmed offers (today is 2026-12-02); coupon effects belong to WooCommerce (finance profile) | shown exactly as the reference, as plain text; the storefront computes and applies nothing | if the offers are not honoured the bar misleads shoppers; a config edit removes them. Owner takes responsibility for the claims by the ruling |
| Q-09 | Sticky details not in the saved file: does the header hide when scrolling up ("on down"), and what does the stuck header look like | stays visible in both directions on a white band, no shadow (AC-037) | a calibrate step or one PATCH of AC-037 |
| Q-10 | Values only in the live site's external CSS (arrow and dot sizes, hover colours, zoom scale, drawer width) | measured from the live public CSS before the build (AC marked `(to calibrate)`) | if the live site cannot be read, the nearest `DESIGN.md` values are used and the AC is relaxed by PATCH |
| Q-11 | This part now holds 46 ACs against a budget of 30 | build as one part; if the owner prefers, split into P-01a (bar, header, drawer, sticky, footer shell) and P-01b (banners): proposal in outline section 5 | a long GATE 1 read; no change to behaviour |

Finance profile: no price is computed or shown; coupon amounts in the bar are display text copied from the reference (Q-08).
