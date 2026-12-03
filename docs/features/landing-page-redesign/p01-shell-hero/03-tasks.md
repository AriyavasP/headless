# Tasks: landing-page-redesign P-01 — shell and hero

Checkpoint after every task: `pnpm typecheck && pnpm build`.
Playwright builds and serves on port 3100 and shares `.next`, so **run tasks one at a time** (the order below is the build order; no task is parallel). Stop any server you start by its `next-server` PID. Never stop the owner's `pnpm dev` on port 3000.
Unit test: `pnpm vitest run <path>`. E2E: `pnpm exec playwright test <path>` (desktop 1280x800 runs every spec; the mobile project runs only `*.mobile.spec.ts`; set a 360 viewport inside a desktop spec for phone checks).
Tests hard-code the AC's values; they never import the config being checked, except where a task says so. Select by role, text or `data-testid`, never by a Tailwind class string.

**Clean cut for a P-01a / P-01b split (outline s5).** P-01a = T-001 to T-009 (calibration, tokens, bar, drawer, header, sticky, footer shell). P-01b = T-010 to T-015 (banners). T-016 and T-017 run after both. T-001 calibrates the banner values too, so a split keeps T-001 in P-01a.

## Order
T-001 → T-002 → T-003 → T-004 → T-005 → T-006 → T-007 → T-008 → T-009 → T-010 → T-011 → T-012 → T-013 → T-014 → T-015 → T-016 → T-017

## Coverage
| design element | where defined | created / edited by |
|---|---|---|
| calibrated values (arrow, dot, zoom, nav hover, drawer width, stuck header, footer 768-1023) | ux s9 "Open for calibration", req Q-10 | T-001 (new section 10 in `02b-ux.md`) |
| D-1 `--radius-banner: 12px` (`rounded-banner`) | design head, D-1 — **Grep: not in `globals.css`** | T-002 (new) |
| D-2 `--breakpoint-nav: 75rem` (`nav:`) | design head, D-2 — **Grep: not in `globals.css`** | T-002 (new) |
| D-3 sticky z-layer 30 (DESIGN s2 line 71 and s8 line 106 reversed) + `html` `scroll-padding-top` 64 / 70 px | design head D-3, s4 Header | T-002 (new rule in `@layer base`; header class in T-008) |
| D-4 divider drawn with existing `border` token | design head D-4 | T-002 (DESIGN.md note), T-009 (class) |
| `src/config/menu.ts` six items | design s2 | T-003 |
| key by `label` in `Header.tsx` / `MobileMenu.tsx` (two items share `/products/`) | design s2 | T-003 (Header key), T-007 (MobileMenu key) |
| strings `menuTitle`, `bannerPause`, `barPause`, `autoplayPlay`, `bannerShopNow(alt)`, `bannerDot(n)` | design s2 "New strings" | T-004 (new) |
| `src/config/policy.ts` `shopPolicy` | design s2, req AC-021 withdrawn | T-004 (new, unused by P-01 code) |
| `useAutoplayPause` (+ `shouldAutoplayRun`, `useReducedMotion`) | design s4 | T-005 (new: `src/components/useAutoplayPause.ts`) |
| pause, play, 7x11 chevron icons | design s4 (pause glyph "ux draws it"), ux s4 S-01 | T-005 (new in `src/components/icons.tsx`; Grep: only `PrevIcon`, `NextIcon`, `CloseIcon`, `MenuIcon` exist) |
| `BarMessage`, three messages, `BAR` | design s2 | T-006 |
| `AnnouncementBar` autoplay, pause, link, aria-live, 20 px padding | design s4 | T-006 |
| `NavLink` hover, `markCurrent` prop (duplicate `/products/` href) | design s4 Header, ux S-01 | T-007 |
| `MobileMenu` drawer (panel, backdrop, title band, focus wrap, 1200 crossing) | design s4 | T-007 |
| `Header` sticky, grid, `nav:` | design s4 | T-008 |
| `IconButton` `hideBelowLg` → `hideBelowNav` | design s4 | T-008 |
| `Footer` shell (band, paddings, divider, bottom row) | design s4 | T-009 |
| `src/config/home.ts` seven banners in reference order | design s2 table | T-010 |
| `heroCards`, `HeroCard`, `HeroCards.tsx`, hero in `page.tsx` removed | design s4, s6 | T-011 |
| `page.tsx` comment on `pt-[15px]` (AC-028) | design s4 "Home page" | T-011 |
| `BannerCarousel` rebuild (loop, autoplay, button, overlay arrows, dots, pause, zoom, 12 px corners) | design s4 | T-012 |
| `CarouselControls.tsx` stays for P-02 | design s1 | not touched (still used by `ProductCarousel.tsx`; Grep confirmed the file exists) |
| `ShopCard.tsx` pill classes (copied into the banner button) | design s4 "already in `ShopCard.tsx` line 27" — **Grep: confirmed** (`inline-flex h-[50px] items-center rounded-pill bg-white px-6 text-base text-navy`) | T-012 reads it, does not edit it; `CategoryTiles.tsx` keeps using it |
| inset focus ring variant "already used by product cards" | ux s5 Focus ring — **Grep: confirmed** (`focus-visible:-outline-offset-2` in `ProductCard.tsx` and `BannerCarousel.tsx`) | T-012 reuses it by that class |
| `.on-navy` white ring, `container-page`, `bg-page`, `font-head` (Noto Sans Thai), `buttonClass` | design s4 "existing" — **Grep: confirmed** in `globals.css`, `layout.tsx`, `NavLink.tsx`, `AnnouncementBar.tsx` | reused, not recreated |
| `Autoplay` module in installed `swiper` 14.5.0 | design s1 — **Grep: confirmed** (`node_modules/swiper/modules/autoplay.mjs`) | T-006, T-012 (`import { Autoplay } from "swiper/modules"`) |
| existing strings `heroShop`, `carouselCounter`, `carouselPreviousLabel`, `carouselNextLabel`, `barPrevious`, `barNext`, `barClose`, `menuOpen`, `menuClose` | design s2 — **Grep: confirmed** in `strings.ts` | reused |
| `src/config/announcements.test.ts` | design s6 "new or existing" — **Glob: does not exist** | T-006 (new) |
| `e2e/footer-shell.spec.ts` | design s6 | T-009 (new) |
| test amendments: `menu.test.ts` | design s6 | T-003 |
| `announcements.test.ts`, `e2e/shell-bar.spec.ts`, `e2e/shell-bar.mobile.spec.ts` | design s6 | T-006 |
| `e2e/shell-menu.mobile.spec.ts`, `e2e/design-shell.spec.ts` (drawer cases) | design s6 | T-007 |
| `e2e/shell-header.spec.ts`, `e2e/design-shell.spec.ts` (nav cases) | design s6 | T-008 |
| `home.test.ts`, `home-images.test.ts` | design s6 | T-010 (banners), T-011 (hero removal in `home.test.ts`) |
| `HeroCategory.test.tsx` | design s6 | T-011 |
| `BannerCarousel.test.tsx` | design s6 | T-012 |
| `e2e/home-carousels.spec.ts` | design s6 | T-013 |
| `e2e/home.spec.ts`, `e2e/home-layout.spec.ts` | design s6 | T-014 |
| `e2e/home-quality.spec.ts`, `e2e/design-quality.spec.ts` | design s6 | T-015 |
| `tests/unit/qa.home-page.test.tsx`, `tests/qa.home.spec.ts` | design s6 | T-016 |
| `e2e/listing-category.spec.ts` line 29 (`บำรุงผิว` substring), `tests/qa.p02.spec.ts` line 13 | design s6 "confirm, no edit expected" | T-017 (confirm by running) |
| full-suite regression, incl. `getByRole("banner")` specs with a sticky header | design s6 "Not touched" | T-017 |
| UX-001..004 | ux s8 | T-012, T-013, T-014 |
| UX-005..008, 014 | ux s8 | T-007 (UX-008 current mark in T-007 and T-008) |
| UX-009, 010, 011, 012 | ux s8 | T-006 (bar), T-013 (banners) |
| UX-013 | ux s8 | T-008 |
| UX-015 | ux s8 | T-006 |

