# Tasks: landing page (home at `/`)

Conventions for every task: Vitest runs with `pnpm test` (`pnpm vitest run <path>` for one file); Playwright with `pnpm exec playwright test <spec>`; checkpoint `pnpm typecheck && pnpm build`. Tokens only, no `!`, no shadows or letter-spacing (`src/app/style-rules.test.ts`). Element-level CSS would go in `@layer base`, but no task needs a `globals.css` edit. The only h1 on `/` is `sr-only`, so after `goto("/")` wait for the first hero link (`getByRole("link", { name: /^ช้อปเลย/ }).first()`) to be visible before measuring. Scope every locator to `main` or a section (`getByRole("region", { name })`): the footer already has a heading "ช่องทางการติดต่อ" (`strings.footerContactHeading`) and the same links as the contact block. Stop any server you start by its `next-server` PID.

## Order
(T-001 ‖ T-002 ‖ T-003) → T-004 → (T-005 ‖ T-006 ‖ T-008) → (T-007 ‖ T-009 ‖ T-010) → (T-015 ‖ T-016) → T-011 → T-012 → T-013 → T-014

- T-015 and T-016 are the amendment A-01 fix for the T-007 gap (banner box size); they touch disjoint files; T-011 now waits for both.
- T-001, T-002, T-003 touch disjoint files; T-004 needs the manifest of T-003.
- T-007 needs `CarouselControls` from T-006; T-009 needs the icons from T-005; T-010 needs T-001, T-002, T-005, T-006.
- Full e2e suite (`pnpm exec playwright test`): T-011, T-014. T-012 and T-013 add new spec files only (they run their own spec plus the full suite is covered by T-014).

## Coverage
| design element | where defined | created / edited by |
|---|---|---|
| `listBestSellers(limit)` in `WooClient`, mock impl, `BEST_SELLER_IDS` | design 2, 3 | T-001 (new method; `BEST_SELLER_IDS` new in fixtures — Grep: not found) |
| `loadSection<T>` | design 3 | T-002 (new: `src/lib/loadSection.ts`) |
| Vitest able to run `src/**/*.test.tsx` and the `@/` alias | design 6 "Tests to add" (`renderToStaticMarkup`) — `vitest.config.ts` includes only `src/**/*.test.ts`, no alias | T-002 (edit `vitest.config.ts`) |
| `scripts/fetch-home-images.mjs`, `home-images.json`, `public/home/*`, 300 KB cap | design 1, 2; AC-030 | T-003 (new) |
| manifest <-> files test (AC-030) | design 6 | T-003 (`src/config/home-images.test.ts`; design names it `home.test.ts`, split so T-003 and T-004 do not share a file) |
| `src/config/home.ts` (types, hero, banners, tiles, sections, FAQ, USP, counts) | design 2 | T-004 (new) |
| new strings (`homeTitle`, `homeH1`, `heroShop`, `viewAll`, `bestSellers`, `shopByCategory`, `faqHeading`, `whyHeading`, `contactHeading`, `homeSectionError`, `carouselPrevious`, `carouselNext`, `viewAllProducts`) plus the helpers `carouselPreviousLabel(title)`, `carouselNextLabel(title)`, `carouselCounter(n, total)` and `sectionLoading` | design 4; ux 5, 8 | T-004 (edit `src/config/strings.ts`) |
| `home.test.ts` (config shape) | design 6 | T-004 |
| plus / minus / alert icons | ux 4 FAQ, section error | T-005 (edit `src/components/icons.tsx`) |
| `SectionError` | design 4, ux 5 | T-005 (new) |
| carousel controls row (`CarouselControls`), `carouselLayout.ts` | ux 4, 5 "Carousel" | T-006 (new) |
| `ProductCarousel` | design 4, ux 4-5 | T-006 (new) |
| `SectionSkeleton` | design 4, ux 4 states | T-006 (new; owned together with the carousel it mirrors) |
| `BannerCarousel` | design 4, ux 4-5 | T-007 (new, committed to the old spec); **A-01: T-016 rewrites it** to the patched contract (1 / 2 / 3 per view, `slidesPerGroup` 1, `aspect-square` + `object-contain`, end-state disabling, focus reveal) |
| banner-2 (2560x850) removed from `src/config/home.ts`, `home-images.json`, `public/home/`; "4-6 banners" expectations in `home.test.ts` and `home-images.test.ts` -> exactly 4 banners | design 4 BannerCarousel contract, design 9; AC-010, AC-011 | A-01: T-015 (Grepped: `banner-2.webp` is still in all three places and both tests still allow 4-6) |
| banner browser checks AC-010, AC-011, AC-012, AC-031, AC-032 | req US-03; design 4 | T-013 (edited in place, not yet built) |
| `HeroCards`, `CategoryTiles`, shared whole-card link `ShopCard` | design 4, ux 5 | T-008 (new) |
| `Faq`, `WhyUs`, `ContactSection` | design 4, ux 4-5 | T-009 (new) |
| `BestSellersSection`, `CategorySection` (async) | design 4 | T-010 (new; the config type is named `CategorySectionConfig` in T-004 to avoid the name clash) |
| `src/app/page.tsx` + metadata, Suspense wiring, section order | design 1, 4 | T-011 (new) |
| `next.config.ts` redirect removal | design 6 | T-011 (edit) |
| `e2e/redirect.spec.ts` replacement | design 6 | T-011 (delete; replaced by new `e2e/home.spec.ts`) |
| `tests/qa.spec.ts` line 33 | design 6 | T-011 (edit) |
| `e2e/network.spec.ts` add `/` | design 6 | T-012 (edit) |
| `NavLink` current cue for `/`, menu "หน้าแรก" -> `/` | design 4 "no change" | Grepped: `src/config/menu.ts` has `{ label: "หน้าแรก", href: "/" }`, `NavLink.tsx` sets `aria-current` — no task edits them; asserted in T-011 |
| `ProductCard`, `PriceView` "reuse" | design 4 | Grepped: exist in `src/components/catalogue/` — reused as is |
| `ProductGallery` pattern, `IconButton`, `AnnouncementBar` "reuse" | ux 5 | Grepped: exist; patterns copied, files not edited |
| `ProductGridSkeleton` look "reused" | design 4, ux 5 | Grepped: exists; **not edited**, its look copied into `SectionSkeleton` (T-006) |
| `company`, `socialLinks` from `src/config/footer.ts` | design 4 | Grepped: exist — read by T-009 |
| `container-page`, tokens (`bg-border`, `rounded-media`, `rounded-pill`, `text-title`, `text-navy`, `text-sale`) | ux 4 | Grepped in `src/app/globals.css`: exist |
| UX-007 / UX-008 loading and empty/failing states in a browser | ux 8 | **Gap**: `/` cannot reach `mock-slow` / `mock-error` / empty (design 3 "Mock failure triggers"). Covered by unit tests in T-005, T-006, T-010 only; see report |
| AC-029 layout-shift sweep ("existing sweep in `design-quality.spec.ts`") | req 5 | T-014 adds an equivalent check for `/` in a new spec; `design-quality.spec.ts` is not edited (its `shiftPages` hold only `/mock/` photos) |

## Details

### T-001 — Add listBestSellers to the Woo client seam and mock
- **complexity**: low
- **ACs covered**: AC-013
  - AC-013: the mock catalogue is loaded; the shopper looks at สินค้าขายดี; then 10 product cards in the order the data source ranks them; each card is the existing product card (image, name, price) linking to `/product/<slug>/`.
