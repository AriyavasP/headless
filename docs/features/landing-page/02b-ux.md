# UX: landing page (home at `/`)

Binding look: `docs/design/DESIGN.md` ("D s<n>"). Live reference: `docs/ux/screens/current-home.png`. Earlier UX: P-01 = `storefront-shell-catalogue/p01-shell-listing/02b-ux.md`, P-02 = `.../p02-product-detail/02b-ux.md`, ALD = `apply-live-design/02b-ux.md`. Modelled on `/products/` (S-01 of ALD) for cards, skeletons and errors.

## 1. Users and top tasks
| role | top tasks, most frequent first | context |
|---|---|---|
| Anonymous shopper | 1 open a product from a carousel; 2 enter a category (hero card, tile or "ดูทั้งหมด"); 3 notice the current campaign (banners); 4 read an answer (FAQ) or find a contact channel | Thai shopper, mostly phone at 360 px, first or occasional visit, no training |

## 2. Navigation and page inventory
| page | reached from | purpose |
|---|---|---|
| S-01 `/` | logo, หน้าแรก, direct URL | show what the shop sells and lead into `/products/`, a category or a product |

- Every top task starts on `/` and ends on an existing page: `/product/<slug>/`, `/product-category/<slug>/` or `/products/`. Back is the browser back; the `/` scroll position is restored by the browser.

## 3. Task flows
### F-01 — shopper opens a best seller
1. `/` at 360 — scrolls to สินค้าขายดี → the first 2 cards show, a controls row (ก่อนหน้า, ถัดไป) sits under them.
2. taps ถัดไป until the wanted card shows (each tap moves one screenful of cards) → previous button becomes enabled.
3. taps the card → `/product/<slug>/`.
- Step budget: 1 tap if the card is among the first visible; at most 5 taps for card 10 (4 ถัดไป + 1 card) at 360, at most 3 at 1024+. Scrolling is not counted.

### F-02 — shopper enters a category
1. Hero card, category tile or "ดูทั้งหมด" under a carousel — one tap → `/product-category/<slug>/` or `/products/`.
- Step budget: 1 tap. The header menu path (P-01 UX-002) stays as the second route.

### F-03 — shopper reads FAQ answers
1. Taps a question → its answer opens in place, the icon changes from plus to minus; other open answers stay open.
2. Taps it again → closes.
- Step budget: 1 tap per answer; no navigation; the page does not jump.

### F-04 — a product section fails
1. The section shows its heading, the message โหลดสินค้าส่วนนี้ไม่สำเร็จ and the link ดูสินค้าทั้งหมด → 1 tap → `/products/`.

## 4. Screen specs
### S-01 — `/`
- **Primary action (exactly one):** open a product. The page has no filled navy button; the first screen offers the hero card links, the product cards are the main path. Hero "ช้อปเลย" is a white pill, secondary in weight.
- **Information hierarchy:** hero photos first, banner second, สินค้าขายดี cards third; below that tiles and category carousels; FAQ, why-us and contact last. Section titles are `h2`, `title` 26 / 600 head (D s2.3), centred (as the live titles and D s3 page titles). The only `h1` is the hidden `1577shop` (AC-001), so the first visible text is the hero.
- **Layout pattern:** vertical stack of sections inside `container-page`, rhythm 30 px (360) / 40 px (1280) between sections (D s4), heading to content 15 px.
- Section specs (only what differs from `/products/`):