**Findings to flag at GATE 1 (no task fills them):**
1. `menu.ts` gives two items the same href `/products/` (สินค้าทั้งหมด and บทความ / รีวิวผลิตภัณฑ์). `NavLink` marks an item current when the path equals its href, so both would carry `aria-current`, against UX-008 ("no other item has either"). T-007 adds a `markCurrent` prop and T-007 / T-008 pass it as true only for the first item with a given href (สินค้าทั้งหมด). This is a small rule the design does not state.
2. The design says `px-5` slide padding in the bar; ux s3 says it may drop to 8 px below 768 px if UX-015 fails. T-006 builds `px-5` and measures; the fallback is one class, allowed inside T-006 if the test fails.
3. `useReducedMotion` returns `false` on the server (pause buttons render in the first paint, so the bar and dots row do not shift); a visitor with reduced motion sees the button vanish once after hydration. `BannerCarousel` used `true` on the server before; T-012 changes it.

## Details

### T-001 — Calibrate the "(to calibrate)" values from the live site (read-only)
- **complexity**: low
- **ACs covered**: `foundation — req s1 "Where the numbers come from", req Q-10, ux s9 "Open for calibration"`; needed by: T-002, T-007, T-008, T-009, T-012, T-013
  - Q-10: Values only in the live site's external CSS (arrow and dot sizes, hover colours, zoom scale, drawer width) are measured from the live public CSS before the build; if the live site cannot be read, the nearest `DESIGN.md` values are used and the AC is relaxed by PATCH.
  - AC-038: the window is 1280 px wide, the pointer rests on a nav link → the link shows its hover state as measured on the live site (colour or underline; value recorded in `02b-ux.md`); the state differs from the resting state and moves no other element.
  - AC-042: ... "ก่อนหน้า" and "ถัดไป" are round buttons laid over the left and right edges of the carousel, vertically centred within 2 px of the carousel's centre, with a 7 x 11 px chevron (ref); circle size and colours as measured on the live site.
  - AC-043: seven dots exist under or over the carousel; each dot is named "ไปที่แบนเนอร์ n" and is at least 44 px high below `lg` (visual size as measured on the live site).
  - AC-044: the pointer rests on a banner → its image scales up inside the clipped box (ref class `gz-hover-zoom`; scale and duration as measured on the live site) and returns when the pointer leaves; the box size does not change.
  - AC-037: the stuck header's look, and whether it hides when scrolling up, are read from the live site (default: stays visible, opaque page colour, no shadow).
  - AC-006: drawer width 85 % of the window, at most 320 px; the reference gives no width, to calibrate.
  - AC-045 / AC-046: the footer top padding between 768 and 1023 px is not in the saved file (design assumes the `md` step).
- **design refs**: head table (D-1..D-4), s4 Header, s4 BannerCarousel, s4 Footer shell
- **ux refs**: s4 S-01, s5 "Hover zoom", s9 "Open for calibration"
- **files touched**:
  - `docs/features/landing-page-redesign/p01-shell-hero/02b-ux.md` (edit: append `## 10. Calibrated values (T-001)` only; do not change sections 1-9)
- **depends on**: —
- **What to do**: fetch only public pages and public CSS of https://1577shop.co.th (the home page HTML, then the stylesheet URLs it links). Never `/wp-json`, never any API, never log in, send no cookies. Do not save the files into the repo; keep scratch output in the scratchpad. Record, one table row per value with the CSS selector or file URL it came from: (1) banner arrow circle diameter, offset from the edge, fill and chevron colour, mobile and desktop; (2) dot visual size, current-dot look, gap; (3) `gz-hover-zoom` scale and transition duration; (4) nav link hover colour or underline; (5) drawer width at 360 and 768; (6) stuck-header background, shadow, and whether it hides on scroll up; (7) footer padding between 768 and 1023 px; (8) nav link gap at 1200 px. If a value cannot be read, write `not readable` and the provisional value from `02b-ux.md` that stays; the report must list them.
- **Definition of Done**:
  - [ ] `grep -c "^## 10. Calibrated values" docs/features/landing-page-redesign/p01-shell-hero/02b-ux.md` prints `1`
  - [ ] `grep -c "wp-json" docs/features/landing-page-redesign/p01-shell-hero/02b-ux.md` prints `0`
  - [ ] `git status --porcelain` lists no changed file other than `02b-ux.md` for this task (this task has no code and no test of its own; its check is the two greps)
  - [ ] each of the eight numbered values above has a row with a source or `not readable`
- **do not touch**: every file under `src/`, `e2e/`, `tests/`, `public/`; sections 1-9 of `02b-ux.md`

### T-002 — Design-lane tokens D-1..D-4: DESIGN.md and globals.css
- **complexity**: low
- **ACs covered**: `foundation — design head D-1..D-4, s4 Header "scroll-padding-top"`; needed by: T-007, T-008, T-009, T-012
  - AC-041: any banner is visible → each banner box has 12 px rounded corners (ref `--gz-image-rounded`) and the image is clipped to them.
  - AC-005: at exactly 1200 px the desktop header is shown (the reference switches at 1200); AC-036: at exactly 1199 px the mobile header is shown.
  - AC-037: the header is fixed at the top of the window when scrolled.
  - AC-045: a 1 px divider (ref `#EBEBEB`, token `border`) separates the columns from the bottom row.
  - AC-047: `/` is scrolled down so the header is fixed → pressing Tab to a link lower on the page, the focused element's top edge is at or below the header's bottom edge.
- **design refs**: head table D-1..D-4, s4 Header ("`html { scroll-padding-top: 64px }` … 70px inside `@layer base`")
- **ux refs**: s5 "Sticky header and focus"
- **files touched**:
  - `src/app/globals.css` (edit)
  - `docs/design/DESIGN.md` (edit)
  - `src/app/tokens.test.ts` (edit)
- **depends on**: T-001
- **Exact change**:
  - `globals.css`, inside `@theme { … }` after `--radius-media: 5px;` add `--radius-banner: 12px;` and `--breakpoint-nav: 75rem;`.
  - `globals.css`, inside `@layer base`, after the `body { … }` rule add `html { scroll-padding-top: 64px; }` and `@media (min-width: 75rem) { html { scroll-padding-top: 70px; } }`.
  - `DESIGN.md`: line 71 (Z-layers) becomes "skip link 50; mobile menu drawer 40; header 30 (sticky); announcement bar 0 (scrolls away)"; line 106 "Header and bar are not sticky (live is not)" becomes "The header is sticky; the bar scrolls away (owner ruling 2026-12-02)"; line 109 (Breakpoints) adds "`nav` 1200 px (`--breakpoint-nav`), the header and drawer switch here"; add a row or line for `--radius-banner: 12px` (banner boxes and their images only; other media keep `rounded-media` 5 px) and a line "divider `#EBEBEB` is drawn with the `border` token `#e6e8eb`, accepted: 5 levels apart per channel (D-4)"; where s8 lists "header and bar not sticky" as a designer's choice, add "superseded 2026-12-02".
  - `tokens.test.ts`: add one `describe` block that reads `css` and asserts `--radius-banner:\s*12px`, `--breakpoint-nav:\s*75rem`, and a `scroll-padding-top: 64px` rule plus a `min-width: 75rem` media rule with `scroll-padding-top: 70px`; the existing cases stay unchanged.
- **Definition of Done**:
  - [ ] `pnpm vitest run src/app/tokens.test.ts src/app/style-rules.test.ts`
  - [ ] `pnpm typecheck && pnpm build`
  - [ ] `grep -c "radius-banner\|breakpoint-nav" docs/design/DESIGN.md` prints at least `2`
- **do not touch**: any `.tsx` file; `.agent/project.md`

### T-003 — Menu config: six items (and unique keys in Header)
- **complexity**: mechanical
- **ACs covered**: AC-004
  - AC-004: the window is 1280 px wide → six links in this order with these labels and targets: หน้าแรก `/`, สินค้าทั้งหมด `/products/`, ผลิตภัณฑ์บำรุงผิว `/product-category/skincare/`, ผลิตภัณฑ์เพื่อสุขภาพ `/product-category/product-health/`, ผลิตภัณฑ์อาหารเสริม `/product-category/healthy/`, บทความ / รีวิวผลิตภัณฑ์ `/products/` (no blog exists; Q-07); labels are 15 px, weight 600.
- **design refs**: s2 `menu.ts`; "`Header.tsx` and `MobileMenu.tsx` key list items by `label`"
- **files touched**:
  - `src/config/menu.ts` (edit)
  - `src/config/menu.test.ts` (edit)
  - `src/components/shell/Header.tsx` (edit: the `key` only)