- **design refs**: section 2 (`WooClient` gains `listBestSellers`), section 3
- **files touched**:
  - `src/lib/woocommerce/client.ts` (edit: add `listBestSellers(limit: number): Promise<Product[]>` to `WooClient`)
  - `src/lib/woocommerce/mock/fixtures.ts` (edit: export `BEST_SELLER_IDS`, 10 ids of existing products `100 + position`, a fixed order that is **not** ascending, e.g. positions 7, 2, 12, 1, 20, 5, 16, 9, 25, 3)
  - `src/lib/woocommerce/mock/client.ts` (edit: `listBestSellers` maps `BEST_SELLER_IDS` through the already-mapped `products`, returns the first `limit`)
  - `src/lib/woocommerce/mock/client.test.ts` (edit: new cases)
- **depends on**: —
- **Definition of Done**:
  - [ ] `pnpm typecheck && pnpm build`
  - [ ] `pnpm vitest run src/lib/woocommerce/mock/client.test.ts` — cases: `listBestSellers(10)` returns 10 products in exactly the `BEST_SELLER_IDS` order, slugs hard-coded in the test; `listBestSellers(3)` returns the first 3; ids are unique and all exist in the catalogue
  - [ ] the mock never throws for `listBestSellers`
- **do not touch**: any other method of the mock client, `index.ts`, `mappers.ts`

### T-002 — Add loadSection and let Vitest run component tests
- **complexity**: low
- **ACs covered**: AC-023, AC-024, AC-025, AC-026
  - AC-023: error (US-04): the data source fails for one product section; that section shows the message "โหลดสินค้าส่วนนี้ไม่สำเร็จ" and a link "ดูสินค้าทั้งหมด" to `/products/`; every other section renders normally; the text shows no error name, stack or payload (HTTP 200).
  - AC-024: error: one product record is malformed (a required field missing); same as AC-023 for the section holding it; other sections unaffected.
  - AC-025: empty / no match: a product section's data source returns zero products; that section is not rendered (no heading, no empty carousel); the rest of the page is unchanged.
  - AC-026: the data source fails for best sellers while categories work (or the reverse); only the failing section shows AC-023; the page is never replaced by the global error page for a data failure.
- **design refs**: section 3 (`loadSection`), section 6 "Tests to add"
- **files touched**:
  - `src/lib/loadSection.ts` (new): `export async function loadSection<T>(load: () => Promise<T[]>): Promise<{status:"ok"; items: T[]} | {status:"empty"} | {status:"error"}>`; catches only `WooError` and `MappingError` (from `./woocommerce/types`, relative import) -> `{status:"error"}`; zero items -> `{status:"empty"}`; any other error is rethrown
  - `src/lib/loadSection.test.ts` (new)
  - `vitest.config.ts` (edit): `include: ["src/**/*.test.ts", "src/**/*.test.tsx"]` and `resolve.alias { "@": <repo>/src }` (copy the alias line of `tests/vitest.qa.config.ts`)
- **depends on**: —
- **Definition of Done**:
  - [ ] `pnpm vitest run src/lib/loadSection.test.ts` — cases: ok with items; empty array -> empty; `WooError` -> error; `MappingError` -> error; `TypeError` is rethrown (`rejects.toThrow`)
  - [ ] `pnpm test` (the whole existing suite still passes with the new include and alias)
  - [ ] `pnpm typecheck && pnpm build`
- **do not touch**: `tests/vitest.qa.config.ts`, `src/lib/woocommerce/*`

### T-003 — Download the home images once and guard them with a manifest test
- **complexity**: low
- **ACs covered**: AC-027, AC-030
  - AC-027: security / privacy: every resource on `/` is requested from the app's own host; no request to `1577shop.co.th` or any other host at dev, build or test time (the image download script is the only exception and never runs in build or test).
  - AC-030: asset weight: every banner, hero and tile image stored in the repo is at most 300 KB; the image manifest and the files in `public/home/` match one to one.
- **design refs**: section 1 (image acquisition), section 2 (`home-images.json`), section 8 (download script)
- **files touched**:
  - `scripts/fetch-home-images.mjs` (new): copy the shape of `scripts/fetch-mock-photos.mjs` — host allow-list `1577shop.co.th` / `cdn.1577shop.co.th`, path `/wp-content/uploads/`, https only, `redirect: "error"`, `AbortSignal.timeout(15000)`, status 200 and `image/*` content type checked; cap `300 * 1024`; reads `src/config/home-images.json`, writes `public/home/`; never imported by build or tests
  - `src/config/home-images.json` (new): `[{ "file": "...", "source": "https://cdn.1577shop.co.th/wp-content/uploads/..." }]` for 3 hero cards, 4-6 banners, 3 tiles (candidate names in design section 2; confirm each URL by reading the live **public HTML only**, never `/wp-json`; prefer the 1024 px variant when the original is over 300 KB; `file` names are lowercase kebab-case, e.g. `hero-1.webp`, `banner-1.webp`, `tile-skincare.webp`)
  - `public/home/*` (new binaries): run `node scripts/fetch-home-images.mjs` **by hand, once**, and commit the files; dev, build and tests never fetch
  - `src/config/home-images.test.ts` (new): mirror `src/lib/woocommerce/mock/photos.test.ts` — every entry has an existing file, an https allow-listed host, a `/wp-content/uploads/` path, no `/wp-json/`; no raster file in `public/home/` outside the manifest; every file at most 300 KB
- **depends on**: —
- **Definition of Done**:
  - [ ] `pnpm vitest run src/config/home-images.test.ts`
  - [ ] `node scripts/fetch-home-images.mjs` prints only `skip` lines on a second run (idempotent) — run once by hand, not part of CI
  - [ ] `ls -l public/home` shows no file above 307200 bytes
  - [ ] `pnpm typecheck && pnpm build`
  - [ ] no new dependency (the script uses Node built-ins only)
- **do not touch**: `scripts/fetch-mock-photos.mjs`, `public/mock/*`, `src/lib/woocommerce/mock/photos.json`

### T-004 — Write the home config and the new strings
- **complexity**: low
- **ACs covered**: AC-003, AC-007, AC-009, AC-010, AC-018, AC-020, AC-021
  - AC-003: the order of section headings is: hero cards, banner carousel, สินค้าขายดี, เลือกช้อปผ่านหมวดหมู่, สินค้าบำรุงผิว, สินค้าเพื่อสุขภาพ, สินค้าอาหารเสริม, คำถามที่พบบ่อย, ทำไมต้องซื้อกับเรา ?, ช่องทางการติดต่อ.
  - AC-007: activating the "ช้อปเลย" link of a hero card goes to the `href` that card has in the home config (default `/products/`).
  - AC-009: a category tile's link goes to `/product-category/skincare/`, `/product-category/product-health/` or `/product-category/healthy/` respectively.
  - AC-010: no autoplay; every banner slide image has a non-empty `alt`.
  - AC-018: four questions are shown and all four answers are hidden.
  - AC-020: ทำไมต้องซื้อกับเรา ? has three items, each with a title and a one-line description.
  - AC-021: ช่องทางการติดต่อ shows company name, address, phone as a `tel:` link, email as a `mailto:` link and each social link, equal to the values in the footer data.
