# Design: landing page

## 1. Overview and options considered
| topic | chosen | rejected | reason |
|---|---|---|---|
| route | new `src/app/page.tsx`, `dynamic = "force-dynamic"` (like `src/app/products/page.tsx`); remove `redirects()` from `next.config.ts` | keep the redirect and add `/home`; static (ISR) page | Owner wants `/` itself; prices and stock come from Woo and must not go stale |
| static content (hero, banners, tiles, FAQ, USPs, section list) | one config file `src/config/home.ts`; images in `public/home/` | hard-coding in components; fetching from WordPress now | Matches the "all copy in config" convention; WordPress source needs staging (req. section 6 Q1) |
| image acquisition | new `scripts/fetch-home-images.mjs` + manifest `src/config/home-images.json`, modelled on `scripts/fetch-mock-photos.mjs` (host allow-list `1577shop.co.th`, `cdn.1577shop.co.th`, path `/wp-content/uploads/`, `redirect: "error"`, timeout) with a 300 KB cap | extending `fetch-mock-photos.mjs` (its cap is 200 KB, its manifest is product photos); hot-linking the CDN | AC-027 forbids foreign requests; home banners are larger than product photos |
| best sellers | new client method `listBestSellers(limit)` | adding `orderby` to `listProducts`; computing "best" in the page | The real call differs (`orderby=popularity`); keeps ranking inside the seam |
| per-section failure | `loadSection()` catches `WooError` / `MappingError` per section inside its own `Suspense` | one try/catch for the page; letting `src/app/error.tsx` handle it | AC-023..026: a data failure must not replace the page |
| carousels | Swiper (`swiper/react`, as in `src/components/product/ProductGallery.tsx`), no autoplay, own prev/next buttons | CSS scroll-snap only; Swiper Navigation module | No new dependency; buttons need Thai labels and 44 px hit areas like `AnnouncementBar.tsx` |
| FAQ | native `<details>` / `<summary>`, independent | accordion with JS state | Keyboard and screen-reader behaviour for free (AC-019) |
| sections' headings | fixed strings in config (`title`), not read from Woo categories | `getCategoryBySlug` per section | A failed category fetch would lose the heading shown in the error state |

## 2. Data model
No database. Types only.
- `src/config/home.ts` (new):
  ```ts
  type HomeImage = { file: string; alt: string; width: number; height: number }; // file under /home/
  type HeroCard = { label: string; image: HomeImage; href: string };   // 3 entries
  type Banner = { image: HomeImage; href: string };                    // 4 entries (banner-2, the only wide banner, removed)
  type CategoryTile = { label: string; image: HomeImage; href: string }; // 3 entries
  type CategorySection = { slug: string; title: string; href: string };  // skincare, product-health, healthy
  type Faq = { question: string; answer: string };                      // 4, plain text
  type Usp = { title: string; text: string };                           // 3
  export const BEST_SELLER_COUNT = 10; export const CATEGORY_SECTION_COUNT = 8;
  ```
- `src/config/home-images.json` (new): `[{ "file": "...", "source": "https://cdn.1577shop.co.th/wp-content/uploads/..." }]`. Candidate files found on the live page (developer confirms by reading the public HTML only): hero `15xparn.webp`, `3011002600001.webp` and the third brand card; banners `Banner15771_0`, `Banner15772_0`, `imageM20-2_0`, `pmbanner`, `1-1-web-4`, `banner-laura`; tiles `Skin-care.webp`, `For-health-2.webp`, `For-health.webp`. Prefer the 1024 px srcset variant when the original exceeds 300 KB. `width`/`height` in config are the real pixel sizes of the stored file.
- `WooClient` gains `listBestSellers(limit: number): Promise<Product[]>` (`src/lib/woocommerce/client.ts`). Mock: `BEST_SELLER_IDS` (10 product ids, fixed order, in `mock/fixtures.ts`) mapped with `mapProduct`. Real client (later): Store API `orderby=popularity`.
- No migration; rollback = revert the commit (restore `redirects()`).

