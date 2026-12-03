# UX: landing-page-redesign P-01 — shell and hero

> Revised 2026-12-02 for the owner ruling "match `docs/example/landingPage.html` 100%". The reference wins on look and structure. What the reference lacks and WCAG 2.2 AA requires (pause controls, reduced motion, focus ring, target sizes) is added and named as an addition. Values the saved file does not hold stay marked **(to calibrate)**; the calibrate step is the read-only look at the live site's public CSS planned by `tech-lead-plan`. A "provisional" value is what the developer builds until calibration replaces it.

## Reference facts used (read from `docs/example/landingPage.html`)
- Banner widget settings: 3 / 2 / 1 per view, spacing 16 / 15 / 15, autoplay yes, infinite, delay 3000, speed 800, pause on hover, `navigation: both` (arrows and dots), classes `navigation-class--tabletarrows` and `--mobilearrows` (arrows also show on phones).
- Banner slide: image fills the box (`gz-image-rounded`, 12 px, `gz-hover-zoom`, `overflow-hidden`); the only link is the button "ช้อปเลย" (`gz-button-light`, `align-items-end justify-content-center`, summary padding 25 px, mobile bottom padding 32 px).
- Arrows are `swiper-arrows` siblings of the swiper box (so they float over its left and right edges), chevron 7 x 11 px, never disabled. Dots are `swiper-pagination` bullets, one per banner, clickable; **only the current bullet has `tabindex="0"`**, the others are pointer-only.
- Bar: slide text 13 px with `px-20`, `swiper-button-text` arrows left and right. Drawer: header `bg-primary py-15 px-30`, title 15 px semibold. Header sticky `1`, mobile sticky `1`, sticky on "down" (whether it hides on scroll up is not in the file: default below).

## 1. Users and top tasks
| role | top tasks, most frequent first | context |
|---|---|---|
| any visitor (no login) | 1. see current campaigns on arrival; 2. open a campaign ("ช้อปเลย"); 3. reach a category from the menu; 4. read the bar offers; 5. step through or stop the motion | mostly phone at 360 px, one thumb, first visit, short session; desktop Chrome/Safari secondary; some visitors use keyboard or ask for reduced motion |

## 2. Navigation and page inventory
| page | reached from | purpose |
|---|---|---|
| `/` (first screen only in this part) | logo, "หน้าแรก", direct | banners first, then the sections of later parts |
| `/products/`, `/product-category/<slug>/` | nav (from 1200 px), drawer rows (below 1200 px), every "ช้อปเลย", bar message 3, "บทความ / รีวิวผลิตภัณฑ์" | listing targets; unchanged (link log: design section 2) |

- Every task starts in the bar, header, drawer or banner strip. Back = browser back, or logo / "หน้าแรก". The header stays on screen while scrolling, so the menu is reachable from anywhere in 1 tap or click.

## 3. Task flows
### Flow F-01 — visitor opens a category from the phone menu (below 1200 px)
1. Any page — tap "เมนู" → drawer slides in from the left over the whole window, header included, focus on "ปิดเมนู"
2. Drawer — tap a row → drawer closes, page opens
- Step budget: 2. Recover: Esc, "ปิดเมนู" or a backdrop tap closes it and returns focus to "เมนู". Opened while scrolled down: still covers the window from y = 0.

### Flow F-02 — visitor browses and opens a campaign
1. `/` — banners drift by one about every 3 s, no action needed
2. Pointer or focus on the section → drift stops; leaving resumes it (unless the visitor pressed pause)
3. "ถัดไป" / "ก่อนหน้า" / a dot / drag → moves; "ช้อปเลย" on a banner → `/products/`
- Step budget: view 0; next banner 1; a chosen banner by dot 1 (pointer); open a campaign 1; stop motion 1.
- Fail: a broken image shows its Thai alt in the same square; button, arrows, dots still work.

### Flow F-03 — visitor reads the bar
1. Any page — the bar rotates by itself; the visitor may press "ข้อความถัดไป" / "ข้อความก่อนหน้า", "หยุดข้อความอัตโนมัติ", or the "คลิกที่นี่" link in message 3; "ปิด" removes the bar (existing).
- Step budget: 0 to read all three; 1 per manual step.