| section | 360 | from 768 / 1024 | notes |
|---|---|---|---|
| Hero cards | 1 column, 3 cards stacked, 15 px gap, aspect 4:3, `object-cover` | 3 equal columns from `md`, gap 15 (md) / 30 (lg), aspect 1:1 | image fills card, `rounded-media` (5 px, the only radius token that fits; live is larger, D s2.4); "ช้อปเลย" pill bottom-left, 15 px inset, white fill, navy text, 50 px high, pill radius; text never sits directly on a photo |
| Banner carousel | 1 slide per view, full container width, aspect from the image (width and height set) | same, 1 per view | controls row below, not on the image: ก่อนหน้า, `n จาก total`, ถัดไป; no autoplay (AC-010) |
| Product carousels (best sellers, 3 categories) | 2 cards per view | 3 per view at 768, 4 at 1024+ (design s4) | cards are `ProductCard` unchanged, same column padding as the listing grid (7.5 px, 15 px from `lg`) so a card is as wide as on `/products/`; next moves one screenful (`slidesPerGroup` = cards per view); controls row below: ก่อนหน้า, [ดูทั้งหมด], ถัดไป |
| Category tiles | 1 column, 3 stacked, aspect 4:3 | 3 columns from `md`, aspect 1:1 | image with the "ช้อปเลย" pill (as hero); the category name sits below the image, centred, `card-title` style at 16 px; whole tile is one link |
| FAQ | full width, 4 rows | max width 800 px, centred | accordion per D s3 (Prompt 600 16 px question, `border-border` rules, plus / minus icon, row ≥ 44 px) |
| Why us | 3 rows stacked | 3 columns separated by 1 px `border-border` rules | **not** three equal cards (D s9): no fill, border box, radius or icon tile; title 600 head 16, description 15 body below it |
| Contact | one column list | two columns: company and address left, channels right | label 600, value 400; phone and email are links; social links are text links with names, not icon-only |

- Controls row (new pattern, section 5): arrows are 44 x 44 below `lg`, 40 x 40 from `lg`, icon 20 px, navy on page, 10 px apart, "ดูทั้งหมด" is a 50 px outline pill (1 px `border-border`, navy text, same look as pagination items) between them.
- States:

| state | content | next action offered |
|---|---|---|
| loading | each product section: its heading, then square grey blocks (D s3 skeleton, `animate-pulse`, off under reduced motion), a card-shaped row sized as the loaded section, and `role="status"` text กำลังโหลด; hero, banner and static blocks are already real | none needed; the rest of the page is usable |
| empty | the product section is absent: no heading, no gap (AC-025) | the page continues with the next section |
| error | the section's heading, an icon plus the message โหลดสินค้าส่วนนี้ไม่สำเร็จ in `text-sale`, and the link ดูสินค้าทั้งหมด (50 px outline pill) | ดูสินค้าทั้งหมด → `/products/` |
| no permission | not applicable, public page | not applicable |
| success | the page | open a card, tile, hero or banner |

## 5. Interaction rules
- **Reused by name, unchanged:** skip link, focus ring, skeleton with `role="status"`, current page cue (`src/app/layout.tsx`, `globals.css`, `NavLink.tsx`, `ProductGridSkeleton.tsx`: P-01 s5); `ProductCard`, `PriceView` (`src/components/catalogue/`); inert controls (`IconButton.tsx`); accordion look and hit-area-by-padding (D s3, D s6.1; ALD s5); **gallery arrows** pattern (P-02 s5, `ProductGallery.tsx`): previous / next use `disabled` at the ends and when a press disables the pressed button, focus moves to the other one; the hidden `role="status"` announcement uses `thumbnailLabel` (`src/config/strings.ts`).
- **Carousel** (new, `src/components/home/ProductCarousel.tsx` and `BannerCarousel.tsx`, Swiper as `ProductGallery`): no autoplay, no loop, no dots. Controls row under the slides (never on top of them, so no two targets overlap). Button names are `ก่อนหน้า <section title>` and `ถัดไป <section title>` (start with the AC text, unique per carousel). Swipe moves the slides and does not block vertical page scroll (`touch-action: pan-y`). Every slide link stays a Tab stop; when Tab or Shift+Tab focuses a slide that is off-screen, the carousel moves so that slide shows fully and the page does not scroll sideways. Transition ≤ 200 ms, `speed 0` under `prefers-reduced-motion` (as the gallery). The focus ring on cards inside a carousel is the **inset** ring `ProductCard` already uses (ALD UX-002), because the carousel clips its overflow.
- **Whole-card link** (new, `HeroCards`, `CategoryTiles`, banner slide): the image and pill are one `next/link`, one Tab stop. Accessible name `ช้อปเลย <label>`; the image has `alt=""` (name carries the meaning; ALD U-02 rule) except banners, whose `alt` is required (AC-010) and is the name of the slide link. Focus ring: 2 px navy, offset 2 px, drawn outside the card on the page background, so it holds 3:1 whatever the photo is.
- **FAQ** (new, `src/components/home/Faq.tsx`, server component): independent rows, any number open; a native `<details>` / `<summary>` meets Enter, Space, state and no-JS needs; the plus / minus mark follows `open`. Focus stays on the question; answers are plain text.
- **Section error** (new, `SectionError.tsx`): inline, no `role="alert"` (up to four can appear at load and would flood a screen reader); icon plus text, never colour alone.
- Forms, feedback, destructive actions, toasts, modals: none.
- **Keyboard order = visual order:** skip link, bar, header, hero 1-3, banner slides then its controls, each carousel's cards then its controls (then ดูทั้งหมด between the arrows as drawn), tiles, FAQ rows, contact links, footer.