- **depends on**: T-002
- **Exact change**: `menu.ts` `menuItems` becomes exactly the six `{ label, href }` pairs of AC-004 in that order. `menu.test.ts`: the `toEqual` array becomes the same six pairs, hard-coded. `Header.tsx`: in the desktop nav `menuItems.map`, change `key={item.href}` to `key={item.label}`; nothing else (T-008 rebuilds the rest). `MobileMenu.tsx` is fixed in T-007.
- **Definition of Done**:
  - [ ] `pnpm vitest run src/config/menu.test.ts`
  - [ ] `pnpm typecheck && pnpm build`
- **do not touch**: `MobileMenu.tsx`, e2e specs (they are amended in T-007 and T-008)

### T-004 — Strings and the shared policy block
- **complexity**: mechanical
- **ACs covered**: `foundation — design s2 "New strings" and policy.ts`; needed by: T-006, T-007, T-012
  - AC-017: activating "หยุดเลื่อนอัตโนมัติ" stops the banners; the button is then named "เล่นต่อ".
  - AC-034: activating "หยุดข้อความอัตโนมัติ" stops the message; the button is then named "เล่นต่อ".
  - AC-043: each dot is named "ไปที่แบนเนอร์ n".
  - AC-040: one white pill button "ช้อปเลย" at each banner's bottom edge.
  - AC-006: the drawer title band reads "เมนู".
  - AC-021 (withdrawn): `src/config/policy.ts` is still created for P-04; no P-01 AC uses it.
- **design refs**: s2 (`policy.ts` block, "New strings in `src/config/strings.ts`")
- **files touched**:
  - `src/config/strings.ts` (edit)
  - `src/config/strings.test.ts` (new)
  - `src/config/policy.ts` (new)
  - `src/config/policy.test.ts` (new)
- **depends on**: T-003
- **Exact change**:
  - `strings.ts`: add to the `strings` object `menuTitle: "เมนู"`, `bannerPause: "หยุดเลื่อนอัตโนมัติ"`, `barPause: "หยุดข้อความอัตโนมัติ"`, `autoplayPlay: "เล่นต่อ"`; add exported functions `bannerShopNow(alt: string): string` returning `` `ช้อปเลย ${alt}` `` (use `strings.heroShop` for the first word) and `bannerDot(n: number): string` returning `` `ไปที่แบนเนอร์ ${n}` ``. Existing keys and functions unchanged.
  - `policy.ts`: exactly `export const shopPolicy = { freeShippingThailand: "ส่งฟรีทุกคำสั่งซื้อภายในประเทศไทย", cashOnDelivery: "รองรับการชำระเงินปลายทาง" } as const;`
  - `strings.test.ts`: hard-codes the six new values and `bannerShopNow("x") === "ช้อปเลย x"`, `bannerDot(4) === "ไปที่แบนเนอร์ 4"`. `policy.test.ts`: hard-codes the two values.
- **Definition of Done**:
  - [ ] `pnpm vitest run src/config/strings.test.ts src/config/policy.test.ts`
  - [ ] `pnpm typecheck && pnpm build`
- **do not touch**: any component

### T-005 — Autoplay hook, reduced-motion hook and new icons
- **complexity**: high
- **ACs covered**: AC-016, AC-017, AC-032, AC-033, AC-034, AC-035; foundation for T-006 and T-012 (`needed by: T-006, T-012`)
  - AC-016: autoplay is running → keyboard focus enters any control in the carousel and stays 8 s → the visible banners do not change during those 8 s.
  - AC-017: autoplay is running → the shopper activates "หยุดเลื่อนอัตโนมัติ" → the banners stop moving (checked for 8 s), the button is now named "เล่นต่อ"; activating it again resumes autoplay and restores the first name.
  - AC-032: the bar is rotating → the pointer rests on the bar for 8 s → the shown message does not change during those 8 s; rotation resumes after the pointer leaves.
  - AC-033: the bar is rotating → keyboard focus enters any control in the bar and stays 8 s → the shown message does not change.
  - AC-034: the bar is rotating → the shopper activates "หยุดข้อความอัตโนมัติ" → the message stops changing (checked for 8 s), the button is now named "เล่นต่อ"; activating it again resumes rotation and restores the first name.
  - AC-035: the visitor's system asks for reduced motion → the message never changes by itself, "ข้อความถัดไป" changes it within one animation frame, and no pause button is rendered.
- **design refs**: s1 "Autoplay", s4 `useAutoplayPause` paragraph
- **ux refs**: s5 "Autoplay and pause"
- **files touched**:
  - `src/components/useAutoplayPause.ts` (new)
  - `src/components/useAutoplayPause.test.ts` (new)
  - `src/components/icons.tsx` (edit: add four icons)
  - `src/components/icons.test.tsx` (new)
- **depends on**: T-004
- **Exact change** (names are fixed; later tasks import exactly these):
  - `export function shouldAutoplayRun(s: { reducedMotion: boolean; userPaused: boolean; hovered: boolean; focusInside: boolean }): boolean` returns `!reducedMotion && !userPaused && !hovered && !focusInside`. Pure; this is what the unit test covers.
  - `export function useReducedMotion(): boolean` — `useSyncExternalStore` on `(prefers-reduced-motion: reduce)`, server snapshot `false` (finding 3).
  - `export function useAutoplayPause(swiper: Swiper | null, reducedMotion: boolean): { userPaused: boolean; toggle: () => void; rootProps: { onMouseEnter; onMouseLeave; onFocus; onBlur } }`. State: `userPaused`, `hovered`, `focusInside`. An effect calls `swiper.autoplay.pause()` when `!shouldAutoplayRun(...)`, otherwise `swiper.autoplay.resume()`, calling `.start()` first when it was stopped. `onBlur` clears `focusInside` only when `event.relatedTarget` is outside `event.currentTarget`. `userPaused` changes only through `toggle`; mouse-leave and blur never clear it. With `reducedMotion` true the effect does nothing.
  - `icons.tsx`: add `PauseIcon`, `PlayIcon`, `ChevronPrevIcon`, `ChevronNextIcon`, each `({ className }: IconProps)` with the same shape (decorative `svg`, `aria-hidden`, `currentColor`) as `PrevIcon`. The two chevrons use `viewBox="0 0 7 11"` (ref chevron 7 x 11 px). Existing icons unchanged.
  - `icons.test.tsx`: `renderToStaticMarkup` each new icon; assert it renders an `svg` with `aria-hidden="true"`; assert the chevrons carry `viewBox="0 0 7 11"`.
  - `useAutoplayPause.test.ts`: all 16 combinations of the four booleans against `shouldAutoplayRun` (only the all-false case is true); `useReducedMotion` is exported (import check).
- **Definition of Done**:
  - [ ] `pnpm vitest run src/components/useAutoplayPause.test.ts src/components/icons.test.tsx src/app/style-rules.test.ts`
  - [ ] `pnpm typecheck && pnpm build`
- **do not touch**: `AnnouncementBar.tsx`, `BannerCarousel.tsx`, `CarouselControls.tsx`

### T-006 — Announcement bar: three messages, autoplay, pause, link
- **complexity**: high
- **ACs covered**: AC-001, AC-002, AC-030, AC-031, AC-032, AC-033, AC-034, AC-035, UX-009 (bar), UX-011 (bar controls), UX-015
  - AC-001: any page is open, reduced motion not requested → the shopper steps through the bar with "ข้อความถัดไป" from the first message → the three messages appear in this order, each in white 13 px text centred on the navy bar: "สมัครสมาชิกใหม่รับทันทีคูปอง ฿150", "ลูกค้าเก่ารับคูปอง ฿300", "11.11 Sale เริ่มแล้วลดสูงสุดถึง 75% คลิกที่นี่"; no message mentions free shipping or "ใน 1 วัน".
  - AC-002: the bar shows message 3 of 3 → the shopper activates "ข้อความถัดไป" → message 1 is shown alone; from message 1, "ข้อความก่อนหน้า" shows message 3.
  - AC-030: message 3 is shown → the shopper activates its "คลิกที่นี่" link → the browser goes to `/products/`; the link is underlined, and is at least 44 px high below `lg`, 24 px from `lg`.
  - AC-031: any page has been open 5 s, pointer outside the bar, no focus in it, no reduced-motion setting → the shown message changed by one after at least 2.5 s and at most 5 s, and keeps changing about every 3 s (ref: delay 3000 ms, speed 400 ms, endless loop: after message 3 comes message 1 moving the same direction).
  - AC-032 / AC-033 / AC-034 / AC-035: as quoted in T-005.
  - UX-009 (bar run): the bar paused by its button → the pointer enters and leaves, focus enters and leaves, then 8 s pass → nothing moved and the button still reads "เล่นต่อ".
  - UX-011: any control of the bar is focused by keyboard → a ring of at least 2 px is visible, white on navy.
  - UX-015: any page at 360 with message 3 shown → the bar is measured → message and link text sit inside the 44 px bar in at most two lines, none clipped, no horizontal overflow, and previous, next, pause and close are all present.
