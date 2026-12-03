# Design: landing-page-redesign P-01 — shell and hero

Reads: `00-outline.md` section 3 (kept as written), `01-requirements.md` AC-001..AC-047 (AC-021 withdrawn). Amended 2026-12-02 for the owner ruling "match the reference 100%" (log in section 9). `ux` writes `02b-ux.md` (arrow, dot, pause, drawer look); on what is shown it wins, on data and contract this file wins.

Dependencies that go through the **design lane first** (`docs/design/DESIGN.md` and `src/app/globals.css` are not feature files; `src/app/tokens.test.ts` and `style-rules.test.ts` guard them):
| # | change | why |
|---|---|---|
| D-1 | token `--radius-banner: 12px` (banner and image corners; supersedes the 5 px `rounded-media` decision of 2026-12-02 for banners only) | AC-041 |
| D-2 | breakpoint token `--breakpoint-nav: 75rem` (1200 px, utility prefix `nav:`) | AC-005, AC-036; Tailwind's `xl` is 1280 |
| D-3 | z-layer for the sticky header: 30 (below the drawer's 40, above content); DESIGN.md s2 "header and bar static" is reversed | AC-037 |
| D-4 | divider `#EBEBEB` is drawn with the existing `border` token (`#e6e8eb`, 5 levels apart per channel) | AC-045; a new token only if the owner insists |

## 1. Overview and options considered
| topic | chosen | rejected | reason |
|---|---|---|---|
| Endless banner loop | Swiper `loop: true`, as the reference (`"loop":true`); duplicate slides get `tabindex="-1"` on their button and `aria-hidden` (set in `onLoopFix` / `onInit`); keyboard reveal uses `slideToLoop(realIndex)` | `rewind: true` (the earlier choice) | AC-013: the reference keeps moving forward past the last banner; rewind sweeps backwards through all seven. Duplicates are a keyboard hazard only if they stay focusable, which the effect prevents |
| Autoplay (bar and banners) | Swiper `Autoplay` module (inside installed `swiper` 14.5.0, no new dependency); one shared hook `useAutoplayPause` decides running = not reduced-motion, not user-paused, not hovered, not focus-within | own `setInterval`; module's `pauseOnMouseEnter` only | AC-016 / AC-033 / AC-017 / AC-034 need focus and a button; one rule for both carousels |
| Bar markup | a message is `{ text, link? }`; message 3 carries the link `คลิกที่นี่` | message as plain string | AC-030 needs a link inside one message |
| Banner structure | image box (square, clipped, 12 px) with a white pill `ช้อปเลย` link at bottom centre; the image is not a link | whole image a link (the earlier design) | the reference's only link is that button; the bottom-centre button is also how the reference avoids the arrows (AC-042) |
| Arrows and dots | arrows overlaid, vertically centred at the edges; dots are our own `<button>` list from React state | `CarouselControls` row; Swiper `Pagination` module (span bullets, 44 px hit area impossible) | AC-042, AC-043, AC-025. `CarouselControls.tsx` stays for P-02 product carousels |
| Header breakpoint | `nav:` = 1200 px (D-2), used by `Header`, `MobileMenu`, `IconButton` | keep `lg` (1024) | AC-005 / AC-036 |
| Sticky header | `sticky top-0` on `<header>` with the page colour as opaque background, plus `scroll-padding-top` equal to the header height on `html` | `fixed` with a spacer; hide-on-scroll-up | sticky needs no spacer, so no layout shift (AC-026); `scroll-padding` keeps focus visible under it (AC-047); hide-on-up is not in the saved file (Q-09) |
| Mobile menu | left drawer, backdrop, focus wrap (unchanged from the earlier design) | dropdown; `inert` on `<main>` | AC-006, AC-024 |
| Hero cards | deleted | kept below banners | AC-008 |
| Shipping/payment wording | `src/config/policy.ts` still created for P-02..P-04; the bar does not use it | wiring the bar to it | the bar no longer states those terms (AC-001); AC-021 withdrawn |
| Footer shell | change classes of `Footer.tsx` (band, paddings, bottom row); columns stay as they are | rebuild the footer to the reference's five columns | columns, certifications, subscribe are P-04 |

## 2. Data model
Not applicable (no database). Static config only.

```ts
// src/config/policy.ts (new, unchanged from the earlier design; unused by P-01 code)
export const shopPolicy = { freeShippingThailand: "ส่งฟรีทุกคำสั่งซื้อภายในประเทศไทย", cashOnDelivery: "รองรับการชำระเงินปลายทาง" } as const;

// src/config/announcements.ts — type and data change (AC-001, AC-030)
export type BarMessage = { text: string; link?: { label: string; href: string } };
export const announcements: BarMessage[] = [
  { text: "สมัครสมาชิกใหม่รับทันทีคูปอง ฿150" },
  { text: "ลูกค้าเก่ารับคูปอง ฿300" },
  { text: "11.11 Sale เริ่มแล้วลดสูงสุดถึง 75%", link: { label: "คลิกที่นี่", href: "/products/" } },
];
export const BAR = { delayMs: 3000, speedMs: 400, gap: 15 } as const; // ref data-swiper: speed 400, spaceBetween 15, autoplay default delay

// src/config/menu.ts — six items (AC-004)
// หน้าแรก "/", สินค้าทั้งหมด "/products/", ผลิตภัณฑ์บำรุงผิว "/product-category/skincare/",
// ผลิตภัณฑ์เพื่อสุขภาพ "/product-category/product-health/", ผลิตภัณฑ์อาหารเสริม "/product-category/healthy/",
// บทความ / รีวิวผลิตภัณฑ์ "/products/"   // reference: /blogs, no such page (Q-07)
```
`Header.tsx` and `MobileMenu.tsx` key list items by `label` (two items now share `/products/`).

`src/config/home.ts`: `heroCards` and `HeroCard` removed; `banners: Banner[]` with the type unchanged (`{ image, href }`), 7 entries in the **reference's order** (the earlier table was in a different order). `href` is the target of the `ช้อปเลย` button. Pixel sizes are the reference's `width`/`height` attributes; copy the real size from the existing entries where they agree.
| # | `image.file` (in `public/home/`) | reference source (`home-images.json`) | size | reference button target (does not exist) | href used |
|---|---|---|---|---|---|
| 1 | `hero-1.webp` | `2026/10/15xparn.webp` | 1080 | `/product-brand/trylagina` | `/products/` |
| 2 | `hero-2.webp` | `2026/10/3011002600001.webp` | 1080 | `/product-brand/trylagina-hya` | `/products/` |
| 3 | `banner-1.webp` | `2026/09/Banner15771_0.webp` | 1080 | `/product-brand/trylagina-bright` | `/products/` |
| 4 | `banner-3.webp` | `2026/09/imageM20-2_0.webp` | 1080 | `/product-brand/minus20` | `/products/` |
| 5 | `banner-4.webp` | `2026/08/pmbanner.webp` | 1080 | `/product-brand/promys` | `/products/` |
| 6 | `hero-3.webp` | `2026/10/1-1-web-4.webp` | 1040 | `/product-brand/collakenko` | `/products/` |
| 7 | `banner-5.webp` | `2026/11/banner-laura.webp` | 1254 | `/product-brand/laura` | `/products/` |

alt `แบนเนอร์โปรโมชั่น 1577shop <n>` (the reference has an empty alt; ours keeps a text alt because the promo text is inside the image). No new image; `home-images.json` unchanged.

**Link log (target missing in our app, nearest page used).** Banner buttons 1-7: `/product-brand/<brand>` to `/products/`. Bar message 3: `/promotions/all-brand` to `/products/`. Menu "บทความ / รีวิวผลิตภัณฑ์": `/blogs` to `/products/`. Footer links to `/contact`, `/faq` etc. are P-04. Migration: none; rollback = revert the commit.

Constants in `BannerCarousel.tsx`: `AUTOPLAY_DELAY_MS = 3000`, `SPEED_MS = 800`, `BANNER_GAP = { base: 15, lg: 16 }` (ref `image_spacing_custom` 16, tablet and mobile 15; Swiper breakpoints 0 / 768 / 1024 as `BANNERS_PER_VIEW`).

New strings in `src/config/strings.ts`: `menuTitle: "เมนู"` (the reference's drawer title is English "Menu"; the UI is Thai), `bannerPause: "หยุดเลื่อนอัตโนมัติ"`, `barPause: "หยุดข้อความอัตโนมัติ"`, `autoplayPlay: "เล่นต่อ"`, `bannerShopNow(alt)` = `ช้อปเลย ${alt}` (visible text first, label-in-name), `bannerDot(n)` = `ไปที่แบนเนอร์ ${n}`. Existing: `heroShop` (= ช้อปเลย, used by the category tiles) is reused for the button's visible text; `carouselCounter` stays for the live region.

## 3. API / service contract
Not applicable: no endpoint, no server action. `GET /` keeps `force-dynamic` and its 200 with no redirect (`src/app/page.tsx`). Error cases (AC-022, AC-023) are render rules, see section 4.

## 4. UI contract
| component / page | props in | events out | own state | new or existing |
|---|---|---|---|---|
| `useAutoplayPause` | `swiper`, `reducedMotion` | returns `{ userPaused, toggle, rootProps }` | `userPaused`, `hovered`, `focusInside` | (new) `src/components/useAutoplayPause.ts` |
| `AnnouncementBar` | `slides: BarMessage[]` | none | dismissed, current, swiper | existing `src/components/shell/AnnouncementBar.tsx`, changed |
| `Header` | none | none | none | existing `src/components/shell/Header.tsx`, changed |
| `MobileMenu` | `items: MenuItem[]` | none | `open` | existing `src/components/shell/MobileMenu.tsx`, restyled |
| `IconButton` | prop `hideBelowLg` renamed `hideBelowNav` | none | none | existing `src/components/shell/IconButton.tsx` |
| `BannerCarousel` | `banners: Banner[]` | none | swiper, index, announcement + hook state | existing `src/components/home/BannerCarousel.tsx`, rebuilt |
| `Footer` | none | none | none | existing `src/components/shell/Footer.tsx`, class changes only |
| `HeroCards` | — | — | — | deleted `src/components/home/HeroCards.tsx` |
| `ShopCard` | unchanged | | | existing, still used by `CategoryTiles.tsx` |

**`useAutoplayPause`.** `rootProps` = `onMouseEnter/Leave` and `onFocus/onBlur` (blur counts only when focus leaves the root: check `relatedTarget`). An effect calls `swiper.autoplay.pause()` when `hovered || focusInside || userPaused`, else `.resume()` (`.start()` first after a `stop`). `userPaused` is toggled only by the button; never cleared by blur or mouse leave. With reduced motion the hook is not used and the `autoplay` option is absent.

**AnnouncementBar (AC-001, 002, 030..035).** `modules={[Autoplay]}`, `loop`, `speed={reducedMotion ? 0 : BAR.speedMs}`, `spaceBetween={BAR.gap}`, `autoplay={{ delay: 3000, disableOnInteraction: false }}` unless reduced motion; root `<div>` gets `rootProps`. Order of controls: previous, messages, next, **pause (new, hidden with reduced motion)**, close; each 44 px below `lg` (`buttonClass` already). The pause button shows a pause or play glyph by state (`ux` draws it) and `aria-label` `barPause` / `autoplayPlay`. Message text 13 px (`text-xs`, exists), slide `px-5` (ref `px-20` = 20 px; replaces `px-2`); text may wrap to two lines at 360 inside the 44 px bar (line-height ≥ 1.4 keeps two lines ≤ 44 px; measure at 360 with the long third message, AC-025). The link: `<Link href className="inline-flex min-h-11 items-center underline lg:min-h-6">`, `tabIndex={i === current ? 0 : -1}` because inactive slides stay `aria-hidden`. `aria-live` is `"off"` while rotating and `"polite"` while paused or reduced-motion, so a screen reader is not interrupted every 3 s. Close behaviour unchanged.

**Header (AC-003..005, 036..039, 047).** `<header className="sticky top-0 z-30 bg-page">` (D-3; `bg-page` is the existing token, same colour as the page so it looks transparent at the top). Inner grid: below `nav:` the existing `grid-cols-[1fr_auto_1fr]` mobile row, 64 px; from `nav:` `nav:grid nav:grid-cols-[1fr_auto_1fr] nav:h-[70px]` with logo `justify-self-start`, nav `justify-self-center` (equal 1fr sides give the centre within 2 px, ref: three `flex:1` areas), icons `justify-self-end` with 5 px between (`gap-[5px]`; ref `gap-5`). Desktop nav labels 15 px / 600 (heading font per DESIGN: Noto Sans Thai is the reference's nav font, loaded as `font-footer` already? check `src/app/layout.tsx`; otherwise the existing nav face stays); gap between links 30 px (ref `gap-30`), reduced to 20 px only if AC-005 at 1200 fails the 16 px clearance (calibrate; one constant). Every `lg:` in `Header.tsx` becomes `nav:`. Hover (AC-038): the value is measured in the calibrate step and written to `02b-ux.md`; implemented in `NavLink.tsx`. `html { scroll-padding-top: 64px }` and `@media (min-width: 75rem) { 70px }` inside `@layer base` of `globals.css` (AC-047).

**MobileMenu drawer (AC-006, 007, 024, 039).** As in the earlier design (fixed overlay, backdrop with `onClick`, panel `w-[min(320px,85vw)]`, navy header row with `menuTitle` and the close button, focus wrap on Tab / Shift+Tab, Esc, scroll lock, close on pathname change), plus: header row padding `py-[15px] px-[30px]`, title 15 px / 600 white, close icon at the right (ref `panel__header … py-15 px-30`); six rows `min-h-12`; the `matchMedia` that closes the menu is `(min-width: 75rem)` (was 1024) and the wrapper class `nav:hidden`. Backdrop is a `bg-navy` layer with an opacity utility (no new token).

**BannerCarousel (AC-008..020, 022, 023, 040..044).** `"use client"`; `if (banners.length === 0) return null`. Swiper: `modules={[Autoplay]}`, `loop`, `slidesPerView`/`slidesPerGroup` 1 / 2 / 3 at 0 / 768 / 1024 (`BANNERS_PER_VIEW`, unchanged), `spaceBetween` 15 → 16 at 1024 (`BANNER_GAP`), `speed={reducedMotion ? 0 : 800}`, `autoplay={{ delay: 3000, disableOnInteraction: false }}` unless reduced motion, `touch-pan-y`. `--slide-width` per breakpoint becomes `calc((100% - gap*(n-1)) / n)` in `BANNER_WIDTH_VARS` (same value Swiper writes later; protects AC-026). Slide:
```tsx
<SwiperSlide style={slideStyle} onFocus={reveal}>
  <div className="group relative aspect-square overflow-hidden rounded-banner">   {/* D-1 */}
    <img … className="absolute inset-0 h-full w-full object-contain motion-safe:transition-transform motion-safe:duration-[…] [@media(hover:hover)]:group-hover:scale-[…]" />  {/* AC-044: scale and duration calibrated */}
    <Link href={href} aria-label={bannerShopNow(alt)} className="absolute bottom-[25px] left-1/2 -translate-x-1/2 …white pill as ShopCard.tsx (h-[50px], px-6, bg-white, text-navy, rounded-pill)">ช้อปเลย</Link>
  </div>
</SwiperSlide>
```
The pill classes are the approved variant already in `src/components/home/ShopCard.tsx` line 27 (`inline-flex h-[50px] items-center rounded-pill bg-white px-6 text-base text-navy`), minus its absolute offsets; reduced motion removes the zoom (`motion-safe:`). `img` keeps `width`/`height`, eager only for slide 1 (real index 0), `alt`, and its alt text is shown in the same square box if the file fails (AC-023: the box has `aspect-square`, the button is a sibling, so it survives). Duplicate slides: `onLoopFix` / `onInit` / `onSlidesUpdated` set `tabIndex = -1` and `aria-hidden="true"` on `.swiper-slide-duplicate a`. `reveal(realIndex, target)`: as the existing function but `swiper.slideToLoop(realIndex)`; `isFullyShown` uses the slide's real position; the page must not scroll sideways (AC-019).

Controls, inside `<section aria-label="แบนเนอร์โปรโมชั่น" className="relative" {...rootProps}>`:
- previous / next: absolute at the carousel edges (`left-[10px]` / `right-[10px]`, `top-1/2 -translate-y-1/2`; offsets, circle size, colours calibrated, AC-042), 7 x 11 chevron icons (ref), never disabled, `h-11 w-11` below `lg`, `lg:h-10 lg:w-10`; names `carouselPreviousLabel(REGION_NAME)` / `carouselNextLabel(REGION_NAME)` (existing in `strings.ts`). They sit over the image's vertical middle; the button is at the bottom, so the rectangles never meet (AC-042 test checks it).
- dots (AC-043): `<ul>` of `banners.length` `<button aria-label={bannerDot(i+1)} aria-current={i === real ? "true" : undefined}>` under the images (inside the section, below the swiper, 11 px of height reserved so CLS stays zero); `onClick` → `swiper.slideToLoop(i)`; hit area 44 px below `lg` by padding; visual dot size calibrated.
- pause/play button: bottom corner over the image area is avoided; place it in the dots row at the right end (`ux` finalises); named `bannerPause` / `autoplayPlay`; not rendered with reduced motion.
- live region `role="status"` announces `carouselCounter(i+1, total)` only for user-initiated changes (arrow, dot, key), not for autoplay. The visible counter and `CarouselControls` are removed from this component.

**Footer shell (AC-045, 046).** `Footer.tsx`: `<footer className="bg-white">` (existing token); columns wrapper `py-10` becomes `pt-[65px] pb-6 md:pt-20 md:pb-[55px]` (ref: 65 px mobile top; 80 / 55 desktop; the 768-1023 value is not in the file, `md` assumed, calibrate); the bottom row `<p className="border-t border-border …">` keeps the `border` token divider (D-4) and gets `pt-[15px] pb-[30px] md:pt-[17px] md:pb-8`. Container stays `container-page` (the reference's 1410 px boxed width is P-04's layout work). Columns, links and icons are untouched.

**Home page.** `src/app/page.tsx`: remove the `HeroCards` and `heroCards` imports and the element; keep `pt-[15px]` on the wrapper and rewrite its comment: the 15 px keeps the first banner inside 800 px high at 360 (AC-028: 44 + 64 + 15 + 330 = 453).

States of every screen touched:
| state | triggered when |
|---|---|
| loading | not applicable: bar, header, drawer, banners and footer shell read no data; the three product sections below keep their `Suspense` skeletons (`src/app/page.tsx`) |
| empty | `banners.length === 0` → region absent (AC-022) |
| error | a banner image fails to load → alt shown in its square box (AC-023); the data-section error state is untouched |
| no permission | not applicable: public page |

Routing: unchanged. Cross-page shared state: none (bar dismissal is the existing local state). Client validation: none.

## 5. Sequence
not applicable (no flow with more than two parties).

## 6. Impact on existing code
| file | change | breaking? |
|---|---|---|
| `docs/design/DESIGN.md`, `src/app/globals.css` | D-1..D-3 through the design lane (tokens, breakpoint, z-layer, sticky); `scroll-padding-top` rule | tokens test updates |
| `src/config/policy.ts` | (new) `shopPolicy`, unused by P-01 | no |
| `src/config/announcements.ts` | `BarMessage`, three reference messages, `BAR` | importers of `announcements` (layout, tests) |
| `src/config/menu.ts` | six items, long labels | tests matching labels |
| `src/config/strings.ts` | add `menuTitle`, `bannerPause`, `barPause`, `autoplayPlay`, `bannerShopNow`, `bannerDot` | no |
| `src/config/home.ts` | remove `heroCards`, `HeroCard`; 7 banners in the reference order | `page.tsx`, `HeroCards.tsx`, `home.test.ts` |
| `src/components/useAutoplayPause.ts` | (new) hook | no |
| `src/components/shell/AnnouncementBar.tsx` | autoplay, pause, link, wrap, aria-live | tests of the bar |
| `src/components/shell/Header.tsx`, `IconButton.tsx`, `MobileMenu.tsx`, `NavLink.tsx` | `nav:` breakpoint, sticky, grid, drawer, hover | all header e2e |
| `src/components/shell/Footer.tsx` | shell classes | no |
| `src/components/home/BannerCarousel.tsx` | rebuilt as section 4 | counter and disabled-arrow behaviour removed |
| `src/components/home/HeroCards.tsx` | delete | yes (import in `page.tsx` removed) |
| `src/app/page.tsx` | drop hero, update comment | no |

**Existing tests that must change** (each keeps its AC id; values hard-coded per `.agent/project.md`):
| file | what changes |
|---|---|
| `src/config/menu.test.ts` | six items and labels (AC-004) |
| `src/config/home.test.ts` | drop `heroCards`; 7 banners in the reference order; hrefs `/products/` |
| `src/config/home-images.test.ts` | counts unchanged (no file moves); assert every `banners[].image.file` is in the manifest and `public/home/`, and the 7 sources in order |
| `src/config/announcements.test.ts` (new or existing: confirm with Glob) | the three exact messages and the link (AC-001, AC-030); **replaces the AC-021 policy comparison** |
| `src/components/home/BannerCarousel.test.tsx` | 7 banners, button per slide, no counter, arrows never disabled, loop, dots, pause button, empty list |
| `src/components/home/HeroCategory.test.tsx` | remove hero-card cases; keep the category-tile cases |
| `tests/unit/qa.home-page.test.tsx` (AC-025 case) | drop "hero" from the expectation (QA suite, `tests/vitest.qa.config.ts`) |
| `e2e/shell-bar.spec.ts` | slide texts (AC-001); the loop test now also covers autoplay, hover / focus pause, pause button, reduced motion (AC-031..035), the link (AC-030) |
| `e2e/shell-header.spec.ts` | nav labels and six links (AC-004); breakpoint cases at 1199 / 1200 (AC-005, AC-036); sticky (AC-037); hover (AC-038) |
| `e2e/design-shell.spec.ts` | nav centred (AC-003); drawer cases; any `1024` crossing becomes `1200` (AC-039) |
| `e2e/shell-menu.mobile.spec.ts` | drawer panel, backdrop (AC-007), focus wrap (AC-024), crossing 1200 (AC-039), link name `ผลิตภัณฑ์บำรุงผิว` |
| `e2e/listing-category.spec.ts` line 29 | `บำรุงผิว` is a substring of the new label; confirm, no edit expected |
| `e2e/home.spec.ts` | hero-before-banner check removed; first-screen tests measure the banner (AC-028, AC-029); the "page rendered" marker (line 16) becomes the banner region |
| `e2e/home-layout.spec.ts` | remove AC-006, AC-007 and the hero parts; target-size, overlap and spacing sweeps gain the arrows, dots, pause buttons, `ช้อปเลย` buttons, bar link (AC-025); first-screen budgets |
| `e2e/home-carousels.spec.ts` | AC-010 (no autoplay) replaced by AC-014..AC-018; 7 banners, reference order (AC-009), gaps, corners (AC-041), loop direction (AC-013), arrows overlay (AC-042), dots (AC-043), zoom (AC-044), touch (AC-020), reduced motion |
| `e2e/home-quality.spec.ts` | eager first hero image becomes the first banner image |
| `e2e/design-quality.spec.ts` | CLS sweep adds a 600 px scroll and bar rotation (AC-026) |
| `e2e/*` footer checks (new spec `e2e/footer-shell.spec.ts`) | AC-045, AC-046 at 1280 and 360 |
| `tests/qa.home.spec.ts` line 56 | "hero pill" part removed (QA suite) |

Not touched: `e2e/states-*.spec.ts`, `product-*.spec.ts` (they use `getByRole("banner")` = the `<header>`; with a sticky header re-run them for covered elements), listing and product pages other than through the shared shell.

## 7. Traceability
| AC | covered by |
|---|---|
| AC-001, 030 | `announcements.ts`, `AnnouncementBar.tsx` (link) |
| AC-002 | `AnnouncementBar.tsx` (loop buttons) |
| AC-031..035 | `AnnouncementBar.tsx`, `useAutoplayPause.ts`, `strings.barPause/autoplayPlay`, reduced-motion branch |
| AC-003, 005, 036 | `Header.tsx` grid and `nav:` (D-2), `IconButton.tsx` |
| AC-004 | `menu.ts`, `Header.tsx` nav |
| AC-037, 047 | `Header.tsx` sticky (D-3), `globals.css` `scroll-padding-top` |
| AC-038 | `NavLink.tsx` hover (calibrated) |
| AC-006, 007, 024, 039 | `MobileMenu.tsx` drawer, backdrop, wrap, 1200 crossing; `strings.menuTitle` |
| AC-008 | `page.tsx`, `HeroCards.tsx` deleted, `home.ts` |
| AC-009 | `home.ts` banners table (section 2) |
| AC-040 | `BannerCarousel.tsx` slide button, `strings.bannerShopNow` |
| AC-010..012 | `BannerCarousel.tsx` breakpoints, `spaceBetween`, `BANNER_WIDTH_VARS` |
| AC-041 | `rounded-banner` (D-1) |
| AC-013 | `loop`, arrows never disabled |
| AC-014..017 | `Autoplay` module, `useAutoplayPause`, pause button, `strings.bannerPause/autoplayPlay` |
| AC-018 | reduced-motion branch (no `autoplay`, `speed 0`, no pause button, `motion-safe:` zoom) |
| AC-019 | `reveal()` with `slideToLoop`, duplicate `tabindex` |
| AC-020 | `touch-pan-y` class |
| AC-042 | overlaid arrow buttons |
| AC-043 | dots list, `strings.bannerDot` |
| AC-044 | image hover zoom classes |
| AC-021 | withdrawn |
| AC-045, 046 | `Footer.tsx` shell classes (D-4) |
| AC-022 | `banners.length === 0` return null |
| AC-023 | square box + `alt`, button as sibling |
| AC-025 | control sizes in bar, banner, dots, drawer rows, footer links unchanged |
| AC-026 | pre-measured `--slide-width`, `sticky` (no spacer), reserved dots row, fixed `aspect-square` |
| AC-027 | `public/home/` and `home-images.json` unchanged, `home-images.test.ts` |
| AC-028, 029 | `page.tsx` top padding, banner box sizes |

## 8. Threat model
No sensitive data and no new entry point: no endpoint, form, storage, cookie or third-party script; every image is same-origin (`/home/*`). All links are fixed internal paths from config (no external host, no user input, no `target=_blank`). The bar's coupon amounts are static display text; nothing is computed, applied or sent (finance profile: Woo stays the system of record). Drawer, pause and bar state live in component memory only. No new dependency (`Autoplay` ships inside the installed `swiper`).

## 9. Changes after GATE 1
- 2026-12-02 — whole design (sections 1, 2, 4, 6, 7; AC-001..AC-047) — owner ruling "match `docs/example/landingPage.html` 100%" overrides Q-01..Q-06 — bar shows the reference's three messages with the 11.11 link and rotates by itself (pause button, reduced motion kept); header breakpoint 1200 px (`nav:`), sticky header, six nav items incl. "บทความ / รีวิวผลิตภัณฑ์"; banners in the reference order with `ช้อปเลย` buttons, `loop`, overlaid arrows, dots, 12 px corners, hover zoom; footer shell values; AC-021 withdrawn; token dependencies D-1..D-4 added
- 2026-12-02 — link log — brand pages `/product-brand/*`, `/promotions/all-brand`, `/blogs` do not exist — all point to `/products/` (table in section 2)