## 6. Content and locale
- Thai, friendly and promotional, polite, as the glossary in `.agent/project.md`. Action names: **ช้อปเลย** (hero, tiles), **ดูทั้งหมด** (category carousel), **ดูสินค้าทั้งหมด** (error link to `/products/`), **ก่อนหน้า / ถัดไป** (carousels). These are four different results, so four names; `ดูทั้งหมด` is never used for the link to all products and the reverse. No `ทำการ`, no stacked `มีความ…`, no `ท่าน`.
- Money `฿1,290.00` through `PriceView` / `formatMoney`; no date shown.
- Thai text: the three fonts of D s2.2, body line-height ≥ 1.5 (FAQ answers, why-us and contact descriptions included), headings 1.4, no letter-spacing. Why-us, FAQ and contact text wraps, never truncates. Card titles keep the 2-line clamp of ALD UX-006.
- Commercial claims in the FAQ and why-us text (free delivery, instalments, cash on delivery) are the owner's live wording and are confirmed at GATE 1 (requirements Q4); the FAQ's "click here" links are not copied.

## 7. Accessibility (WCAG 2.2 AA)
- Contrast: all text sits on page, white or a pill: navy / white 16.5:1, navy / page 15.8:1, sale / page 5.76:1, muted / page 5.49:1 (D s2.1). No text is laid on a photo; sky is never a text colour.
- Focus: visible on every link, arrow and FAQ row (global ring; inset on carousel cards; outside ring on hero, tile and banner cards).
- Names: arrows have `aria-label`s (icon-only); social links have visible text.
- State never by colour alone: FAQ open = minus icon plus `open`; disabled arrow = `disabled` plus reduced opacity 0.5 (D s3); error = icon plus text.
- Targets: AC-028; this feature adds the no-overlap rule (UX-002).
- Motion: slide transition ≤ 200 ms and none under reduced motion; no autoplay, so no pause control is needed. Layout holds at 320 px.
- Landmarks: each section is a `section` with `aria-labelledby` its `h2`.