- **design refs**: s2 (`announcements.ts` block), s4 "AnnouncementBar (AC-001, 002, 030..035)"
- **ux refs**: s3 F-03, s4 S-03, s5 "Autoplay and pause", "Announcements", "Focus ring"
- **files touched**:
  - `src/config/announcements.ts` (edit)
  - `src/config/announcements.test.ts` (new)
  - `src/components/shell/AnnouncementBar.tsx` (edit)
  - `e2e/shell-bar.spec.ts` (edit)
  - `e2e/shell-bar.mobile.spec.ts` (edit if it asserts the old texts or bar height; otherwise add the UX-015 case)
- **depends on**: T-005
- **Exact change** (data part): `announcements.ts` becomes `export type BarMessage = { text: string; link?: { label: string; href: string } };`, `export const announcements: BarMessage[]` = the three messages with message 3 `{ text: "11.11 Sale เริ่มแล้วลดสูงสุดถึง 75%", link: { label: "คลิกที่นี่", href: "/products/" } }`, and `export const BAR = { delayMs: 3000, speedMs: 400, gap: 15 } as const;`. The bar component props become `slides: BarMessage[]` (`layout.tsx` already passes `announcements`; no edit there).
- **Component rules**: `modules={[Autoplay]}`, `loop`, `speed={reducedMotion ? 0 : BAR.speedMs}`, `spaceBetween={BAR.gap}`, `autoplay={{ delay: BAR.delayMs, disableOnInteraction: false }}` only when not reduced; root `<div>` spreads `rootProps` from `useAutoplayPause`; `reducedMotion` comes from `useReducedMotion`. Control order: previous, messages, next, pause (`PauseIcon` / `PlayIcon`, `aria-label` `strings.barPause` / `strings.autoplayPlay`, not rendered with reduced motion), close; every control uses the existing `buttonClass`. Slide padding `px-5` (replaces `px-2`). Message 3 link: `<Link href className="inline-flex min-h-11 items-center underline lg:min-h-6">` with `tabIndex={i === current ? 0 : -1}`. `aria-live` is `"off"` while rotating, `"polite"` while paused or reduced. Close behaviour unchanged (`close()` focuses `#site-logo`). If UX-015 fails at 360 use `px-2` below `md` (finding 2).
- **Tests**: `announcements.test.ts` hard-codes the three texts, the link label and href, and that none contains "ส่งฟรี" or "ใน 1 วัน". E2E in `shell-bar.spec.ts`: replace the old three texts with the new ones (AC-001), step with next / previous (AC-002), the link goes to `/products/` and is underlined (AC-030), message changes within 5 s and again after about 3 s (AC-031, use `page.clock` or real waits), no change over 8 s with hover (AC-032), with focus on a bar control (AC-033), after the pause button (AC-034, name flips both ways, and UX-009 pointer/focus enter-leave), under `page.emulateMedia({ reducedMotion: "reduce" })` no change for 8 s, no pause button, next changes within one frame (AC-035); at 360, message 3 sits in the 44 px bar with no horizontal overflow and the four buttons present (UX-015); white focus ring ≥ 2 px (UX-011). The dismiss, reload-restores and focus-to-logo tests stay as they are.
- **Definition of Done**:
  - [ ] `pnpm vitest run src/config/announcements.test.ts src/app/style-rules.test.ts`
  - [ ] `pnpm exec playwright test e2e/shell-bar.spec.ts e2e/shell-bar.mobile.spec.ts`
  - [ ] `pnpm typecheck && pnpm build`
- **do not touch**: `layout.tsx`, `useAutoplayPause.ts`, `icons.tsx`, header and drawer files

### T-007 — Mobile menu drawer and NavLink
- **complexity**: high
- **ACs covered**: AC-006, AC-007, AC-024, AC-039, UX-005, UX-006, UX-007, UX-008, UX-014
  - AC-006: the window is 360 px wide → the shopper activates "เมนู" → a panel opens with its left edge at x = 0, 306 px wide (85 % of the window, at most 320 px; calibrated), full window height, and a backdrop covers the rest; its first row is a navy band with 15 px / 600 white title "เมนู" and a "ปิดเมนู" button at the right (ref: padding 15 px top and bottom, 30 px sides); below it the six links of AC-004, each row at least 48 px high.
  - AC-007: the menu is open → the shopper taps the backdrop → the menu closes and focus returns to the "เมนู" button.
  - AC-024: the menu is open at 360 px and focus is on the last link → the shopper presses Tab, then Shift+Tab → focus goes to "ปิดเมนู", then back to the last link (focus cannot reach the page behind the backdrop).
  - AC-039: the menu is open at 1000 px wide → the window is widened to 1200 px → the menu closes, scrolling is unlocked and the desktop header is shown (the old crossing point 1024 px becomes 1200 px).
  - UX-005: the phone menu closed, any page → the visitor opens it and picks a category → the category page is open after 2 taps.
  - UX-006: the drawer is opened by "เมนู" → exactly one element has dialog role and `aria-modal="true"`, named "เมนู", and focus is on "ปิดเมนู".
  - UX-007: the drawer is open → Esc, "ปิดเมนู" or the backdrop closes it → focus is on "เมนู" in all three cases.
  - UX-008: the current page is a nav target → that item has `aria-current="page"` and a non-colour mark; no other item has either.
  - UX-014: `/` scrolled 600 px at 360, header stuck → the visitor taps "เมนู" → the drawer top edge is at y = 0, the backdrop covers the stuck header, and the page behind does not scroll.
- **design refs**: s1 "Mobile menu", s4 "MobileMenu drawer", s6
- **ux refs**: s4 S-02, s5 "Drawer", "Focus ring"
- **files touched**:
  - `src/components/shell/MobileMenu.tsx` (edit)
  - `src/components/shell/NavLink.tsx` (edit)
  - `e2e/shell-menu.mobile.spec.ts` (edit)
  - `e2e/design-shell.spec.ts` (edit: drawer cases and any `1024` crossing only; the nav cases are T-008)
- **depends on**: T-006
- **Exact change** (rules):
  - `MobileMenu.tsx`: wrapper `lg:hidden` → `nav:hidden`; `matchMedia("(min-width: 75rem)")` replaces `1024px`; open state renders a fixed overlay at `z-40` (above the sticky header at 30): a backdrop (`bg-navy` with an opacity utility, `onClick` = close and restore focus to the "เมนู" button) and a left panel `role="dialog" aria-modal="true" aria-labelledby` the title, width `w-[min(320px,85vw)]` (replace with the value from T-001 section 10 if it differs), full height, `bg-white`, scrollable. First row: `bg-navy on-navy` band `py-[15px] px-[30px]` with the title `strings.menuTitle` (15 px, weight 600, white) at the left and the close button (`strings.menuClose`, `CloseIcon`, 44 px) at the right. Then the six links, each row `min-h-12` divided by `border-border`, `key={item.label}`. Focus moves to the close button on open; Tab on the last link goes to the close button and Shift+Tab on the close button goes to the last link (wrap); Esc, backdrop and close button restore focus to the "เมนู" button; a click on any link closes it; close on pathname change; body scroll lock stays. Slide-in animation only inside `motion-safe:`. The "เมนู" button keeps `aria-label={strings.menuOpen}`.
  - `NavLink.tsx`: new optional prop `markCurrent?: boolean` (default `true`); `aria-current` and the underline apply only when `markCurrent !== false` and the path equals `href`. Hover: the value recorded in `02b-ux.md` section 10 (provisional: 2 px underline, colour unchanged, nothing moves); the `base` classes keep `font-head text-base font-semibold text-navy`. `MobileMenu` passes `markCurrent` true only for the first item with a given `href` (finding 1).