## 3. API / service contract
No new HTTP endpoint. Contracts:
| item | contract | errors | auth | repeat call |
|---|---|---|---|---|
| `GET /` | HTML, 200 | none for data failures (AC-023..026); any other thrown error goes to `src/app/error.tsx` (existing) | public | idempotent, no state |
| `GET /?<anything>` | same as `GET /`, query ignored (AC-005) | none | public | idempotent |
| `listBestSellers(limit)` | resolves ≤ `limit` mapped `Product[]` | throws `WooError` (upstream) or `MappingError` (bad record) | server only | pure read |
| `loadSection<T>(load: () => Promise<T[]>)` — `src/lib/loadSection.ts` (new, relative imports for Vitest) | `{status:"ok", items}` \| `{status:"empty"}` \| `{status:"error"}` | catches only `WooError` and `MappingError`; anything else is rethrown | n/a | pure |

Mock failure triggers: the page cannot reach the mock's `mock-error` / `mock-malformed` slugs, so AC-023..026 are verified with Vitest on `loadSection` and on the presentational components (section 4), not through the browser.

## 4. UI contract
`ux` writes `02b-ux.md` (layout, spacing, widths per breakpoint; DESIGN.md is binding). Slides per view follow the live settings: 2 / 3 / 4 for product carousels at 360 / 768 / 1024 px.

| component / page | props in | events out | own state | new or existing (path) |
|---|---|---|---|---|
| `HomePage` — `src/app/page.tsx` (server) | `searchParams` ignored | — | — | new |
| `HeroCards` (server) | `cards: HeroCard[]` | link nav | — | new, `src/components/home/` |
| `BannerCarousel` (client) | `banners: Banner[]` | `next` / `previous` buttons | Swiper instance | new |
| `ProductCarousel` (client) | `title`, `products: Product[]`, `viewAllHref?` | next / previous | Swiper instance | new; cards are existing `ProductCard` (`src/components/catalogue/ProductCard.tsx`), prices `PriceView` |
| `BestSellersSection`, `CategorySection` (async server) | `count`, `slug`/`title`/`href` | — | — | new; call `getWooClient()` (`src/lib/woocommerce/index.ts`) then `loadSection` |
| `SectionSkeleton` (server) | `title`, `count` | — | — | new; reuses the card-skeleton look of `src/components/catalogue/ProductGridSkeleton.tsx` |
| `SectionError` (server) | `title` | link to `/products/` | — | new |
| `CategoryTiles`, `Faq`, `WhyUs`, `ContactSection` (server) | config arrays; contact reads `company`, `socialLinks` from `src/config/footer.ts` | — | — | new |

**BannerCarousel contract (patched 2026-12-02, AC-010, 011, 012, 031, 032).** Swiper `breakpoints`: `slidesPerView` 1 (below 768), 2 (from 768), 3 (from 1024); `slidesPerGroup` 1 so "ถัดไป" moves one slide; no loop, no autoplay; `watchOverflow` off is not needed. Each slide is a square box (`aspect-square`, full slide width, gap between slides as the product carousel column padding) holding the whole image with `object-contain` (no crop), `width`/`height` from config. All 4 banners are square, so the box has no empty bands; a non-square banner added later letterboxes inside its box. "ถัดไป" gets `disabled` when `swiper.isEnd` (at 1280: after one press, banners 2-4 shown); "ก่อนหน้า" when `swiper.isBeginning`; the disabled-press focus hand-over is the existing gallery rule. Keyboard focus: Swiper `a11y` / `keyboard` is not enough, so a `focus` handler on each slide link calls `swiper.slideTo(index)` clamped to the last reachable position and the Swiper container keeps `overflow: hidden` with the browser's focus scroll reset (`scrollLeft = 0` on the container) so the page never scrolls sideways. Config: `banners` holds 4 entries; `banner-2` (2560x850) is deleted from `src/config/home.ts`, `src/config/home-images.json` and `public/home/` (the `Banner15772_0` candidate in section 2 is that file; the other five candidate banner files are not all used, 4 stay). Tests to adjust: `e2e/home.spec.ts` banner checks, `src/config/home.test.ts` (count 4).