### Flow F-04 — keyboard visitor crosses the home first screen
1. Tab from the skip link → bar controls → logo → nav (or "เมนู") → four icons → banner buttons 1..7 → "ก่อนหน้า" → "ถัดไป" → the current dot → pause. Tab stops through the banner block: 7 + 2 + 1 + 1 = 11.
- Autoplay is already stopped by focus. A focused control is never under the sticky header.

## 4. Screen specs
Modelled on: the reference page (binding) and the shell of the built storefront; only differences are listed.

### S-01 — Home first screen (bar, header, banners)
- Primary action: "ช้อปเลย" on a banner (exactly one per banner; header, bar and carousel controls are navigation or secondary).
- Information hierarchy: 1) banner image with its button 2) logo and nav 3) bar text 4) arrows and dots.
- Layout pattern: carousel strip, content width. 1 / 2 / 3 banners per view at 0 / 768 / 1024 px; the header switches layout at 1200 px.
- **Banner slide.** Square box, 12 px corners, white pill "ช้อปเลย" centred at the bottom edge, 25 px above it. The image is not a link and not focusable.
- **Arrows over the banners** (reference). Round buttons on the left and right edges of the strip, vertically centred, chevron 7 x 11 px. Provisional (to calibrate): 40 px circle from 1024 px, 44 px below, opaque white fill, navy chevron, 10 px from the edge. **Overlap with the button, solved as the reference solves it:** the button sits at the bottom centre, the arrows at the vertical middle on the edges, so at 360 (330 px box) the arrow occupies y 143-187 and x 10-54 or 276-320, the button y 255-305 and about x 115-215: they never meet. The image is not a link, so an arrow can only cover image pixels; promo text under the 44 px at each edge may be hidden, as in the reference (accepted). Arrows are opaque so their contrast does not depend on the image.
- **Dots row.** Directly under the strip, inside the section, 44 px high, reserved from first paint. Seven dots centred, each hit area 28 px wide x 44 px high below 1024 px (24 x 24 from 1024 px); visual dot provisional 8 px (to calibrate): current dot navy and larger or filled, others `muted` outline, so the current dot differs by shape, not colour alone. **Pause button** (addition) at the right end of the same row, 44 px (24 from 1024 px), icon pause or play. At 360: dots 196 px centred, pause 44 px at the right edge: no overlap. First screen at 360 = bar 44 + header 64 + 15 + banner 330 + dots row 44 = 497 px, inside 800.
- Header (from 1200 px): logo left, six links centred, four icons right; nav 15 px / 600; hover (AC-038, to calibrate) provisional: 2 px underline, colour unchanged, no layout move; current page: `aria-current="page"` plus 2 px underline. Stuck header: opaque page colour, no shadow, stays visible when scrolling up (Q-09 default), under the drawer and backdrop.
- States:
  | state | content | next action offered |
  | loading | not applicable: no data read; banner 1 is eager in its reserved square | none needed |
  | empty | banner region absent (no heading, box, arrows, dots); page starts at the next section | scroll; nav works |
  | error | the failed banner shows its Thai alt in its square box; its button stays | other banners, arrows, dots, button |
  | no permission | not applicable | |
  | success | banners moving, or stopped as the visitor left them | pause / play, arrows, dots, "ช้อปเลย" |

### S-02 — Mobile menu drawer (below 1200 px)
- Primary action: choose a category row.
- Hierarchy: navy title band (15 px / 600 white "เมนู" left, "ปิดเมนู" right, padding 15 x 30 px), then six rows, at least 48 px high, divided by `border-border`, labels wrap rather than clip; current row bold with `aria-current`.
- Layout: left drawer, 85 % of the window, at most 320 px (provisional, to calibrate), backdrop beside it. Modal dialog named by the title.
- States: loading, empty, error, no permission: not applicable (static config). Success: closed, focus back on "เมนู" (Esc, backdrop, "ปิดเมนู") or on the new page (link).