## 8. UX acceptance criteria
| UX ID | Given | When | Then |
|-------|-------|------|------|
| UX-001 | `/` at 360 and at 1280, scrolled to the top | the first screen is measured | at 360 the first hero card's pill is fully visible and the three hero cards end at most 900 px from the page top; at 1280 the three hero cards are fully visible within 800 px and the banner's top edge shows; the best-sellers `h2` is at most 1600 px from the top at 360 and at 1280 |
| UX-002 | `/` at 360 and 1280 with all sections loaded | every visible `a`, `button` and `summary` outside running text is measured | no two targets' boxes overlap; the carousel arrows and the ดูทั้งหมด pill of one controls row are 10 px apart or more |
| UX-003 | best sellers (10 cards) at 360 and at 1280 | ถัดไป is activated until it is disabled | at 360 it takes at most 4 activations and the 10th card is then fully visible; at 1280 at most 2; ก่อนหน้า is disabled on the first view and enabled after the first activation; when the press disables ถัดไป, focus is on ก่อนหน้า, never on `body` |
| UX-004 | the same carousel, keyboard only | Tab reaches card 3 at 360 (off-screen at load), then card 10 | each focused card is fully inside the carousel box, its ring is at least 2 px and not clipped, `document.scrollingElement.scrollWidth` stays at most the viewport width |
| UX-005 | `/` at 360 with touch emulation | a horizontal swipe of 150 px starts on a product carousel, then a vertical swipe of 150 px starts on the same carousel | the first moves the slides by at least one card; the second scrolls the page by at least 100 px and leaves the slides where they were |
| UX-006 | `/` at 360, 768, 1024 and 1280 | cards fully visible in a product carousel are counted and one card is measured | 2, 3, 4 and 4 cards; a card's width equals a card's width on `/products/` at the same viewport within 2 px |
| UX-007 | a product section is loading, then loaded, at 360 and 1280 | the section's height and the `h2` top of the next section are measured both times | height differs by at most 8 px and the next `h2` moves at most 2 px (skeleton includes the controls row space); layout shift of `/` stays within AC-029 |
| UX-008 | best sellers returns empty, then one category fails | the page is rendered at 360 | the distance between the end of the section above and the next `h2` is the standard rhythm (30 px, ±2) with no doubled gap where a section is absent; the failing section keeps its `h2` and shows the message and the link in at most 200 px height |
| UX-009 | the FAQ at 360 and 1280 | question 1 then question 2 are activated by click, and by Space on question 3 | each row is at least 44 px high at 360; answers 1, 2 and 3 are visible together; the mark changes from plus to minus; the question keeps focus; the page scroll position changes by 0 px |
| UX-010 | hero, tiles and banner at 360 and 1280, keyboard only | Tab passes each card | one Tab stop per card; the accessible name of hero and tile links starts with ช้อปเลย and holds the label once; the ring is 2 px, outside the card, navy against the page background at least 3:1 |
| UX-011 | `/` at 360 | each text element is compared with its effective background | every ratio is at least 4.5:1 (3:1 from 24 px); no text element's box lies over an `img` unless it is inside the white pill |
| UX-012 | the why-us block at 360 and 1280 | computed styles of its three items are read | background transparent, no border except a 1 px `border-border` rule, border radius 0, no box-shadow; stacked at 360, one row of 3 at 1280 |
| UX-013 | `/` with `prefers-reduced-motion: reduce` | a carousel arrow is activated | the slides change position within one frame (transition time 0) and the skeleton does not animate |
| UX-014 | the three font requests blocked, `/` at 320 | the page loads | `scrollWidth` at most 320; no heading, pill label, FAQ question or card title is clipped (ALD UX-009 rule, 2 px allowance for Thai glyphs) |

## 9. Traceability and conflicts
| UX ID / pattern | screen | component or file (design s4) |
|---|---|---|
| UX-001, UX-006 | S-01 | `src/app/page.tsx`, `HeroCards`, `ProductCarousel`, `ProductCard.tsx` |
| UX-002, UX-003, UX-004, UX-005, UX-013, Carousel | S-01 | `src/components/home/ProductCarousel.tsx`, `BannerCarousel.tsx` |
| UX-007, UX-008, Section error | S-01 | `SectionSkeleton`, `SectionError`, `page.tsx` Suspense |
| UX-009, FAQ | S-01 | `src/components/home/Faq.tsx` |
| UX-010, Whole-card link | S-01 | `HeroCards`, `CategoryTiles`, `BannerCarousel` |
| UX-011, UX-012, UX-014 | S-01 | `globals.css`, `layout.tsx`, `WhyUs` |

New shared patterns: carousel (controls row), whole-card link, FAQ, section error.

**Conflicts with 02-design.md:** none that the ownership rule cannot settle. Points where 02b-ux.md decides what is shown: carousel controls sit in a row under the slides (design lists only the buttons); "ดูทั้งหมด" sits in that row; why-us is a ruled list, not cards.

**Conflicts with DESIGN.md (to report, not edit):** (1) hero and tile images use `rounded-media` 5 px because DESIGN s2.4 allows no other radius; the live hero cards are visibly rounder. (2) DESIGN s9 rejects "three equal feature cards" while requirements ask for three equal hero cards and three tiles: kept, because these are the live photo cards; why-us is the block that follows s9. (3) DESIGN s3 buttons are navy / sky; the white hero pill is a new variant using only `white` and `navy` tokens.

**Observations:** AC-022's skeleton count is read as cards per view, rest clipped. A keyboard user passes about 31 card links (all stay Tab stops); no skip mechanism is in scope. Banners show 1 per view at every width so AC-011 stays testable; two per view would need AC-011 rewritten.