Hero, tile and banner links: `next/link`, accessible name `"ช้อปเลย " + label` (starts with the visible text). Images are plain `<img>` with `width`/`height` as `ProductCard` does; first hero image `loading="eager"` + `fetchPriority="high"`, others lazy. Exactly one `h1` (`sr-only`, `strings.homeH1`); section headings are `h2`. FAQ answers are plain text, never HTML.

Each product section is wrapped as `<Suspense fallback={<SectionSkeleton/>}>` inside `page.tsx`; no root `loading.tsx` (it would also wrap the other routes that lack one).

| state | triggered when |
|---|---|
| loading | a product section's `listBestSellers` / `listProducts` has not resolved: `SectionSkeleton` (AC-022) |
| empty | `loadSection` returns `empty`: the section renders `null` (AC-025) |
| error | `loadSection` returns `error`: `SectionError` (AC-023, 024, 026) |
| no permission | not applicable, public page (AC-004) |

- Routing: `/` only; query ignored. Cross-page state: none. Client validations: none.
- New strings in `src/config/strings.ts`: `homeTitle`, `homeH1`, `heroShop` ("ช้อปเลย"), `viewAll` ("ดูทั้งหมด"), `bestSellers`, `shopByCategory`, `faqHeading`, `whyHeading`, `contactHeading`, `homeSectionError`, `carouselPrevious` ("ก่อนหน้า"), `carouselNext` ("ถัดไป"), `viewAllProducts`.
- Menu: `src/config/menu.ts` already has `หน้าแรก` → `/`; `NavLink.tsx` marks it current through `usePathname() === "/"` — no change.

## 5. Sequence
not applicable (one server render; sections stream independently through `Suspense`).

## 6. Impact on existing code
| existing file / module | change needed | breaking? |
|---|---|---|
| `next.config.ts` | delete the `redirects()` entry (keep `trailingSlash`, `poweredByHeader`) | yes: `/` stops redirecting |
| `src/lib/woocommerce/client.ts`, `mock/client.ts`, `mock/fixtures.ts` | add `listBestSellers`, `BEST_SELLER_IDS` | no |
| `src/lib/woocommerce/mock/client.test.ts` | cases for `listBestSellers` | no |
| `src/config/strings.ts` | strings listed in section 4 | no |
| `e2e/redirect.spec.ts` | **replace** with `e2e/home.spec.ts` (AC-001..021, 027..029) | yes (test) |
| `tests/qa.spec.ts` line 33 | **replace** the "AC-014 redirect 307" test with a 200-no-redirect check | yes (test) |
| `e2e/product-detail.spec.ts` line 46, `e2e/shell-header.spec.ts` | already expect the home link `href="/"`; unchanged | no |
| `e2e/network.spec.ts` | add `/` to its path list (AC-027) | no |
| `src/app/style-rules.test.ts` | no change; new components must obey it (tokens only) | no |
| `docs/features/storefront-shell-catalogue/*` | not edited; P-01 AC-014 is superseded by this feature (record in project.md Decisions) | no |
| (new) `src/app/page.tsx`, `src/components/home/*`, `src/config/home.ts`, `src/config/home-images.json`, `src/lib/loadSection.ts` (+ `.test.ts`), `scripts/fetch-home-images.mjs`, `public/home/*`, `src/config/home.test.ts` (files exist, ≤ 300 KB, match manifest; mirrors `mock/photos.test.ts`) | new | no |