### S-03 — Announcement bar and footer shell (every page)
- Primary action: none (information); the link "คลิกที่นี่" in message 3 is the only action in a message.
- Bar controls in DOM order: previous, messages, next, pause (addition, hidden with reduced motion), close. Text 13 px white; slide padding 20 px each side (reference), reduced to 8 px below 768 px if message 3 does not fit in two lines at 360 (UX-015); no control is hidden to make room.
- Footer shell: only the band, paddings and divider of AC-045 / 046; no content decision here.
- States: bar loading / empty / no permission: not applicable; error: not applicable; success: current message, rotating or stopped. Dismissed: bar absent, focus on the logo (existing).

## 5. Interaction rules
- **Autoplay and pause** (new, one rule for bar and banners; `src/components/useAutoplayPause.ts` per design section 4). Runs only when reduced motion is not requested. Stops while the pointer is over the section, while focus is inside it, and after the visitor presses pause. The pause press is **not** undone by mouse-leave or blur; only the same button resumes it. The button shows icon plus name ("หยุดเลื่อนอัตโนมัติ" / "หยุดข้อความอัตโนมัติ" ↔ "เล่นต่อ"), so state is not colour alone. With reduced motion no pause button is rendered and nothing moves.
- **Arrows, dots and loop** (new, `src/components/home/BannerCarousel.tsx`). Arrows are never disabled; the loop continues in the same direction. Dots: current dot is the only dot in the Tab order (as the reference); the others are reached by pointer or touch, and the arrows are the keyboard route to every banner. Current dot carries `aria-current="true"`.
- **Announcements** (new, same file). The `role="status"` region announces "n จาก 7" for visitor-made moves only (arrow, dot, key), never for autoplay. The bar's `aria-live` is `off` while rotating, `polite` when paused or reduced.
- **Keyboard** — Tab order = DOM order: banner buttons, "ก่อนหน้า", "ถัดไป", current dot, pause. Tab onto an off-screen banner button scrolls it fully into view without sideways page scroll. Duplicate loop slides are not focusable. Enter / Space activate; no arrow-key handling, no trap.
- **Focus ring** — the global 2 px navy ring (`:focus-visible`), white on navy (`.on-navy`). Controls drawn over an image (arrows, "ช้อปเลย", dots on page colour) use the **inset** ring variant already used by product cards (DESIGN s3 exception), so the ring is drawn on the button's own fill and its contrast does not depend on the image behind.
- **Sticky header and focus** — `html` carries `scroll-padding-top` equal to the header height (64 px, 70 px from 1200 px), so a focused element is never behind the header. Z order: content < header (30) < drawer and backdrop (40).
- **Drawer** (rebuilt, `src/components/shell/MobileMenu.tsx`) — modal: focus to "ปิดเมนู" on open, Tab / Shift+Tab loop inside, Esc / backdrop / "ปิดเมนู" close and return focus to "เมนู", a link closes it, page scroll locked. Slide-in motion only without reduced motion. Closes by itself when the window reaches 1200 px.
- **Hover zoom** — image scale inside the clipped box on hover-capable pointers only; scale and duration (to calibrate; provisional 1.05 over 300 ms); off with reduced motion.
- **Touch** — horizontal drag moves one banner; vertical drag scrolls the page.
- **Inert icons** (ค้นหา, บัญชีของฉัน, รายการโปรด, ตะกร้าสินค้า) — existing: `src/components/shell/IconButton.tsx`. Announcement bar close — existing: `src/components/shell/AnnouncementBar.tsx`.
- Feedback: none needs a toast; state change is the feedback.

## 6. Content and locale
- Thai, friendly, polite (`.agent/project.md` Voice). Labels name the result and keep one name: "ก่อนหน้า", "ถัดไป", "ไปที่แบนเนอร์ n", "หยุดเลื่อนอัตโนมัติ" / "หยุดข้อความอัตโนมัติ" ↔ "เล่นต่อ", "เมนู", "ปิดเมนู", "ช้อปเลย" (the glossary word, one name on every banner). The reference's English names ("Menu", "Previous slide") are replaced by Thai; the visible text is the start of the accessible name.
- New strings in `src/config/strings.ts` as design section 2 lists; bar messages and link in `src/config/announcements.ts`, never typed twice.
- Bar message texts are the owner's reference copy, shown as plain text (Q-08). Amounts print as `฿150`, `฿300` as in the reference.
- Banner alt: `แบนเนอร์โปรโมชั่น 1577shop <n>` (design); the button's name adds `ช้อปเลย` first.
- Nav labels exactly as AC-004, 15 px / 600; Thai line-height 1.4 or more; nothing clipped mid-word, nav labels one line by width. Dates: none.