- **Tests**: `shell-menu.mobile.spec.ts` — labels become the six of AC-004; line 18 `exact: true` name `บำรุงผิว` becomes `ผลิตภัณฑ์บำรุงผิว`; panel x = 0 and width 306 at 360 (AC-006); title band colours and padding, rows ≥ 48 px; backdrop tap closes and focus on "เมนู" (AC-007, UX-007); Tab and Shift+Tab wrap (AC-024); exactly one dialog with `aria-modal` named "เมนู", focus on "ปิดเมนู" (UX-006); the 1024 crossing case becomes 1000 → 1200 (AC-039) and also asserts `document.body` scroll is unlocked; open after 600 px scroll: panel top 0 and the page does not move (UX-014); two taps reach the category (UX-005); on `/products/` only สินค้าทั้งหมด has `aria-current` (UX-008). `design-shell.spec.ts` — drawer cases only.
- **Definition of Done**:
  - [ ] `pnpm exec playwright test e2e/shell-menu.mobile.spec.ts e2e/design-shell.spec.ts` (the nav cases of `design-shell.spec.ts` may still fail until T-008; list which, they must be exactly the ones T-008 owns)
  - [ ] `pnpm vitest run src/app/style-rules.test.ts`
  - [ ] `pnpm typecheck && pnpm build`
- **do not touch**: `Header.tsx`, `IconButton.tsx`, `globals.css`, `menu.ts`

### T-008 — Header: sticky, 1200 px breakpoint, centred nav
- **complexity**: high
- **ACs covered**: AC-003, AC-004, AC-005, AC-036, AC-037, AC-038, AC-047, UX-008, UX-011, UX-013
  - AC-003: the window is 1280 px wide, the page is scrolled to the top → the header is 70 px high; the logo (110 px wide, ref) is at the left, the nav sits between logo and icons with its horizontal centre within 2 px of the window centre, and the four icons (ค้นหา, บัญชีของฉัน, รายการโปรด, ตะกร้าสินค้า) end at the right in that order with 5 px (ref) between them.
  - AC-004: six links, labels and targets as quoted in T-003; labels 15 px, weight 600.
  - AC-005 (to calibrate): the window is exactly 1200 px wide → the desktop layout of AC-003 is shown, the six nav links are on one line, none is clipped, and the nav is at least 16 px from the logo and from the icons.
  - AC-036: the window is exactly 1199 px wide → the mobile header is shown: "เมนู" button at the left, centred logo, account and cart at the right, no nav row, no search, no wishlist; height 64 px.
  - AC-037 (to calibrate): `/` is open at 1280 x 800 (and again at 360 x 800) → the shopper scrolls down 600 px → the header is fixed at the top of the window (its top is 0), keeps its 70 px (64 px at 360) height and is opaque in the page colour so content never shows through; the bar has scrolled away; scrolling back to the top puts the header under the bar again with no jump in the content.
  - AC-038 (to calibrate): the window is 1280 px wide → the pointer rests on a nav link → the link shows its hover state as measured on the live site; the state differs from the resting state and moves no other element.
  - AC-047: `/` is scrolled down so the header is fixed → the shopper presses Tab until a link lower on the page gets focus → the focused element is not covered by the header: its top edge is at or below the header's bottom edge.
  - UX-008: the nav marks the current page with `aria-current="page"` and a non-colour mark; no other item has either.
  - UX-013: the nav at 1200 and 1280 → the pointer rests on a link → it shows the hover mark and no other element moves.
- **design refs**: s1 "Header breakpoint", "Sticky header"; s4 "Header (AC-003..005, 036..039, 047)", "IconButton"
- **ux refs**: s4 S-01 Header paragraph, s5 "Sticky header and focus"
- **files touched**:
  - `src/components/shell/Header.tsx` (edit)
  - `src/components/shell/IconButton.tsx` (edit)
  - `e2e/shell-header.spec.ts` (edit)
  - `e2e/design-shell.spec.ts` (edit: nav and header cases only)
- **depends on**: T-007
- **Exact change** (rules):
  - `Header.tsx`: `<header className="sticky top-0 z-30 bg-page">`. Inner container: below `nav:` the existing `grid grid-cols-[1fr_auto_1fr] h-16 items-center`; from `nav:` `nav:h-[70px]` (keep the three-column grid, so logo `justify-self-start`, nav `justify-self-center`, icons `justify-self-end`). Every `lg:` in this file becomes `nav:`; the MobileMenu wrapper is `justify-self-start nav:hidden`; the nav is `hidden nav:flex` with `gap-[30px]` (20 px only if the AC-005 test at 1200 fails the 16 px clearance, one class); icons group `gap-[5px]`; nav items `key={item.label}` with `markCurrent` true only for the first item having that `href`; labels keep the `NavLink` font (15 px / 600, `font-head`, already Noto Sans Thai — Grep: `font-footer` is Prompt, not the nav face).
  - `IconButton.tsx`: prop `hideBelowLg` is renamed `hideBelowNav` and its class `hidden lg:flex` becomes `hidden nav:flex`; the size classes `lg:h-10 lg:w-10` stay (the 44 / 24 px target rule is by `lg`); `Header.tsx` passes the renamed prop on search and wishlist.
- **Tests**: `shell-header.spec.ts` — six links with labels and targets (AC-004); at 1280 header 70 px, logo width 110, nav centre within 2 px of 640, icons in order, 5 px apart (AC-003); at 1200 desktop layout, one line, clearance ≥ 16 px (AC-005); at 1199 mobile header, 64 px, no nav, no search, no wishlist (AC-036); after a 600 px scroll at 1280 and at 360 the header top is 0, height unchanged, background is the page colour, the bar is out of view; back to the top there is no content jump (AC-037); hover differs from rest and no sibling moves (AC-038, UX-013); scroll and Tab to a link lower on the page, its top ≥ the header's bottom (AC-047); on `/products/` only สินค้าทั้งหมด is current (UX-008). `design-shell.spec.ts` — nav centred and header cases; any remaining `1024` becomes `1200`.
- **Definition of Done**:
  - [ ] `pnpm exec playwright test e2e/shell-header.spec.ts e2e/design-shell.spec.ts e2e/shell-menu.mobile.spec.ts`
  - [ ] `pnpm vitest run src/app/style-rules.test.ts`
  - [ ] `pnpm typecheck && pnpm build`
- **do not touch**: `MobileMenu.tsx`, `NavLink.tsx`, `globals.css`, `layout.tsx`

### T-009 — Footer shell: band, paddings, divider, bottom row
- **complexity**: low
- **ACs covered**: AC-045, AC-046
  - AC-045: any page is open at 1280 px wide → the shopper scrolls to the footer → the footer band is white (ref `#FFFFFF`); its columns start 80 px below the band's top edge and end 55 px above the divider (ref `--padding-top:80px; --padding-bottom:55px`); a 1 px divider (ref `#EBEBEB`, token `border`) separates them from the bottom row; the bottom row has 17 px above and 32 px below its text (ref).
  - AC-046: any page is open at 360 px wide → the columns start 65 px below the band's top edge (ref mobile rule); the divider is the same; the bottom row has 15 px above and 30 px below its text (ref); no horizontal overflow.
- **design refs**: s4 "Footer shell (AC-045, 046)", head D-4
- **files touched**:
  - `src/components/shell/Footer.tsx` (edit)
  - `e2e/footer-shell.spec.ts` (new)
- **depends on**: T-008
- **Exact change**: in `Footer.tsx`, `<footer>` becomes `<footer className="bg-white">`; the columns wrapper's `py-10` becomes `pt-[65px] pb-6 md:pt-20 md:pb-[55px]` (use the 768-1023 value from `02b-ux.md` section 10 if T-001 found one; otherwise `md`); the bottom paragraph `py-5` becomes `pt-[15px] pb-[30px] md:pt-[17px] md:pb-8`, keeping `border-t border-border` (D-4). The divider and bottom row stay inside `container-page`. No text, link or column changes. The test file measures with `boundingBox()` and computed padding: band background `rgb(255, 255, 255)`, first column's heading top minus band top (80 at 1280, 65 at 360), gap between the last column bottom and the divider top (55 at 1280), divider height 1 px, text offsets 17 / 32 at 1280 and 15 / 30 at 360 from the paragraph's computed paddings, and `document.documentElement.scrollWidth <= innerWidth` at 360. Existing `e2e/shell-footer.spec.ts` and `e2e/shell-footer.mobile.spec.ts` must still pass unchanged.
- **Definition of Done**:
  - [ ] `pnpm exec playwright test e2e/footer-shell.spec.ts e2e/shell-footer.spec.ts e2e/shell-footer.mobile.spec.ts`
  - [ ] `pnpm vitest run src/app/style-rules.test.ts`
  - [ ] `pnpm typecheck && pnpm build`
- **do not touch**: `src/config/footer.ts`, footer content