- **design refs**: section 2 (`home.ts` types), section 4 (new strings list); requirements section 6 Q2, Q3, Q4
- **files touched**:
  - `src/config/home.ts` (new): types `HomeImage`, `HeroCard`, `Banner`, `CategoryTile`, `CategorySectionConfig` (design calls it `CategorySection`; renamed so T-010's component can use that name), `Faq`, `Usp`; exports `heroCards` (3, label + image + href `/products/`), `banners` (4-6, href `/products/`, non-empty Thai `alt`), `categoryTiles` (3: labels ผลิตภัณฑ์บำรุงผิว / ผลิตภัณฑ์เพื่อสุขภาพ / ผลิตภัณฑ์อาหารเสริม, hrefs `/product-category/skincare/`, `/product-category/product-health/`, `/product-category/healthy/`), `categorySections` (3: titles สินค้าบำรุงผิว / สินค้าเพื่อสุขภาพ / สินค้าอาหารเสริม, slugs `skincare` / `product-health` / `healthy`, href = the category path), `faqs` (4), `usps` (3), `BEST_SELLER_COUNT = 10`, `CATEGORY_SECTION_COUNT = 8`. Every `image.file` is a `file` of `home-images.json`; `width` / `height` are the real pixel sizes of the stored file (read with `sips -g pixelWidth -g pixelHeight public/home/<file>`). FAQ, USP and banner alt copy: read the live public home page HTML once (read-only, no `/wp-json`), plain text only, "click here" links dropped; if the live copy cannot be read, return BLOCKED rather than inventing claims
  - `src/config/strings.ts` (edit): add the thirteen strings of design section 4 with the values given there (`homeTitle` = `1577shop | ผลิตภัณฑ์เพื่อสุขภาพและความงาม`, `homeH1` = `1577shop`, `heroShop` = `ช้อปเลย`, `viewAll` = `ดูทั้งหมด`, `viewAllProducts` = `ดูสินค้าทั้งหมด`, `carouselPrevious` = `ก่อนหน้า`, `carouselNext` = `ถัดไป`, `homeSectionError` = `โหลดสินค้าส่วนนี้ไม่สำเร็จ`, headings from AC-003: `bestSellers` = สินค้าขายดี, `shopByCategory` = เลือกช้อปผ่านหมวดหมู่, `faqHeading` = คำถามที่พบบ่อย, `whyHeading` = `ทำไมต้องซื้อกับเรา ?`, `contactHeading` = ช่องทางการติดต่อ) plus `sectionLoading` = `กำลังโหลด` and exported helpers `carouselPreviousLabel(title)` -> `ก่อนหน้า ${title}`, `carouselNextLabel(title)` -> `ถัดไป ${title}`, `carouselCounter(n, total)` -> `${n} จาก ${total}`
  - `src/config/home.test.ts` (new): counts (3 hero, 4-6 banners, 3 tiles, 3 sections, 4 FAQ, 3 USP), non-empty `alt` on banners, every `image.file` exists in `home-images.json`, tile and section hrefs equal the AC-009 paths (hard-coded), section titles equal the AC-003 strings in order, hero and banner hrefs start with `/`, width and height positive integers
- **depends on**: T-003
- **Definition of Done**:
  - [ ] `pnpm vitest run src/config/home.test.ts`
  - [ ] `pnpm test` (style-rules and menu tests still pass)
  - [ ] `pnpm typecheck && pnpm build`
- **do not touch**: `src/config/footer.ts`, `src/config/menu.ts`, `src/config/home-images.json`

### T-005 — Add FAQ and alert icons and the SectionError component
- **complexity**: low
- **ACs covered**: AC-023, AC-024, AC-026, UX-008 (message and link size)
  - AC-023: the failing product section shows the message "โหลดสินค้าส่วนนี้ไม่สำเร็จ" and a link "ดูสินค้าทั้งหมด" to `/products/`; every other section renders normally; the text shows no error name, stack or payload (HTTP 200).
  - AC-024: one malformed product record gives the same result for the section holding it; other sections unaffected.
  - AC-026: only the failing section shows AC-023; the page is never replaced by the global error page for a data failure.
  - UX-008 (part): the failing section keeps its `h2` and shows the message and the link in at most 200 px height; the error is inline with no `role="alert"`, icon plus text, never colour alone.
- **design refs**: section 4 (`SectionError`); ux section 4 states "error", section 5 "Section error"
- **ux refs**: S-01 states, section 5
- **files touched**:
  - `src/components/icons.tsx` (edit: add `PlusIcon`, `MinusIcon`, `AlertIcon` in the same style as `PrevIcon`; names used by T-009 and this task)
  - `src/components/home/SectionError.tsx` (new, server): props `{ title: string; headingId?: string }`; a `section` with `aria-labelledby` its `h2` (`title-26/600 head`, centred, `text-navy`), an `AlertIcon` plus `strings.homeSectionError` in `text-sale`, and a 50 px outline pill `Link` to `/products/` with `strings.viewAllProducts` (1 px `border-border`, navy text, `rounded-pill`, at least 44 px high below `lg`); no `role="alert"`
  - `src/components/home/SectionError.test.tsx` (new)
- **depends on**: T-002, T-004
- **Definition of Done**:
  - [ ] `pnpm vitest run src/components/home/SectionError.test.tsx` — `renderToStaticMarkup` contains the title, the message, a link `href="/products/"` with the text ดูสินค้าทั้งหมด; markup has no `role="alert"`, and does not contain `Error`, `stack` or `WooError`
  - [ ] `pnpm test` (includes `style-rules.test.ts`)
  - [ ] `pnpm typecheck && pnpm build`
- **do not touch**: `src/components/shell/*`, existing icons

### T-006 — Build the product carousel, its controls row and the matching skeleton
- **complexity**: high
- **ACs covered**: AC-013, AC-014, AC-015, AC-016, AC-022, UX-002, UX-003, UX-004, UX-005, UX-006, UX-007, UX-013
  - AC-013: 10 product cards in the order the data source ranks them; each card is the existing product card linking to `/product/<slug>/`.
  - AC-014: the catalogue has 15 skincare products; the first 8 products of the skincare category in catalogue order, and a link "ดูทั้งหมด" to `/product-category/skincare/`.
  - AC-015: a category has 5 products (เพื่อสุขภาพ): exactly 5 cards, no empty placeholder slides, and its "ดูทั้งหมด" link to `/product-category/product-health/`.
  - AC-016: a carousel has more cards than fit the width; the shopper activates its "ถัดไป" button; the carousel moves so a card that was off-screen on the right becomes visible.
  - AC-022: loading: a product section's data is still pending; that section shows a skeleton with as many placeholder cards as the section will show, under its heading; hero, banners and static blocks are already visible.
  - UX-002: at 360 and 1280 with all sections loaded, no two interactive targets' boxes overlap; the carousel arrows and the ดูทั้งหมด pill of one controls row are 10 px apart or more.
  - UX-003: best sellers (10 cards): ถัดไป activated until disabled takes at most 4 activations at 360 and at most 2 at 1280, the 10th card then fully visible; ก่อนหน้า is disabled on the first view and enabled after the first activation; when the press disables ถัดไป, focus is on ก่อนหน้า, never on `body`.
  - UX-004: keyboard only, Tab reaches card 3 at 360 (off-screen at load), then card 10: each focused card is fully inside the carousel box, its ring at least 2 px and not clipped, `scrollingElement.scrollWidth` stays at most the viewport width.
  - UX-005: at 360 with touch emulation, a horizontal swipe of 150 px on a product carousel moves the slides by at least one card; a vertical swipe of 150 px scrolls the page by at least 100 px and leaves the slides where they were.
  - UX-006: at 360, 768, 1024 and 1280 the fully visible cards are 2, 3, 4 and 4; a card's width equals a card's width on `/products/` at the same viewport within 2 px.
  - UX-007: loading then loaded at 360 and 1280: section height differs by at most 8 px and the next `h2` moves at most 2 px (the skeleton includes the controls row space).
  - UX-013: with `prefers-reduced-motion: reduce` an arrow press changes the slides within one frame (transition time 0) and the skeleton does not animate.
- **design refs**: section 1 (carousels), section 4 (`ProductCarousel`, `SectionSkeleton`)
- **ux refs**: S-01 section table "Product carousels", "Controls row", section 5 "Carousel", "Reused by name" (gallery arrows pattern, inset card ring)
- **files touched**:
  - `src/components/home/carouselLayout.ts` (new, plain module, no "use client"): `slidesPerView` constants 2 / 3 / 4 at 0 / 768 / 1024 px and the controls-row height, imported by both the carousel (client) and the skeleton (server)
  - `src/components/home/CarouselControls.tsx` (new, client): the controls row shared with T-007 — props `{ title: string; canPrevious: boolean; canNext: boolean; onPrevious(): void; onNext(): void; children?: ReactNode }` (children = the middle "ดูทั้งหมด" pill or counter); arrows 44 x 44 below `lg`, 40 x 40 from `lg`, 20 px icons from `PrevIcon` / `NextIcon`, `aria-label` = `carouselPreviousLabel(title)` / `carouselNextLabel(title)`, `disabled` plus opacity 0.5 at the ends, 10 px gap; focus moves to the other arrow before the pressed one disables (copy the logic of `ProductGallery.tsx`); hidden `role="status"` announcement
  - `src/components/home/ProductCarousel.tsx` (new, client, Swiper like `ProductGallery`): props `{ title; products: Product[]; viewAllHref?; headingId? }`; a `section` with `aria-labelledby` an `h2`; renders `ProductCard` in each slide with the listing's column padding; `slidesPerView` 2 / 3 / 4 via breakpoints, `slidesPerGroup` = slides per view, no autoplay / loop / dots, `touch-action: pan-y` (Tailwind `touch-pan-y`), `speed` 0 under `prefers-reduced-motion`, otherwise at most 200 ms; a slide that gains Tab focus is brought fully into view (Swiper `a11y` off; use an `onFocus` handler that calls `slideTo` with the index of the slide holding the focused element, and ensure `scrollWidth` does not grow); controls row below the slides; "ดูทั้งหมด" (`strings.viewAll`) is a 50 px outline pill `Link` between the arrows when `viewAllHref` is given; no empty slides when fewer cards than a screenful
  - `src/components/home/SectionSkeleton.tsx` (new, server): props `{ title: string; count: number }`; same `section` / `h2` / spacing as the loaded section, a one-row strip of `count` square grey placeholder cards (`bg-border`, `animate-pulse` with `motion-reduce:animate-none`), each sized by the same `slidesPerView` breakpoints and padding as a carousel slide, the strip clipped (`overflow-hidden`), a reserved block of the controls row height, `role="status"` text `strings.sectionLoading`
  - `src/components/home/SectionSkeleton.test.tsx` (new)
- **depends on**: T-004
- **Definition of Done**:
  - [ ] `pnpm vitest run src/components/home/SectionSkeleton.test.tsx` — markup holds exactly `count` placeholder cards, the title as `h2`, one `role="status"` with กำลังโหลด, and `motion-reduce` handling; plus a `renderToStaticMarkup` test of `ProductCarousel` with 5 products: 5 slides, 5 links to `/product/<slug>/`, a `href="/product-category/product-health/"` link named ดูทั้งหมด, arrow labels `ก่อนหน้า <title>` and `ถัดไป <title>` (add this case in a second test file `src/components/home/ProductCarousel.test.tsx` — within the 5-file budget, count it as part of this task)
  - [ ] `pnpm test` (includes `style-rules.test.ts`)
  - [ ] `pnpm typecheck && pnpm build`
  - [ ] the browser checks UX-002..007 and UX-013 are shipped by T-013 (they need the page of T-011)
- **do not touch**: `src/components/catalogue/*` (including `ProductGridSkeleton.tsx`), `ProductGallery.tsx`

### T-007 — Build the banner carousel
- **complexity**: low
- **ACs covered**: AC-010, AC-011, AC-012, UX-010 (banner link)
  - AC-010: the page is open; the shopper waits 6 seconds without touching anything; the visible slide has not changed (no autoplay) and every slide image has a non-empty `alt`.
  - AC-011: the banner carousel shows its first slide; the shopper activates "ถัดไป" (next); the second slide becomes the visible one; activating "ก่อนหน้า" (previous) shows the first again; both buttons work with Enter and Space.
  - AC-012: a banner slide is visible; the shopper activates the slide; the browser goes to that banner's configured `href` (default `/products/`).
  - UX-010 (banner part): one Tab stop per slide link; the ring is 2 px, outside the card, navy against the page background at least 3:1.
- **design refs**: section 4 (`BannerCarousel`)
- **ux refs**: S-01 "Banner carousel", section 5 "Carousel", "Whole-card link"
- **files touched**:
  - `src/components/home/BannerCarousel.tsx` (new, client): props `{ banners: Banner[] }` (type from `src/config/home.ts`); Swiper, 1 slide per view at every width, no autoplay / loop / dots, `speed` 0 under reduced motion; each slide is one `next/link` whose accessible name is the image `alt`, `<img>` with `width` / `height` from config, `rounded-media`, first slide `loading="eager"` the rest lazy; reuses `CarouselControls` (T-006) under the slides with the middle child `carouselCounter(n, total)`; button labels come from `carouselPreviousLabel` / `carouselNextLabel` with the region name `"แบนเนอร์โปรโมชั่น"` (a constant local to this file); focus ring outside the card (default global ring, no inset)
  - `src/components/home/BannerCarousel.test.tsx` (new)
- **depends on**: T-004, T-006
- **Definition of Done**:
  - [ ] `pnpm vitest run src/components/home/BannerCarousel.test.tsx` — with two banners from a local fixture: 2 slide links with the configured `href`s, each `img` has a non-empty `alt` and `width` / `height`, counter text `1 จาก 2`, previous button `disabled`
  - [ ] `pnpm test`
  - [ ] `pnpm typecheck && pnpm build`
  - [ ] the browser checks AC-010..012 are shipped by T-013
- **do not touch**: `CarouselControls.tsx`, `ProductCarousel.tsx`

### T-008 — Build the hero cards and category tiles with one whole-card link
- **complexity**: low
- **ACs covered**: AC-006, AC-007, AC-008, AC-009, AC-029 (hero image), UX-010, UX-011
  - AC-006: at 1280 px wide, three cards of equal width sit on one row (equal tops, widths within 1 px), each with an image and a pill link "ช้อปเลย".
  - AC-007: activating the "ช้อปเลย" link of a hero card goes to the `href` that card has in the home config (default `/products/`).
  - AC-008: "เลือกช้อปผ่านหมวดหมู่" has three tiles named ผลิตภัณฑ์บำรุงผิว, ผลิตภัณฑ์เพื่อสุขภาพ, ผลิตภัณฑ์อาหารเสริม, each with an image and a "ช้อปเลย" link.
  - AC-009: a category tile's link goes to `/product-category/skincare/`, `/product-category/product-health/` or `/product-category/healthy/` respectively.
  - AC-029 (part): every image has width and height; the first hero image loads eagerly.
  - UX-010: one Tab stop per card; the accessible name of hero and tile links starts with ช้อปเลย and holds the label once; the ring is 2 px, outside the card, navy against the page background at least 3:1.
  - UX-011: every text ratio at least 4.5:1 (3:1 from 24 px); no text element's box lies over an `img` unless it is inside the white pill.
- **design refs**: section 4 (`HeroCards`, `CategoryTiles`), "Hero, tile and banner links"
- **ux refs**: S-01 "Hero cards", "Category tiles"; section 5 "Whole-card link"
- **files touched**:
  - `src/components/home/ShopCard.tsx` (new, server): the shared whole-card link — props `{ label: string; image: HomeImage; href: string; priority?: boolean; aspect: ...; labelBelow?: boolean }`; one `next/link` holding the image (`alt=""`, `width` / `height` from config, `rounded-media`, `object-cover`, aspect 4:3 below `md`, 1:1 from `md`) and the white pill (white fill, navy text, 50 px high, `rounded-pill`, bottom-left 15 px inset, label `strings.heroShop`); `aria-label` = `` `${strings.heroShop} ${label}` ``; `priority` -> `loading="eager"` + `fetchPriority="high"`, else lazy; when `labelBelow`, the label is shown under the image, centred, 16 px card-title style (inside the same link)
  - `src/components/home/HeroCards.tsx` (new, server): `cards: HeroCard[]`; 1 column below `md` with 15 px gap, 3 equal columns from `md` (gap 15, 30 from `lg`); first card `priority`
  - `src/components/home/CategoryTiles.tsx` (new, server): `tiles: CategoryTile[]`; a `section` with `aria-labelledby` an `h2` `strings.shopByCategory`; same grid as hero; tiles use `labelBelow`
  - `src/components/home/HeroCategory.test.tsx` (new)
- **depends on**: T-004
- **Definition of Done**:
  - [ ] `pnpm vitest run src/components/home/HeroCategory.test.tsx` — hero: 3 links named `ช้อปเลย <label>` with the config `href`s, exactly one `<img` has `loading="eager"` and `fetchpriority="high"`, all images have `width` and `height`, `alt=""`; tiles: 3 links with the three AC-009 hrefs (hard-coded), `h2` เลือกช้อปผ่านหมวดหมู่, each name starts with ช้อปเลย and contains its label once
  - [ ] `pnpm test`
  - [ ] `pnpm typecheck && pnpm build`
- **do not touch**: `src/config/home.ts`, `BannerCarousel.tsx`

### T-009 — Build the FAQ, why-us and contact blocks
- **complexity**: low
- **ACs covered**: AC-018, AC-019, AC-020, AC-021, UX-009, UX-012
  - AC-018: four questions are shown and all four answers are hidden.
  - AC-019: all answers hidden; the shopper activates the first question (click, or Enter / Space on focus); its answer becomes visible; activating a second question then shows its answer too while the first stays open.
  - AC-020: ทำไมต้องซื้อกับเรา ? shows three items, each with a title and a one-line description.
  - AC-021: ช่องทางการติดต่อ shows company name, address, phone as a `tel:` link, email as a `mailto:` link and each social link, equal to the values in the footer data.
  - UX-009: FAQ at 360 and 1280: each row is at least 44 px high at 360; answers 1, 2 and 3 are visible together; the mark changes from plus to minus; the question keeps focus; the page scroll position changes by 0 px.
  - UX-012: why-us items: background transparent, no border except a 1 px `border-border` rule, border radius 0, no box-shadow; stacked at 360, one row of 3 at 1280.
- **design refs**: section 4 (`Faq`, `WhyUs`, `ContactSection`)
- **ux refs**: S-01 "FAQ", "Why us", "Contact"; section 5 "FAQ"
- **files touched**:
  - `src/components/home/Faq.tsx` (new, server): `faqs: Faq[]`; `section` with `aria-labelledby` `h2` `strings.faqHeading`; each item a native `<details>` / `<summary>` (independent, no `name` attribute), summary at least 44 px high, Prompt 600 16 px question, `border-border` rules, `PlusIcon` / `MinusIcon` swapped by CSS (`group-open:` variants, both icons in the DOM, `aria-hidden`), answer plain text in `text-base` with line-height at least 1.5; max width 800 px centred from `md`
  - `src/components/home/WhyUs.tsx` (new, server): `usps: Usp[]`; `h2` `strings.whyHeading`; 3 rows stacked, 3 columns from `lg` separated by 1 px `border-border` rules; no fill, border box, radius or icon tile; title 600 head 16, description 15 body
  - `src/components/home/ContactSection.tsx` (new, server): `h2` `strings.contactHeading`; reads `company` and `socialLinks` from `src/config/footer.ts`; company name, address, `tel:` link (`company.phone`), `mailto:` link (`company.email`), social links as text links with names (`label`, `href`); one column, two columns from `md`
  - `src/components/home/InfoBlocks.test.tsx` (new)
- **depends on**: T-004, T-005
- **Definition of Done**:
  - [ ] `pnpm vitest run src/components/home/InfoBlocks.test.tsx` — FAQ: 4 `<details>` and none with the `open` attribute, each `summary` text equals its question; why-us: 3 items; contact: `href="tel:02-000-0000"`-style link built from the footer data (assert against the literal placeholder values), a `mailto:` link, one link per `socialLinks` entry with the footer `href`
  - [ ] `pnpm test`
  - [ ] `pnpm typecheck && pnpm build`
  - [ ] the browser checks AC-019 and UX-009 are shipped by T-014
- **do not touch**: `src/config/footer.ts`, `src/components/shell/Footer.tsx`

### T-010 — Build the best-sellers and category product sections
- **complexity**: low
- **ACs covered**: AC-013, AC-014, AC-015, AC-017, AC-023, AC-024, AC-025, AC-026
  - AC-013: 10 product cards in the order the data source ranks them, linking to `/product/<slug>/`.
  - AC-014: first 8 products of the skincare category in catalogue order and a link "ดูทั้งหมด" to `/product-category/skincare/`.
  - AC-015: a category with 5 products shows exactly 5 cards, no empty placeholder slides, and its "ดูทั้งหมด" link to `/product-category/product-health/`.
  - AC-017: a product on sale in a home carousel shows the sale price and the struck-through regular price equal to the ones the same product's card shows on `/products/`.
  - AC-023 / AC-024: a failing source or a malformed record shows the message "โหลดสินค้าส่วนนี้ไม่สำเร็จ" and a link "ดูสินค้าทั้งหมด" to `/products/` for that section only, no error name, stack or payload.
  - AC-025: a section whose data source returns zero products is not rendered (no heading, no empty carousel).
  - AC-026: only the failing section shows the error; the page is never replaced by the global error page for a data failure.
- **design refs**: section 3 (`loadSection`), section 4 (`BestSellersSection`, `CategorySection`), section 5
- **files touched**:
  - `src/components/home/BestSellersSection.tsx` (new, async server): `getWooClient().listBestSellers(BEST_SELLER_COUNT)` through `loadSection`; `ok` -> `ProductCarousel title={strings.bestSellers}` (no `viewAllHref`); `empty` -> `null`; `error` -> `SectionError title={strings.bestSellers}`
  - `src/components/home/CategorySection.tsx` (new, async server): props `{ config: CategorySectionConfig }`; `getWooClient().listProducts({ categorySlug: slug, page: 1, perPage: CATEGORY_SECTION_COUNT })` -> `.products` through `loadSection`; `ok` -> `ProductCarousel title viewAllHref={href}`; `empty` -> `null`; `error` -> `SectionError`
  - `src/components/home/ProductSections.test.tsx` (new): `vi.mock("@/lib/woocommerce", ...)` returning a stub client; `renderToStaticMarkup(await Section(props))`
- **depends on**: T-001, T-002, T-004, T-005, T-006
- **Definition of Done**:
  - [ ] `pnpm vitest run src/components/home/ProductSections.test.tsx` — cases: best sellers ok (10 links in stub order, no `ดูทั้งหมด`); category ok (8 links, `ดูทั้งหมด` href equals the config href); 5 products -> 5 links; empty -> output is the empty string; `WooError` and `MappingError` -> message and `href="/products/"`, no `WooError` / `MappingError` / `at ` in the text; a plain `Error` rejects (rethrown); a sale product shows the same `PriceView` markup as `renderToStaticMarkup(<PriceView/>)` of the same product (AC-017)
  - [ ] `pnpm test`
  - [ ] `pnpm typecheck && pnpm build`
- **do not touch**: `src/lib/loadSection.ts`, `ProductCarousel.tsx`, `SectionError.tsx`

### T-011 — Wire the home page, remove the redirect, replace the old redirect tests
- **complexity**: low
- **ACs covered**: AC-001, AC-002, AC-003, AC-004, AC-005, AC-022, AC-025, AC-026, UX-001 (order)
  - AC-001: `GET /` returns status 200 with no `Location` header; `<title>` is `1577shop | ผลิตภัณฑ์เพื่อสุขภาพและความงาม`; the page has exactly one `h1` and it is visually hidden with the text `1577shop`.
  - AC-002: the announcement bar, header and footer are present and the header link "หน้าแรก" has `aria-current="page"`.
  - AC-003: the section headings are, in order: hero cards, banner carousel, สินค้าขายดี, เลือกช้อปผ่านหมวดหมู่, สินค้าบำรุงผิว, สินค้าเพื่อสุขภาพ, สินค้าอาหารเสริม, คำถามที่พบบ่อย, ทำไมต้องซื้อกับเรา ?, ช่องทางการติดต่อ.
  - AC-004: a shopper with no cookies and no login gets the full page of AC-003 (no login wall, no permission message).
  - AC-005: `GET /?foo=bar` returns status 200 and the same page as `GET /`.
  - AC-022: a product section's data still pending shows a skeleton under its heading while hero, banners and static blocks are already visible (each product section sits in its own `Suspense`).
  - AC-025 / AC-026: an empty or failing section does not remove the others; no root `loading.tsx`.
  - UX-001: first screen — at 360 the first hero card's pill is fully visible and the three hero cards end at most 900 px from the page top; at 1280 the three hero cards are fully visible within 800 px and the banner's top edge shows; the best-sellers `h2` is at most 1600 px from the top at 360 and at 1280.
- **design refs**: section 1 (route), section 4 (`HomePage`, Suspense), section 6 (`next.config.ts`, tests)
- **ux refs**: S-01 layout pattern (rhythm 30 px at 360 / 40 px at 1280, heading to content 15 px)
- **files touched**:
  - `src/app/page.tsx` (new, server): `export const dynamic = "force-dynamic"`; `export const metadata = { title: strings.homeTitle }` (not `pageTitle`, which appends the suffix); no `searchParams` use; sr-only `h1` `strings.homeH1` first; then `HeroCards`, `BannerCarousel`, `<Suspense fallback={<SectionSkeleton title count/>}><BestSellersSection/></Suspense>`, `CategoryTiles`, one `Suspense` + `CategorySection` + `SectionSkeleton` per entry of `categorySections` (skeleton `count` = `CATEGORY_SECTION_COUNT`; best sellers `BEST_SELLER_COUNT`), `Faq`, `WhyUs`, `ContactSection`; section spacing 30 px (360) / 40 px (1280) from the layout `container-page`; nothing inserted between sections that would double the gap when a section returns `null`
  - `next.config.ts` (edit): delete `redirects()`; keep `trailingSlash` and `poweredByHeader`
  - `e2e/redirect.spec.ts` (delete)
  - `e2e/home.spec.ts` (new): replaces the deleted file — `request.get("/", { maxRedirects: 0 })` status 200 and no `location` header, twice (idempotent); same for `/?foo=bar` with identical body text of the `h2` list; title equals the AC-001 string; exactly one `h1` inside `main`, hidden visually (box at most 1 x 1 px or clipped) with text `1577shop`; header "หน้าแรก" link has `aria-current="page"`, banner and contentinfo present; the `h2` texts inside `main` in order equal the AC-003 list (the visible-hero cards have no `h2`); a context with no cookies sees the whole page; UX-001 measurements at 360 and 1280 (wait for the first `ช้อปเลย` link, not an h1); page has no console error
  - `tests/qa.spec.ts` (edit): replace the test at line 33 ("AC-014 redirect 307 and idempotent") with "GET / is 200 without Location, twice" using `maxRedirects: 0`
- **depends on**: T-006, T-007, T-008, T-009, T-010, T-015, T-016
- **Definition of Done**:
  - [ ] `pnpm typecheck && pnpm build`
  - [ ] `pnpm exec playwright test e2e/home.spec.ts`
  - [ ] `pnpm exec playwright test` — **full suite**, desktop and mobile projects, all pass (shared region: `next.config.ts` redirect, shell current-page cue; `e2e/shell-header.spec.ts` and `e2e/product-detail.spec.ts` already expect the home link `href="/"`)
  - [ ] `pnpm test`
  - [ ] `grep -rn "redirect" e2e tests/qa.spec.ts` finds no assertion of a 307 on `/`
- **do not touch**: `src/components/shell/*`, `src/config/menu.ts`, `src/app/layout.tsx`, `src/app/globals.css`, `tests/qa.p02.spec.ts` (its home-link click only checks for console errors)

### T-012 — Browser checks for layout, links, hit areas and focus rings
- **complexity**: low
- **ACs covered**: AC-006, AC-007, AC-008, AC-009, AC-027, AC-028, AC-029, UX-002, UX-010, UX-012
  - AC-006: at 1280 px three hero cards of equal width on one row (equal tops, widths within 1 px), each with an image and a pill link "ช้อปเลย".
  - AC-007: activating a hero card's "ช้อปเลย" link goes to its configured `href` (default `/products/`).
  - AC-008: three tiles named ผลิตภัณฑ์บำรุงผิว, ผลิตภัณฑ์เพื่อสุขภาพ, ผลิตภัณฑ์อาหารเสริม, each with an image and a "ช้อปเลย" link.
  - AC-009: tile links go to `/product-category/skincare/`, `/product-category/product-health/`, `/product-category/healthy/`.
  - AC-027: every resource on `/` is requested from the app's own host.
  - AC-028: at 360 and 1280 no horizontal page overflow; below 1024 px every link and button is at least 44 px high, from 1024 px at least 24 px.
  - AC-029: every image has width and height; the first hero image loads eagerly (layout shift is measured in T-014).
  - UX-002: no two visible `a`, `button`, `summary` boxes overlap at 360 and 1280; arrows and ดูทั้งหมด of one row are at least 10 px apart.
  - UX-010: one Tab stop per hero / tile / banner card; accessible name of hero and tile links starts with ช้อปเลย and holds the label once; focus ring 2 px, outside the card, navy.
  - UX-012: why-us items: transparent background, only a 1 px `border-border` rule, radius 0, no box-shadow; stacked at 360, one row of 3 at 1280.
- **design refs**: section 6 (`network.spec.ts`), section 7
- **ux refs**: S-01, section 8 UX-002, UX-010, UX-012
- **files touched**:
  - `e2e/home-layout.spec.ts` (new): desktop project; set the 360 viewport inside the test for phone checks; scope to `main`; hard-code expected hrefs, labels and counts; every assertion unconditional (no `if` that can skip); measure after the first `ช้อปเลย` link is visible and after `page.waitForLoadState("load")`; target-size and overlap sweeps list every visible `a` / `button` / `summary` in `main` and assert the list is non-empty
  - `e2e/network.spec.ts` (edit): add `"/"` to the path list; keep the other assertions; for `/` assert at least one request URL matches `/home/` (the stored images) and none leaves the app host
- **depends on**: T-011
- **Definition of Done**:
  - [ ] `pnpm exec playwright test e2e/home-layout.spec.ts e2e/network.spec.ts`
  - [ ] a deliberate break check: temporarily setting one hero `href` in config makes AC-007 fail (verify once by hand, revert)
  - [ ] `pnpm typecheck`
- **do not touch**: any `src/` file, `e2e/home.spec.ts`

### T-013 — Browser checks for the banner and product carousels
- **complexity**: low
- **ACs covered**: AC-010, AC-011, AC-012, AC-031, AC-032, AC-013, AC-014, AC-015, AC-016, AC-017, UX-003, UX-004, UX-005, UX-006, UX-013
  - AC-010: the page is open; the shopper waits 6 seconds without touching anything; the visible slides have not changed (no autoplay) and every slide image has a non-empty `alt`.
  - AC-011: at 360 px wide the banner carousel (4 banners, 1 per view) shows banner 1 only; the shopper activates "ถัดไป" once; banner 2 only is visible and banner 1 is not; activating "ก่อนหน้า" shows banner 1 only again; both buttons work with Enter and Space; each banner is shown whole in a square box.
  - AC-012: activating a banner slide goes to that banner's configured `href` (default `/products/`).
  - AC-031: at 1280 px wide the banner carousel (4 banners, 3 per view) shows banners 1, 2 and 3 side by side, each in a square box showing the whole image, and "ก่อนหน้า" is disabled; the shopper activates "ถัดไป" once; banners 2, 3 and 4 are visible and banner 1 is not; "ถัดไป" is now disabled (end reached) and "ก่อนหน้า" is enabled; activating "ก่อนหน้า" shows banners 1, 2 and 3 again; at 768 px 2 banners show per view and from 1024 px 3.
  - AC-032: the banner carousel is at its first position at 1280 px and banner 4 is off-screen; the shopper presses Tab until banner 4's link has focus; banner 4 is fully inside the carousel's visible area and the page has no horizontal scroll (document scroll width equals the viewport width).
  - AC-013: สินค้าขายดี shows 10 cards in the data source's order, each linking to `/product/<slug>/`.
  - AC-014: สินค้าบำรุงผิว shows the first 8 skincare products in catalogue order and a link "ดูทั้งหมด" to `/product-category/skincare/`.
  - AC-015: เพื่อสุขภาพ (5 products) shows exactly 5 cards, no empty slides, and "ดูทั้งหมด" to `/product-category/product-health/`.
  - AC-016: pressing a carousel's "ถัดไป" makes a card that was off-screen on the right visible.
  - AC-017: a sale product's sale and struck-through regular price on `/` equal those on `/products/`.
  - UX-003, UX-004, UX-005, UX-006, UX-013: as quoted in T-006 (arrow counts 4 at 360 / 2 at 1280 and focus handoff; Tab reaches card 3 then card 10, fully inside, ring at least 2 px, no sideways scroll; touch swipes 150 px horizontal moves the slides, vertical scrolls the page at least 100 px; 2 / 3 / 4 / 4 cards at 360 / 768 / 1024 / 1280 and card width equal to `/products/` within 2 px; reduced motion changes slides within one frame).
- **design refs**: section 4 (carousels)
- **ux refs**: section 5 "Carousel", section 8 UX-003..006, UX-013
- **files touched**:
  - `e2e/home-carousels.spec.ts` (new): desktop project; viewports set inside tests; locate each carousel by `getByRole("region", { name: <title> })`; expected slugs, order and counts hard-coded from the fixtures (best-seller slugs in the `BEST_SELLER_IDS` order of T-001, skincare `sample-001`..`sample-008`, health 5 cards); the 6 s wait uses `page.waitForTimeout(6000)` then asserts the same slide; "fully visible" = card box inside the carousel box; touch emulation with `hasTouch` context and `page.touchscreen` / CDP `Input.dispatchTouchEvent`; `page.emulateMedia({ reducedMotion: "reduce" })` for UX-013; every loop asserts a non-empty list first. Banner block (region `"แบนเนอร์โปรโมชั่น"` is the name of the buttons' title, locate the carousel as the `section`/`div` holding the 4 banner links by their configured `alt`s; hard-code 4 banners, hrefs `/products/`): 360 — slide 1 visible and slide 2 not (visible = box inside the carousel box), press ถัดไป with Enter then Space, slide 2 only visible, ก่อนหน้า returns to slide 1; each banner link box is square within 1 px and its `img` box lies inside it (no crop: `object-fit: contain` computed); 768 — 2 visible, 1024 and 1280 — 3 visible; 1280 — 1 and 2 and 3 visible, ก่อนหน้า disabled, one press of ถัดไป shows 2, 3, 4 and not 1, ถัดไป disabled and ก่อนหน้า enabled (focus is on ก่อนหน้า, not `body`), ก่อนหน้า returns to 1, 2, 3; the banner carousel box height is at most the banner box width + 2 px and at most 460 px at 1280 (no 1200 px boxes, no empty band); AC-032 — at 1280 from the first position press Tab from the banner 1 link until banner 4's link is `document.activeElement` (bounded loop, asserts it is reached), its box is inside the carousel box and `document.scrollingElement.scrollWidth` equals `window.innerWidth`; AC-010 — after `waitForTimeout(6000)` the same slides are visible and every banner `img` has a non-empty `alt`; AC-012 — clicking a banner link lands on `/products/`
- **depends on**: T-011
- **Definition of Done**:
  - [ ] `pnpm exec playwright test e2e/home-carousels.spec.ts` (includes the banner cases above)
  - [ ] `pnpm typecheck`
  - [ ] each UX-003 / UX-004 assertion can fail: the spec contains no `if` guarding an assertion and no Tailwind class-string selector (`grep -n "locator(\".*\(flex\|grid\|w-\)" e2e/home-carousels.spec.ts` prints nothing)
- **do not touch**: any `src/` file, `e2e/home.spec.ts`, `e2e/home-layout.spec.ts`

### T-014 — Browser checks for FAQ, contact, colour, layout shift and blocked fonts; final full run
- **complexity**: low
- **ACs covered**: AC-018, AC-019, AC-020, AC-021, AC-029, UX-007 (loaded half), UX-009, UX-011, UX-014
  - AC-018: four questions are shown and all four answers are hidden.
  - AC-019: activating the first question (click, or Enter / Space) shows its answer; activating a second shows its answer too while the first stays open.
  - AC-020: three why-us items, each with a title and a one-line description.
  - AC-021: company name, address, `tel:` and `mailto:` links and each social link equal the footer data.
  - AC-029: cumulative layout shift of `/` at 360 and 1280 px is below 0.1; every image has width and height; the first hero image loads eagerly.
  - UX-009: FAQ rows at least 44 px high at 360; answers 1, 2, 3 visible together; mark plus -> minus; the question keeps focus; scroll position unchanged.
  - UX-011: at 360 every text element's ratio against its effective background is at least 4.5:1 (3:1 from 24 px); no text box over an `img` unless inside the white pill.
  - UX-014: with the three font requests blocked, `/` at 320: `scrollWidth` at most 320; no heading, pill label, FAQ question or card title clipped (2 px allowance for Thai glyphs).
- **design refs**: section 7 (AC-018..021, 029)
- **ux refs**: section 8 UX-009, UX-011, UX-014; section 7
- **files touched**:
  - `e2e/home-info.spec.ts` (new): FAQ by role (`summary` inside the FAQ region) with click and keyboard Space; contact block compared with hard-coded footer placeholder values (`02-000-0000`, `contact@example.com`, `Facebook`, `LINE` hrefs); why-us computed-style assertions are in T-012, not repeated
  - `e2e/home-quality.spec.ts` (new): contrast sweep copied from the approach in `e2e/design-quality.spec.ts` / `e2e/design-tokens.spec.ts` (read them for the helper shape; do not edit them), layout-shift observer at 360 and 1280 (sum of `layout-shift` entries below 0.1, measured after `load` and scrolling through the page), the fonts-blocked 320 sweep modelled on the UX-009 test of `design-quality.spec.ts` (route-block `/_next/static/media/*.woff2`, then assert, then release)
- **depends on**: T-011, T-012, T-013
- **Definition of Done**:
  - [ ] `pnpm exec playwright test e2e/home-info.spec.ts e2e/home-quality.spec.ts`
  - [ ] `pnpm typecheck && pnpm build`
  - [ ] `pnpm test`
  - [ ] `pnpm exec playwright test` — **full suite**, desktop and mobile projects, all pass
  - [ ] no assertion sits inside an `if` that can skip it
- **do not touch**: any `src/` file; `e2e/design-quality.spec.ts`

### T-015 — Remove the wide banner-2 and make the banner count exactly 4
- **complexity**: mechanical
- **ACs covered**: AC-010, AC-011 (amended: 4 banners, each whole in a square box), AC-030
  - AC-010: the page is open; the shopper waits 6 seconds without touching anything; the visible slides have not changed (no autoplay) and every slide image has a non-empty `alt`.
  - AC-011: at 360 px wide the banner carousel (4 banners, 1 per view) shows banner 1 only; "ถัดไป" once shows banner 2 only; "ก่อนหน้า" shows banner 1 only again; each banner is shown whole in a square box.
  - AC-030: every banner, hero and tile image stored in the repo is at most 300 KB; the image manifest and the files in `public/home/` match one to one.
- **design refs**: section 4 "BannerCarousel contract" (config sentence), section 2 `Banner`, section 9
- **files touched**:
  - `src/config/home.ts` (edit)
  - `src/config/home-images.json` (edit)
  - `public/home/banner-2.webp` (delete)
  - `src/config/home.test.ts` (edit)
  - `src/config/home-images.test.ts` (edit)
- **depends on**: T-003, T-004
- **Exact change**:
  - `home.ts`: delete the `banners` entry whose `image.file` is `banner-2.webp` (the line with width 2560, height 850); keep the other four entries (`banner-1`, `banner-3`, `banner-4`, `banner-5`) and their order untouched; do not rename files.
  - `home-images.json`: delete the line with `"file": "banner-2.webp"`.
  - `public/home/banner-2.webp`: `git rm` it.
  - `home.test.ts`: replace the `toBeGreaterThanOrEqual(4)` / `toBeLessThanOrEqual(6)` pair on `banners.length` by `expect(banners.length).toBe(4)` and rename the test title text "4-6 banners" to "4 banners"; add `for (const b of banners) expect(b.image.width).toBe(b.image.height)` (all four are square).
  - `home-images.test.ts`: replace the `>= 4` / `<= 6` banner-count pair by `expect(banners).toBe(4)`; rename "4-6 banner" in the title to "4 banner".
- **Definition of Done**:
  - [ ] `pnpm vitest run src/config/home.test.ts src/config/home-images.test.ts`
  - [ ] `test ! -e public/home/banner-2.webp && ! grep -rn "banner-2" src scripts e2e tests`
  - [ ] `pnpm test`
  - [ ] `pnpm typecheck && pnpm build`
- **do not touch**: `scripts/fetch-home-images.mjs`, `BannerCarousel.tsx`, any other `public/home/*` file

### T-016 — Rewrite the banner carousel to the 1 / 2 / 3 per view square-box contract
- **complexity**: low
- **ACs covered**: AC-010, AC-011, AC-012, AC-031, AC-032, UX-010 (banner link)
  - AC-010: no autoplay; every slide image has a non-empty `alt`.
  - AC-011: at 360 px wide the banner carousel (4 banners, 1 per view) shows banner 1 only; the shopper activates "ถัดไป" once; banner 2 only is visible and banner 1 is not; activating "ก่อนหน้า" shows banner 1 only again; both buttons work with Enter and Space; each banner is shown whole in a square box.
  - AC-012: activating a banner slide goes to that banner's configured `href` (default `/products/`).
  - AC-031: at 1280 px wide (4 banners, 3 per view) banners 1, 2 and 3 are side by side, each in a square box showing the whole image, "ก่อนหน้า" disabled; "ถัดไป" once shows banners 2, 3 and 4, banner 1 not visible, "ถัดไป" now disabled and "ก่อนหน้า" enabled; "ก่อนหน้า" shows 1, 2, 3 again; at 768 px 2 banners per view and from 1024 px 3.
  - AC-032: at 1280 px at the first position with banner 4 off-screen, Tab until banner 4's link has focus; banner 4 is fully inside the carousel's visible area and the page has no horizontal scroll (document scroll width equals the viewport width).
  - UX-010 (banner part): one Tab stop per slide link; the ring is 2 px, outside the card, navy against the page background at least 3:1.
- **design refs**: section 4 "BannerCarousel contract (patched 2026-12-02)", section 9
- **ux refs**: S-01 "Banner carousel", section 5 "Carousel", "Whole-card link"
- **files touched**:
  - `src/components/home/BannerCarousel.tsx` (edit; T-007's file, owned by this task now)
  - `src/components/home/BannerCarousel.test.tsx` (edit)
- **depends on**: T-006, T-007
- **Definition of Done**:
  - [ ] `pnpm vitest run src/components/home/BannerCarousel.test.tsx` — with four local-fixture banners (all square, no `banner-2`): 4 slide links with the configured `href`s; each `img` has a non-empty `alt`, `width` / `height`, class `object-contain`; each slide box has `aspect-square`; no test or fixture expects a banner count other than the fixture's own; counter `1 จาก 4`; previous button `disabled`, next button not disabled; no autoplay prop in the markup; slide width comes from the three breakpoints (assert the 1 / 2 / 3 constants exported from the file or `carouselLayout.ts` equal 1, 2, 3 at 0, 768, 1024)
  - [ ] `pnpm test`
  - [ ] `pnpm typecheck && pnpm build`
  - [ ] the browser checks AC-010, AC-011, AC-012, AC-031, AC-032 are shipped by T-013
- **Change**: in `BannerCarousel.tsx` (a) Swiper `slidesPerView` 1 with `breakpoints` `768: 2`, `1024: 3` (use the same breakpoint keys as `carouselLayout.ts`; add a banner constant there only if it is not an edit of T-006's exports — otherwise keep the constants local to `BannerCarousel.tsx`; do not edit `carouselLayout.ts`), `slidesPerGroup` 1, `spaceBetween` / slide padding equal to the product carousel column padding, no loop / autoplay / dots, `speed` 0 under reduced motion and at most 200 ms otherwise, `touch-pan-y`; (b) each slide link holds a square box (`aspect-square`, full slide width) whose `<img>` is `h-full w-full object-contain`, `width` / `height` from config, `rounded-media`; first slide eager, the rest lazy; (c) `canPrevious` = `!swiper.isBeginning`, `canNext` = `!swiper.isEnd`, synced on `onSwiper` and `onProgress`, initial `canNext` true; focus hand-over stays inside `CarouselControls`; (d) copy `reveal(index, target)` from `ProductCarousel.tsx` (reset `swiper.el.scrollLeft` to 0 now and in `requestAnimationFrame`; when the target matches `:focus-visible` and the slide is not fully shown, `swiper.slideTo(Math.min(index, lastReachableIndex))` where `lastReachableIndex` = `swiper.snapGrid.length - 1`) and attach it as `onFocus` on every `SwiperSlide`; (e) the counter child stays `carouselCounter(swiper.activeIndex + 1, banners.length)`
- **do not touch**: `CarouselControls.tsx`, `ProductCarousel.tsx`, `carouselLayout.ts`, `src/config/*`

## Amendments
- A-01 (2026-12-02) — gap: T-007 square banners rendered 1200x1200 at 1280 and wide banner-2 left ~810 px empty (design 4 patched, req AC-010/011 amended, AC-031/032 added) — added T-015 (drop banner-2 from config, manifest, public/home; tests expect exactly 4) and T-016 (rewrite BannerCarousel + its test: 1/2/3 per view, slidesPerGroup 1, aspect-square object-contain, end-state disabling, focus reveal); edited T-011 (depends on +T-015, T-016) and T-013 (not yet built: +AC-031, AC-032, amended AC-010/011 quotes, banner browser cases in `e2e/home-carousels.spec.ts`); Order and Coverage updated. T-003 / T-004 text "4-6 banners" is superseded by T-015 (implemented tasks not edited).