## 7. Accessibility (WCAG 2.2 AA)
- Contrast from tokens: white on navy `#001e45` about 16.5:1 (bar, drawer title); navy on page `#f8fafc` about 15.8:1; arrow chevron navy on opaque white; inactive dots `muted #666666` on page about 5.3:1; "ช้อปเลย" navy on white.
- Focus visible on every control, never clipped by the strip's edge (2.4.7); not hidden by the sticky header (2.4.11).
- Names: arrows, dots, pause, menu, close and the four header icons have Thai accessible names; carousel region `aria-label="แบนเนอร์โปรโมชั่น"`.
- Status not by colour alone: current dot differs by shape; current nav item underlined plus `aria-current`; paused state changes icon and name.
- 2.2.2 Pause, Stop, Hide: both auto-moving blocks (bar, banners) can be stopped by a visible control, and stop on hover and focus. Under reduced motion nothing moves (2.3.3).
- Targets: 44 px high below 1024 px, 24 px from 1024 px (project rule; dots 28 px wide below 1024 px, widths below 44 allowed because the project rule fixes height and 2.5.8 needs 24).
- Layout holds at 360 px with no sideways scroll; no two targets overlap, except arrows over image area.

## 8. UX acceptance criteria
| UX ID | Given | When | Then |
|-------|-------|------|------|
| UX-001 | `/` at 360 x 800 | the page loads | the "เมนู" button, the first banner with its "ช้อปเลย" button, and the dots row with the pause button all lie inside the window without scrolling |
| UX-002 | `/` at 1280 x 800 | the page loads | the three banners and the dots row lie inside the window without scrolling |
| UX-003 | `/` at 360 and 1280 | the dots row is measured | it lies below the swiper box and overlaps no banner, arrow or button; seven dots, then the pause button, appear in this DOM and visual order |
| UX-004 | `/` at 360, banner 1 shown | the visitor wants banner 4, the next banner, or to open a campaign | each takes exactly one tap (dot 4, "ถัดไป", "ช้อปเลย") |
| UX-005 | the phone menu closed, any page | the visitor opens it and picks a category | the category page is open after 2 taps |
| UX-006 | the drawer is opened by "เมนู" | the dialog is inspected | exactly one element has dialog role and `aria-modal="true"`, named "เมนู", and focus is on "ปิดเมนู" |
| UX-007 | the drawer is open | Esc, "ปิดเมนู" or the backdrop closes it | focus is on "เมนู" in all three cases |
| UX-008 | the current page is a nav target | the nav or the drawer is read | that item has `aria-current="page"` and a non-colour mark; no other item has either |
| UX-009 | the banners paused by the button (and, in a second run, the bar paused by its button) | the pointer enters and leaves, focus enters and leaves, then 8 s pass | nothing moved and the button still reads "เล่นต่อ" |
| UX-010 | autoplay running, no interaction | the live region is watched for 10 s | it gets no new text; after one manual "ถัดไป" or dot press it names the new position |
| UX-011 | any control of S-01, S-02, S-03 (arrows, dots, "ช้อปเลย", pause, bar controls) | it is focused by keyboard | a ring of at least 2 px is visible, with contrast 3:1 or more against its own fill and, on navy, white |
| UX-012 | reduced motion on, `/` at 360 | the page is open 8 s, then the drawer is opened and a dot pressed | no pause button exists in the bar or the banners, nothing moved by itself, no hover zoom, the drawer plays no slide animation, the dot press changes the banner within one frame |
| UX-013 | the nav at 1200 and 1280 | the pointer rests on a link | it shows the hover mark (provisional 2 px underline, colour unchanged) and no other element moves |
| UX-014 | `/` scrolled 600 px at 360, header stuck | the visitor taps "เมนู" | the drawer top edge is at y = 0, the backdrop covers the stuck header, and the page behind does not scroll |
| UX-015 | any page at 360 with message 3 shown | the bar is measured | message and link text sit inside the 44 px bar in at most two lines, none clipped, no horizontal overflow, and previous, next, pause and close are all present |