### T-010 — Home config: seven banners in the reference order
- **complexity**: mechanical
- **ACs covered**: AC-009, AC-027
  - AC-009: `/` is open → the shopper steps through the banners with "ถัดไป" → seven banners appear in the reference's order of source image: 15xparn, 3011002600001, Banner15771_0, imageM20-2_0, pmbanner, 1-1-web-4, banner-laura; each image has a non-empty alt.
  - AC-027: every resource on `/` comes from the app's own host; every file in `public/home/` is at most 300 KB and the image manifest and the folder match one to one.
- **design refs**: s2 banners table and "alt" line
- **files touched**:
  - `src/config/home.ts` (edit)
  - `src/config/home.test.ts` (edit)
  - `src/config/home-images.test.ts` (edit)
- **depends on**: T-009
- **Exact change**: in `home.ts` replace the `banners` array with these seven entries in this order, `href: "/products/"` on all, alt `` `แบนเนอร์โปรโมชั่น 1577shop ${n}` `` where n is the position 1..7: `hero-1.webp` 1080x1080, `hero-2.webp` 1080x1080, `banner-1.webp` 1080x1080, `banner-3.webp` 1080x1080, `banner-4.webp` 1080x1080, `hero-3.webp` 1040x1040, `banner-5.webp` 1254x1254. Leave `heroCards` and `HeroCard` in place (T-011 deletes them; they and the banners now share three files, which is fine). No file in `public/` and not `home-images.json` changes. `home.test.ts`: `banners.length` is `7`; add a test that `banners.map(b => b.image.file)` equals the seven names above in order, hrefs all `/products/`, alts `แบนเนอร์โปรโมชั่น 1577shop 1` … `7`; the square-image and manifest tests stay. `home-images.test.ts`: keep the four existing cases (counts by file name prefix are unchanged: 3 hero, 4 banner, 3 tile) and add one that hard-codes the same seven file names and asserts each is in the manifest and on disk and that the manifest `source` of each ends with, in order, `2026/10/15xparn.webp`, `2026/10/3011002600001.webp`, `2026/09/Banner15771_0.webp`, `2026/09/imageM20-2_0.webp`, `2026/08/pmbanner.webp`, `2026/10/1-1-web-4.webp`, `2026/11/banner-laura.webp` (if a manifest source differs from these, stop and report it: do not edit the manifest).
- **Definition of Done**:
  - [ ] `pnpm vitest run src/config/home.test.ts src/config/home-images.test.ts`
  - [ ] `pnpm typecheck && pnpm build`
- **do not touch**: `public/home/*`, `src/config/home-images.json`, `BannerCarousel.tsx`

### T-011 — Remove the hero cards
- **complexity**: mechanical
- **ACs covered**: AC-008
  - AC-008: `/` is open → the shopper looks at the content under the header → the banner carousel is the first content block and no hero card is rendered; the rest of the page keeps its heading order (สินค้าขายดี, เลือกช้อปผ่านหมวดหมู่, the three category sections, …).
  - AC-028 (comment only): at 360 x 800 the first banner lies inside the window (bar 44 + header 64 + 15 + banner 330 = 453 px by calculation).
- **design refs**: s4 table (`HeroCards` deleted, `ShopCard` stays), s4 "Home page", s6
- **files touched**:
  - `src/components/home/HeroCards.tsx` (delete)
  - `src/config/home.ts` (edit)
  - `src/app/page.tsx` (edit)
  - `src/components/home/HeroCategory.test.tsx` (edit)
  - `src/config/home.test.ts` (edit)
- **depends on**: T-010
- **Exact change**: delete `HeroCards.tsx`. `home.ts`: delete the `HeroCard` type and the `heroCards` export. `page.tsx`: delete the `HeroCards` import, `heroCards` from the `@/config/home` import list, and the `<HeroCards cards={heroCards} />` line; replace the comment above the wrapper `div` with `// Top padding is 15 px at 360 so the first banner ends within 800 px (AC-028: bar 44 + header 64 + 15 + banner 330 = 453).` and keep the rest of the comment about null sections. `HeroCategory.test.tsx`: delete the `describe("HeroCards", …)` block and the `HeroCards` and `heroCards` imports; the category-tile cases stay unchanged. `home.test.ts`: remove `heroCards` from the import, from `allImages`, the `toHaveLength(3)` line and the `for (const c of heroCards)` line; add a test `HeroCards.tsx` is gone: `existsSync("src/components/home/HeroCards.tsx")` is false. `ShopCard.tsx` is not touched (`CategoryTiles.tsx` still imports it).
- **Definition of Done**:
  - [ ] `pnpm vitest run src/config/home.test.ts src/components/home/HeroCategory.test.tsx`
  - [ ] `grep -rn "heroCards\|HeroCards" src` prints nothing except the one gone-file assertion in `home.test.ts`
  - [ ] `pnpm typecheck && pnpm build`
- **do not touch**: `ShopCard.tsx`, `CategoryTiles.tsx`, `BannerCarousel.tsx`, `tests/`

### T-012 — Banner carousel rebuild
- **complexity**: high
- **ACs covered**: AC-009, AC-010, AC-011, AC-012, AC-013, AC-014, AC-015, AC-016, AC-017, AC-018, AC-019, AC-020, AC-022, AC-023, AC-040, AC-041, AC-042, AC-043, AC-044, AC-025, AC-026
  - AC-040: a banner is shown → it has one white pill button "ช้อปเลย" centred at its bottom edge, 25 px above the bottom edge; activating it goes to `/products/`; the image itself is not a link; the button is at least 44 px high below `lg`, 24 px from `lg`.
  - AC-010: 360 px, banner 1 shown → exactly one banner is visible, in a square box showing the whole image, with 15 px of space either side. AC-011: 768 px → exactly two banners side by side in square boxes, 15 px apart. AC-012: 1280 px → exactly three banners, 16 px apart, and the carousel is no taller than one banner.
  - AC-041: each banner box has 12 px rounded corners and the image is clipped to them.
  - AC-013: the last banner is the last one visible → "ถัดไป" → the carousel continues in the same direction to banner 1 (it enters from the right while the last moves out to the left; no backward sweep); from banner 1, "ก่อนหน้า" shows the last banner; each press moves exactly one banner; neither arrow is ever disabled.
  - AC-014: `/` open 5 s, pointer outside, no focus in it, no reduced motion → the visible banners moved on by one banner after at least 2.5 s and at most 5 s, and keep moving one banner about every 3 s (ref: delay 3000 ms, speed 800 ms).
  - AC-015: pointer rests on the carousel for 8 s → no change; autoplay resumes after the pointer leaves. AC-016: focus inside for 8 s → no change. AC-017: "หยุดเลื่อนอัตโนมัติ" stops the banners (8 s), the button is then "เล่นต่อ", pressing it resumes and restores the first name.
  - AC-018: reduced motion → the banners never move by themselves, a manual "ถัดไป" changes the banners within one animation frame, no pause button is rendered, and the hover zoom does not happen.
  - AC-019: 1280 px, banner 5 off-screen → Tab until banner 5's "ช้อปเลย" button has focus → banner 5 is fully visible, the page has not scrolled sideways, and focus shows a ring of at least 2 px.
  - AC-020: 360 px → drag horizontally 150 px, then vertically 150 px starting on a banner → the first drag moves one banner; the second scrolls the page and does not move the carousel.
  - AC-022: the banner list is empty → the region is not rendered (no heading, no empty box, no controls, no dots) and the rest of the page renders normally.
  - AC-023: a banner image cannot be loaded → that banner's box keeps its square size and 12 px corners and shows the alt text; its button, neighbouring banners, controls and layout are unaffected.
  - AC-042 (to calibrate): at 1280, "ก่อนหน้า" and "ถัดไป" are round buttons laid over the left and right edges (not in a row below), vertically centred within 2 px of the carousel's centre, with a 7 x 11 px chevron; the carousel's height is the same as without them; no arrow rectangle intersects any "ช้อปเลย" button; circle size and colours as measured.
  - AC-043 (to calibrate): activating dot number 4 shows banner 4; seven dots exist, the dot of the first visible banner is marked as current; each dot is named "ไปที่แบนเนอร์ n" and is at least 44 px high below `lg`.
  - AC-044 (to calibrate): 1280 px, pointer device, no reduced motion → the pointer rests on a banner → its image scales up inside the clipped box and returns when the pointer leaves; the box size does not change.
  - AC-025 (banner part): below 1024 px every banner arrow, dot, "ช้อปเลย" button and the banner pause button is at least 44 px high, from 1024 px at least 24 px; no two targets overlap, except that an arrow may overlap banner image area.
  - AC-026 (banner part): cumulative layout shift of `/` below 0.1.