Tests to add: Vitest for `loadSection` (ok / empty / `WooError` / `MappingError` / other error rethrown) and `renderToStaticMarkup` for `SectionError` and `SectionSkeleton` (AC-022..026); Playwright for the rest, selectors by role or `data-testid`, values hard-coded.

## 7. Traceability
| AC ID | covered by |
|---|---|
| AC-001, 002, 004, 005 | `src/app/page.tsx`, `next.config.ts` (redirect removed), layout shell, `strings.homeTitle` / `homeH1` |
| AC-003 | section order in `page.tsx` |
| AC-006, 007 | `HeroCards` + `config.heroCards` |
| AC-008, 009 | `CategoryTiles` + `config.categoryTiles` |
| AC-010, 011, 012, 031, 032 | `BannerCarousel` + `config.banners` |
| AC-013 | `BestSellersSection`, `listBestSellers`, `BEST_SELLER_IDS` |
| AC-014, 015, 016 | `CategorySection`, `ProductCarousel`, `config.categorySections`, `listProducts` |
| AC-017 | `ProductCard` / `PriceView` reuse |
| AC-018, 019 | `Faq` (`<details>`) |
| AC-020 | `WhyUs` |
| AC-021 | `ContactSection` + `src/config/footer.ts` |
| AC-022 | `SectionSkeleton` in `Suspense` |
| AC-023, 024, 026 | `loadSection` + `SectionError` |
| AC-025 | `loadSection` `empty` → `null` |
| AC-027 | local images in `public/home/`, `e2e/network.spec.ts`, fetch script allow-list |
| AC-028 | components' responsive classes (`ux`), Playwright viewport checks |
| AC-029 | image `width`/`height`, eager first hero, `e2e/design-quality.spec.ts` sweep |
| AC-030 | `scripts/fetch-home-images.mjs` cap + `src/config/home.test.ts` |

## 8. Threat model
No sensitive data, no auth, no money computed, no user input (the query string is ignored). New entry point: `GET /` only (read-only, public).
| question | answer |
|---|---|
| Whose data flows through it? | none personal; catalogue data and static config |
| Stolen token / substituted id? | no token, no id in the request |
| Must never appear | error name, stack or payload in the section error text (AC-023); WooCommerce keys stay server-side as today |
| Injection | FAQ and USP text are plain text rendered by React; `RichText.tsx` is not used; image `file` names come from our config, not from a request |
| Image download script | host and path allow-list, `https` only, no redirects, size cap, dev-only; STRIDE "tampering": a wrong file is caught in code review of the committed binary |
| Denial of service | three product reads per request, same cost class as `/products/`; no new caching decision |
| New dependency | none (Swiper already in `package.json`) |

## 9. Changes after GATE 1
- 2026-12-02 — section 4 (BannerCarousel), section 2 (`Banner` count), section 7 — T-007 gap: square banners rendered 1200x1200 at 1280 and the wide banner-2 left about 810 px of empty space; owner ruling option A (project.md Decisions 2026-12-02 "landing-page banner carousel") — 1 / 2 / 3 banners per view at <768 / 768 / 1024, square whole-image boxes, banner-2 removed (4 banners), next moves one slide, off-screen slide scrolls into view on focus.
- 2026-12-02 — AC-010, AC-011 (amended), AC-031, AC-032 (new) in 01-requirements.md — same ruling: AC-011 now states what is visible at 360 and, with AC-031, at 1280 with next disabled at the end; AC-032 is the focus rule. The count passes 30 because the ruling adds two ACs to a part already at 30; accepted as a ruling, not a split.
- 2026-12-02 — 02b-ux.md superseded by this patch: section 4 S-01 "Banner carousel" row ("1 slide per view ... aspect from the image", "same, 1 per view") and the section 9 observation "Banners show 1 per view at every width so AC-011 stays testable; two per view would need AC-011 rewritten". Banners are 1 / 2 / 3 per view as above; `ux` rewrites that row on its next pass, this file wins until then.