## 9. Traceability and conflicts
| UX ID / pattern | screen | component or file |
|---|---|---|
| UX-001..004, 009..012; arrows, dots, loop, autoplay, announcements | S-01 | `src/components/home/BannerCarousel.tsx`, `src/components/useAutoplayPause.ts` |
| UX-009 (bar), 015 | S-03 | `src/components/shell/AnnouncementBar.tsx` |
| UX-005..007, 014; drawer | S-02 | `src/components/shell/MobileMenu.tsx` |
| UX-008, 013 | S-01, S-02 | `src/components/shell/NavLink.tsx`, `Header.tsx` |
| UX-011; inset ring, scroll-padding | all | `src/app/globals.css` (`:focus-visible`, `.on-navy`, inset variant per DESIGN s3 exception) |

- Earlier conflict (arrows in a row under the strip versus overlay) is **closed in favour of the reference**: overlay arrows, dots under the strip; the clash with banner links no longer exists because the image is not a link and the button sits at the bottom centre.
- Additions to `02-design.md` section 4, no contradiction: pause button at the right end of the dots row (design left it to `ux`); only the current dot is tabbable (design silent); inset focus ring for controls over images; bar slide padding falls back to 8 px below 768 px only if UX-015 fails.
- Open for calibration (provisional values above): arrow circle size and offset, dot size, hover zoom scale and duration, nav hover mark, drawer width, whether the stuck header hides on scroll up (default: stays). Any change must keep UX-001, 011, 014 and the target sizes.
- Conflicts with 02-design.md the ownership rule cannot settle: none.

## 10. Calibrated values (T-001)
Read on 2026-12-02 from the public home page HTML of https://1577shop.co.th and its linked public stylesheets (no API, no login, no cookies). Short names: `base.min.css` = `/wp-content/themes/glozin/assets/css/base.min.css`; `theme.min.css` = `/wp-content/themes/1577shop/assets/css/theme.min.css`. Where a value is `not readable`, the provisional value in sections 1-9 stays. Any adopted value must still keep UX-001, 011, 014 and the target sizes (so the live arrow and dot sizes are visual sizes only; hit areas stay as specified).