- **design refs**: s1 "Endless banner loop", "Arrows and dots", "Banner structure"; s2 constants (`AUTOPLAY_DELAY_MS = 3000`, `SPEED_MS = 800`, `BANNER_GAP = { base: 15, lg: 16 }`); s4 "BannerCarousel" (slide JSX, controls)
- **ux refs**: s4 S-01 (arrows, dots row, pause), s5 "Arrows, dots and loop", "Keyboard", "Focus ring", "Hover zoom", "Touch", s8 UX-001..004, UX-009..012
- **files touched**:
  - `src/components/home/BannerCarousel.tsx` (edit: rebuilt)
  - `src/components/home/BannerCarousel.test.tsx` (edit)
- **depends on**: T-011 (and T-001, T-002, T-004, T-005)
- **Exact change** (rules; the design's slide JSX is binding): `"use client"`; `if (banners.length === 0) return null`. Keep exports `BANNERS_PER_VIEW` (same values) and `BANNER_WIDTH_VARS` (now `calc((100% - gap*(n-1)) / n)` per step with the 15 / 16 px gap, literal Tailwind classes). Swiper `modules={[Autoplay]}`, `loop`, `slidesPerGroup` 1, `spaceBetween` 15 below 1024 and 16 from 1024, `speed={reducedMotion ? 0 : 800}`, `autoplay={{ delay: 3000, disableOnInteraction: false }}` only when not reduced, class `touch-pan-y`. `reducedMotion` from `useReducedMotion`, hover/focus/pause from `useAutoplayPause` (`rootProps` on the `<section aria-label="แบนเนอร์โปรโมชั่น" className="relative">`). Slide: `aspect-square overflow-hidden rounded-banner` box (D-1) holding the `img` (keeps `width`, `height`, `alt`, `object-contain`, `loading` eager for real index 0 only) and a sibling `Link` (`aria-label={bannerShopNow(alt)}`, text `strings.heroShop`, pill classes copied from `ShopCard.tsx` line 27 without its absolute offsets, positioned `absolute bottom-[25px] left-1/2 -translate-x-1/2`, plus `focus-visible:-outline-offset-2`); zoom classes `motion-safe:transition-transform` with the scale and duration from `02b-ux.md` section 10, only under `[@media(hover:hover)]:group-hover:`. A failed image keeps the box (the existing `aspect-square` box, alt text shown by the browser). Duplicate loop slides: in `onInit`, `onSlidesUpdated` and `onLoopFix` set `tabIndex = -1` and `aria-hidden="true"` on `.swiper-slide-duplicate a`. `reveal(realIndex, target)` as the existing function but `swiper.slideToLoop(realIndex)`, and `isFullyShown` uses the slide's real position; `onFocus` stays on the slide. Controls: arrows `absolute top-1/2 -translate-y-1/2` at `left-[10px]` / `right-[10px]` (offsets and circle from section 10), `ChevronPrevIcon` / `ChevronNextIcon`, never `disabled`, `h-11 w-11 lg:h-10 lg:w-10`, names `carouselPreviousLabel(REGION_NAME)` / `carouselNextLabel(REGION_NAME)`, `slidePrev()` / `slideNext()`. Dots row below the swiper inside the section, height reserved (44 px): a `<ul>` of seven `<button aria-label={bannerDot(i + 1)} aria-current={i === realIndex ? "true" : undefined}>` (only the current dot is in the Tab order: `tabIndex={-1}` on the others), `onClick` → `swiper.slideToLoop(i)`, 28 x 44 px hit area below `lg` and 24 x 24 from `lg`, visual size from section 10; pause button at the right end of the same row (`PauseIcon` / `PlayIcon`, `bannerPause` / `autoplayPlay`, 44 px below `lg`, 24 from `lg`; not rendered with reduced motion). The `role="status"` region announces `carouselCounter(i + 1, total)` for arrow, dot and keyboard changes only, not autoplay. The visible counter and `CarouselControls` are removed from this component; `CarouselControls.tsx` itself is not edited.
- **Tests** (`BannerCarousel.test.tsx`, `renderToStaticMarkup`): seven banners in, seven `ช้อปเลย` links to `/products/` and no link wrapping an `img`; each `img` has non-empty alt, `width`, `height`, `object-contain`, eager only for the first; box has `aspect-square`, `overflow-hidden`, `rounded-banner`; no counter text and no `disabled=""` on either arrow; seven dots named `ไปที่แบนเนอร์ 1..7`, a pause button named `หยุดเลื่อนอัตโนมัติ`; empty list renders `""`; `BANNERS_PER_VIEW` 1 / 2 / 3 at 0 / 768 / 1024. The old "has no autoplay" case is deleted.
- **Definition of Done**:
  - [ ] `pnpm vitest run src/components/home/BannerCarousel.test.tsx src/app/style-rules.test.ts`
  - [ ] `pnpm typecheck && pnpm build`
  - [ ] `pnpm exec playwright test e2e/home-carousels.spec.ts` may still fail on cases T-013 owns; run it and list the failing cases in the report (browser behaviour is proven by T-013)
- **do not touch**: `CarouselControls.tsx`, `ProductCarousel.tsx`, `ShopCard.tsx`, `useAutoplayPause.ts`, `home.ts`

### T-013 — E2E for the banner carousel
- **complexity**: low
- **ACs covered**: AC-009..AC-020, AC-023, AC-040..AC-044, AC-025 (banner targets), UX-003, UX-004, UX-009 (banner), UX-010, UX-011 (banner controls), UX-012
  - Quoted in full in T-012, plus: UX-003: the dots row is measured at 360 and 1280 → it lies below the swiper box and overlaps no banner, arrow or button; seven dots, then the pause button, appear in this DOM and visual order. UX-004: at 360, banner 1 shown, each of banner 4, the next banner, or opening a campaign takes exactly one tap (dot 4, "ถัดไป", "ช้อปเลย"). UX-009: the banners paused by the button → the pointer enters and leaves, focus enters and leaves, then 8 s → nothing moved and the button still reads "เล่นต่อ". UX-010: autoplay running, no interaction → the live region gets no new text in 10 s; after one manual "ถัดไป" or dot press it names the new position. UX-011: any control focused by keyboard → a ring of at least 2 px, contrast 3:1 against its own fill. UX-012: reduced motion on, 360 → page open 8 s, then the drawer opened and a dot pressed → no pause button in the bar or the banners, nothing moved, no hover zoom, no drawer slide animation, the dot press changes the banner within one frame.
- **design refs**: s6 table row `e2e/home-carousels.spec.ts`
- **ux refs**: s8 UX-003, 004, 009..012
- **files touched**:
  - `e2e/home-carousels.spec.ts` (edit)
- **depends on**: T-012
- **Exact change**: replace the old AC-010 "no autoplay" case with cases for AC-014..AC-018 (use `page.clock` or real waits with the 2.5 to 5 s window; hover, focus and pause for 8 s; reduced motion via `page.emulateMedia`); seven banners in the reference order checked by their image `src` file names `hero-1, hero-2, banner-1, banner-3, banner-4, hero-3, banner-5` (AC-009); one visible, two, three banners at 360, 768, 1280 with 15 / 15 / 16 px gaps and 1280 height ≤ one banner (AC-010..012); 12 px computed corner radius and clipping (AC-041); loop direction: from the last banner "ถัดไป" enters banner 1 from the right and never sweeps back, "ก่อนหน้า" from banner 1 shows the last, arrows never disabled (AC-013); button position (centred, 25 px above the bottom, height ≥ 44 below `lg`, ≥ 24 from) and link target `/products/`, image not a link (AC-040); Tab to banner 5's button at 1280 with no sideways scroll and a ring ≥ 2 px (AC-019); drag cases at 360 (AC-020); a broken image (route the image URL to abort) keeps its box, corners and button (AC-023); arrows overlaid: centred within 2 px, carousel height equal with and without them, no arrow rect intersects any button (AC-042); dot 4 shows banner 4, seven dots, current marked, names, 44 px high at 360 (AC-043); hover scale differs from rest and the box size is unchanged, none under reduced motion (AC-044); UX-003, UX-004, UX-010, UX-012. Keep every still-valid existing case (product carousels etc.) unchanged.
- **Definition of Done**:
  - [ ] `pnpm exec playwright test e2e/home-carousels.spec.ts`
  - [ ] `pnpm typecheck && pnpm build`
- **do not touch**: `src/`, other specs

### T-014 — E2E for the home first screen and layout sweeps
- **complexity**: low
- **ACs covered**: AC-008, AC-025, AC-028, AC-029, UX-001, UX-002
  - AC-008: the banner carousel is the first content block and no hero card is rendered; the heading order is สินค้าขายดี, เลือกช้อปผ่านหมวดหมู่, the three category sections, …
  - AC-025: at 360, 768 and 1280 px `/` has no horizontal overflow; below 1024 px every link and button on `/` (drawer rows, bar link and pause button, banner arrows, dots, "ช้อปเลย" buttons, banner pause button) is at least 44 px high, from 1024 px at least 24 px; no two targets overlap, except that an arrow may overlap banner image area but never another target.
  - AC-028: at 360 x 800 the first banner, from its top edge to its bottom edge, lies inside the window without scrolling (bar 44 + header 64 + 15 + banner 330 = 453 px).
  - AC-029: at 1280 x 800 the three visible banners lie completely inside the window without scrolling (bar 42 + header 70 + about 390 px).
  - UX-001: `/` at 360 x 800 → the "เมนู" button, the first banner with its "ช้อปเลย" button, and the dots row with the pause button all lie inside the window without scrolling. UX-002: at 1280 x 800 the three banners and the dots row lie inside the window without scrolling.
- **design refs**: s6 rows `e2e/home.spec.ts`, `e2e/home-layout.spec.ts`
- **files touched**:
  - `e2e/home.spec.ts` (edit)
  - `e2e/home-layout.spec.ts` (edit)
- **depends on**: T-013
- **Exact change**: `home.spec.ts` — remove the hero-before-banner check; the "page rendered" marker (line 16) becomes the banner region `getByRole("region", { name: "แบนเนอร์โปรโมชั่น" })`; the first-screen tests measure the banner and dots row (AC-028, AC-029, UX-001, UX-002); add that no element named with a hero card (`ช้อปเลย โปรโมชั่นแนะนำ`) exists and the heading order stays (AC-008). `home-layout.spec.ts` — delete the AC-006 and AC-007 hero-card cases and the hero parts of the others; the target-size, overlap and spacing sweeps gain the bar link and pause button, banner arrows, dots, `ช้อปเลย` buttons and the banner pause button, with the arrow-over-image exception stated in AC-025; keep the overflow checks at 360, 768 and 1280 and the other still-valid sweeps.
- **Definition of Done**:
  - [ ] `pnpm exec playwright test e2e/home.spec.ts e2e/home-layout.spec.ts`
  - [ ] `pnpm typecheck && pnpm build`
- **do not touch**: `src/`, `e2e/home-carousels.spec.ts`

### T-015 — E2E for layout shift and asset rules
- **complexity**: low
- **ACs covered**: AC-026, AC-027
  - AC-026 (to calibrate): cumulative layout shift of `/` at 360 and 1280 px is below 0.1 with banners, autoplay, bar rotation, the drawer and a 600 px scroll (sticky header) present; measured by the existing sweep in `e2e/design-quality.spec.ts` and `e2e/home-quality.spec.ts`.
  - AC-027: every resource on `/` comes from the app's own host; every file in `public/home/` is at most 300 KB and the image manifest and the folder match one to one.
- **design refs**: s6 rows `e2e/home-quality.spec.ts`, `e2e/design-quality.spec.ts`
- **files touched**:
  - `e2e/home-quality.spec.ts` (edit)
  - `e2e/design-quality.spec.ts` (edit)
- **depends on**: T-014
- **Exact change**: `home-quality.spec.ts` — the "eager first hero image" case becomes "the first banner image is eager and the later ones are lazy"; same-origin and size checks stay. `design-quality.spec.ts` — the CLS sweep over `/` waits for the banner region, lets the bar rotate once and the banners autoplay once, opens and closes the drawer at 360, scrolls 600 px and back, then asserts CLS < 0.1 at 360 and 1280. If CLS is 0.1 or more, report which element shifted; fixing it is a gap for AMEND, not an edit here.
- **Definition of Done**:
  - [ ] `pnpm exec playwright test e2e/home-quality.spec.ts e2e/design-quality.spec.ts`
  - [ ] `pnpm typecheck && pnpm build`
- **do not touch**: `src/`

### T-016 — QA-suite amendments
- **complexity**: low
- **ACs covered**: AC-008, AC-040
  - AC-008: no hero card is rendered; the banner carousel is the first content block.
  - AC-040: the banner has one white pill button "ช้อปเลย"; activating it goes to `/products/`.
- **design refs**: s6 rows `tests/unit/qa.home-page.test.tsx`, `tests/qa.home.spec.ts` line 56
- **files touched**:
  - `tests/unit/qa.home-page.test.tsx` (edit)
  - `tests/qa.home.spec.ts` (edit)
- **depends on**: T-015
- **Exact change**: `qa.home-page.test.tsx` — the AC-025 case ("every product section empty still renders hero, banners, tiles and static blocks") drops "hero" from its title and expectations; the banner expectations stay. `qa.home.spec.ts` line 56 case "hero pill and banner click land on /products/ listing" loses the hero-pill part; the banner click becomes a click on the first banner's "ช้อปเลย" button landing on `/products/`. Nothing else in these files changes.
- **Definition of Done**:
  - [ ] `pnpm vitest run -c tests/vitest.qa.config.ts tests/unit/qa.home-page.test.tsx`
  - [ ] `pnpm build && pnpm exec next start -p 3100`, then `pnpm exec playwright test -c tests/playwright.qa.home.config.ts` (stop `next-server` by its PID afterwards)
  - [ ] `pnpm typecheck`
- **do not touch**: `src/`, `e2e/`

### T-017 — Full-suite regression
- **complexity**: low
- **ACs covered**: `foundation — design s6 "Not touched" and "confirm" rows`; guards every AC above against the shared-shell change (sticky header, new breakpoint, new labels, new footer band)
  - AC-025: at 360, 768 and 1280 px no horizontal overflow and the target-size rule holds on `/`.
  - AC-026: layout shift stays below 0.1.
  - Kept-unchanged rules of req s1 (bar close removes it, reload restores it, focus to the logo; header 64 / 70 px flat; inert icons with badge `0`; skip link; menu closes on Esc, link and route change; `GET /` is 200 with no redirect; four-state rules below the banners).
- **design refs**: s6 "Not touched" paragraph
- **files touched**: test files only, and only the ones a run shows failing because of an intended P-01 change: `e2e/listing-category.spec.ts`, `e2e/responsive.spec.ts`, `e2e/responsive.mobile.spec.ts`, `e2e/design-hit-focus.spec.ts`, `e2e/design-listing.spec.ts`, `e2e/states-*.spec.ts`, `e2e/product-*.spec.ts`, `tests/qa.spec.ts`, `tests/qa.p02.spec.ts`
- **depends on**: T-016
- **What to do**: run the commands below. For each failure decide: (a) the test asserts an old value that P-01 intentionally changed (old nav label, 1024 header crossing, header not sticky, hero, footer band) → fix the expectation, keeping the AC id and hard-coding the new value; (b) the shipped code is wrong or a pre-existing AC is violated (for example a focused element hidden under the sticky header on a listing or product page, or the nav overflowing between 1200 and 1280) → do not edit `src/`; stop and report `GAP:` with the failing test and the section of the design involved. Confirm without editing: `e2e/listing-category.spec.ts` line 29 and `tests/qa.p02.spec.ts` line 13 still find `ผลิตภัณฑ์บำรุงผิว` through the substring name `บำรุงผิว`, and `getByRole("banner")` in `e2e/states-loading.spec.ts`, `e2e/states-error.spec.ts` and `e2e/product-states.spec.ts` still resolves to the single header.
- **Definition of Done**:
  - [ ] `pnpm typecheck && pnpm build`
  - [ ] `pnpm test` (whole Vitest suite, including `tokens.test.ts` and `style-rules.test.ts`)
  - [ ] `pnpm exec playwright test` (every e2e spec, desktop and mobile projects)
  - [ ] `pnpm build && pnpm exec next start -p 3100`, then `pnpm exec playwright test -c tests/playwright.qa.config.ts`, `-c tests/playwright.qa.p02.config.ts` and `-c tests/playwright.qa.home.config.ts` (stop `next-server` by its PID afterwards); `pnpm vitest run -c tests/vitest.qa.config.ts`
  - [ ] `git status --porcelain next-env.d.ts` is clean (restore with `git checkout -- next-env.d.ts` if `next dev` rewrote it)
- **do not touch**: everything under `src/` (a code defect is reported, not fixed here)

## Amendments
none