| # | Value | Live value | Source | Decision |
|---|---|---|---|---|
| 1a | Banner arrow circle diameter | 50 px (`calc(50/16*1rem)`) default for `.swiper .swiper-button`; the banner widget may override it in per-widget Elementor CSS that is not in the linked files | `base.min.css` `.swiper .swiper-button` | Visual circle 50 px is the live default but the exact banner size is not readable; keep provisional (40 px from 1024 px, 44 px below) |
| 1b | Arrow offset from the edge | 10 px (`margin-inline-start/end:10px` on hover; arrows are `opacity:0` until the carousel is hovered, then 1) | `base.min.css` `.swiper:hover>.swiper-button.swiper-button-prev/next` | Offset 10 px confirmed. The hover-only reveal is NOT adopted: arrows stay always visible (touch and keyboard users cannot hover) |
| 1c | Arrow fill, border, chevron colour | fill `#ffffff`, border 1 px `#ebebeb`, chevron `#111111`, radius 50 %; hover: fill `#111111`, border `#111111`, chevron `#ffffff`; transition .4 s | `base.min.css` `.swiper .swiper-button` (`--gz-arrow-*`) | Adopt white fill and 1 px light border; chevron in navy (`#001e45` is the site's `--gz-color-dark`, theme override); hover inverts to navy fill, white chevron |
| 1d | Arrow mobile versus desktop | one size at all widths in the linked CSS; mobile and desktop visibility switched by `navigation-class--mobilearrows/--mobileboth` classes only | `base.min.css` `.navigation-class--mobile*` | Keep provisional split (44 px below 1024 px, 40 px from) |
| 2a | Dot visual size | inner dot 5 px (`--swiper-pagination-dot-width/height: calc(5/16*1rem)`), colour `#111111`, opacity .4 when not current | `base.min.css` `.swiper .swiper-pagination-bullets` and `::after` | Adopt 5 px visual dot; hit area unchanged (28 x 44 below 1024 px, 24 x 24 from) |
| 2b | Current-dot look | opacity 1 plus a 1 px `#111111` ring around it: bullet box 19 px (non-small) or 25 px, circle `::before` scaled from .3 to 1 | `base.min.css` `.swiper-pagination-bullet-active::before/::after` | Adopt dot plus 1 px ring (differs by shape, not colour alone, as UX required); ring diameter 19 px |
| 2c | Dot gap | `--swiper-pagination-bullet-horizontal-gap: 0` (spacing comes from the 19 px bullet box); gap from the strip 20 px (`--gz-swiper-pagination-spacing`) | `base.min.css` `.glozin-carousel--elementor` | Adopt 0 gap between 19 px boxes; the dots row stays 44 px high as specified |
| 3 | `gz-hover-zoom` scale and duration | `scale(1.05)` (`--gz-zoom-transform`); transition `transform 0.5s ease` (the categories carousel overrides to `0.4s cubic-bezier(.3,1,.3,1)`); active only at `min-width:1025px`, `pointer:fine`, `prefers-reduced-motion:no-preference` | `base.min.css` `.gz-hover-effect`, `.gz-hover-zoom ... :hover`; `elementor.min.css` `.glozin-categories-carousel__thumbnail.gz-hover-zoom` | Scale 1.05 confirmed; duration 0.5 s ease (was provisional 300 ms); hover only from 1025 px with a fine pointer and no reduced motion |
| 4 | Nav link hover | colour changes to `--gz-color-primary` `#74cee2` (site theme); from 1025 px with hover and no reduced motion also a 1 px `currentColor` underline that draws left to right over `.5s cubic-bezier(.3,1,.3,1)`, `background-size` only, no layout move | `base.min.css` `.primary-navigation .nav-menu>li>a:hover`, `.nav-menu li.menu-item>a:hover`; `theme.min.css` `--gz-color-primary` | Adopt the 1 px underline (provisional was 2 px); colour change to `#74cee2` NOT adopted alone because it fails text contrast on the page colour: keep link colour, underline carries the state. Current page keeps `aria-current` plus underline |
| 5 | Drawer width at 360 and 768 | not readable: the mobile menu panel width is not in the linked stylesheets (set in a file or inline style not fetched) | searched `base.min.css`, `style.css`, `theme.min.css`, `elementor.min.css` for panel width: no match | not readable; provisional stays: 85 % of the window, at most 320 px (306 px at 360, 320 px at 768) |
| 6a | Stuck-header background and shadow | not readable: no sticky-state background or shadow rule in the linked files (only checkout and product mobile overrides: `box-shadow:none`, which are not the home page) | `theme.min.css` `.site-header__mobile` rules (checkout, single-product only) | not readable; provisional stays: opaque page colour, no shadow |
| 6b | Hides on scroll up? | the theme script options say `header_sticky: "1"` and `header_sticky_on: "down"` (sticky behaviour keyed to scrolling down); the exact hide or show rule is in theme JavaScript, not read | inline `glozinData` in the home page HTML | not readable with certainty; provisional stays: stays visible when scrolling up (Q-09 default) |
| 7 | Footer top padding at 768-1023 px | not readable: no footer padding rule found in the linked files | searched `base.min.css`, `style.css`, `theme.min.css` for footer padding: only `.widget_shopping_cart_footer` (mini cart, not the page footer) | not readable; provisional stays: the `md` step |
| 8 | Nav link gap at 1200 px | each top-level item has `padding: 0 17px` (so 34 px between link texts; first item has no start padding, last none at the end) | `base.min.css` `.primary-navigation .nav-menu>li` | Adopt 34 px between link texts at 1200 px (17 px each side); the six links must still fit in the 1200 px row |

Not readable (provisional stays): 1a (exact banner arrow size), 5 (drawer width), 6a (stuck-header look), 6b (hide on scroll up), 7 (footer padding 768-1023).
