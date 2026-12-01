# Design: storefront shell and product listings (P-01)

Greenfield: the repository has no source code yet (only `docs/` and `.agent/`). Every file below is **new**. `.gitignore` already ignores `node_modules/`, `.next/`, `playwright-report/`, `test-results/`, `.env*` (checked, no change). Outline section 3 is kept as written.

## 1. Overview and options considered
| topic | chosen | rejected | reason |
|---|---|---|---|
| Framework version | Next.js App Router, latest stable major at scaffold time, version pinned exactly; `params` and `searchParams` are awaited (async in 15+); no middleware | Pages Router | project.md stack; async params are the same in 15 and later |
| Rendering | dynamic server rendering of listing routes (they read `searchParams`) | static generation / ISR | `?page=N` and later live Woo data; no benefit before staging exists |
| Data seam | `WooClient` interface returning **mapped domain types**; mock implementation maps raw Store-API-shaped fixtures through the real mappers | interface returning raw JSON and mapping in pages | the mapper layer is exercised by the mock exactly as it will be by staging; pages never see raw JSON |
| Client selection | `getWooClient()` returns the mock; if `WOOCOMMERCE_BASE_URL` is set it throws `Error("real WooCommerce client not implemented")` | silently ignore the variable | a half-configured deployment must fail loudly, not show mock data as real |
| Money | `Money = { amount: number (safe integer, minor units); currency: string; minorUnit: number }`; `formatMoney` uses integer division and remainder, then `Intl.NumberFormat("en-US")` only on the integer part; THB only | `Intl` currency formatting of a float; a decimal library | finance rule 1; no new dependency; Thai locale formatting would change digits and baht placement |
| Sale rule | one pure function `getPriceDisplay(product)` in `src/lib/pricing.ts` used by every price view | per-component checks | outline: same rule on cards and detail |
| Pagination | pure `parsePageParam` and `buildPageList` in `src/lib/pagination.ts`; page links are `<a>` (`next/link`) | client-side state, infinite scroll | shareable URLs, works without JS |
| 404 / error | `notFound()` for bad page or unknown slug; `WooError` and `MappingError` propagate to `error.tsx` | catching errors in pages and rendering inline | one convention for P-02 as well (outline "Page states") |
| Loading state | `loading.tsx` per data route rendering a skeleton | `<Suspense>` inside pages | outline convention; simplest. Consequence: status 200 for 404 pages (requirements assumption 2) |
| Images | plain `<img>` with `width`, `height`, `loading` | `next/image` | SVG placeholders and a not-yet-known Woo image host (`remotePatterns`); revisit when staging connects |
| Tailwind | Tailwind v4, CSS-first `@theme` tokens in `src/app/globals.css`, PostCSS plugin | v3 with `tailwind.config.js` | current major, fewer files |
| Font | `next/font/google` `Noto_Sans_Thai` (subsets `thai`, `latin`), self-hosted at build, no runtime Google request | local font file in repo; `<link>` to Google Fonts | no binary to source; a runtime request would break AC-002. Build and dev need internet once |
| Announcement slider | Swiper React (`loop`, no autoplay) with our own prev/next buttons calling the swiper instance | custom slider; Swiper navigation module | Swiper is in the stack; custom buttons keep Thai accessible names |
| Mobile menu | client component with `useState`, closes on pathname change and on link click | CSS-only checkbox hack | focus return and `aria-expanded` need state |
| Test hooks for states | mock-only categories `coming-soon`, `mock-slow`, `mock-error`, `mock-malformed` | env flags and extra servers; test-only routes | no per-test server config; behaviour lives in the mock client only |

## 2. Data model
No database. Types live in `src/lib/woocommerce/types.ts` (declarations only).

```ts
// raw, subset of Store API v1 product (shape of GET /wp-json/wc/store/v1/products)
interface StoreApiProduct {
  id: number; name: string; slug: string; sku: string;
  short_description: string; description: string;
  on_sale: boolean; is_in_stock: boolean;
  prices: { price: string; regular_price: string; sale_price: string;
            currency_code: string; currency_minor_unit: number };
  images: { id: number; src: string; alt: string }[];
  categories: { id: number; name: string; slug: string }[];
  brands?: { id: number; name: string; slug: string }[];
}
interface StoreApiCategory { id: number; name: string; slug: string; parent: number; count: number }

// mapped, used everywhere in the app
interface Money { amount: number; currency: string; minorUnit: number }
interface Image { id: number; src: string; alt: string }
interface Brand { id: number; slug: string; name: string }
interface Category { id: number; slug: string; name: string; parent: number }
interface Product {
  id: number; slug: string; name: string; sku: string;
  price: Money;            // current price as Woo returns it
  regularPrice: Money;
  salePrice: Money | null; // null when sale_price is ""
  onSale: boolean; inStock: boolean;
  images: Image[];         // alt falls back to product name
  categories: Category[];  // parent 0 when the Store API omits it
  brand: Brand | null;     // first of `brands`, else null
  shortDescription: string; description: string; // raw HTML, rendered only by P-02
}
interface ProductPage { products: Product[]; total: number; totalPages: number }
class WooError extends Error {}      // upstream failed
class MappingError extends Error {}  // message: `product <id>: <field path>`
```

`WooClient` (`src/lib/woocommerce/client.ts`):
```ts
interface WooClient {
  listProducts(q: { categorySlug?: string; page: number; perPage: number }): Promise<ProductPage>;
  getProductBySlug(slug: string): Promise<Product | null>;   // used by P-02; no P-01 AC
  getCategoryBySlug(slug: string): Promise<Category | null>;
  listCategories(): Promise<Category[]>;                      // not used by P-01 pages (menu is config)
}
```
Mappers (`src/lib/woocommerce/mappers.ts`): `mapProduct(raw)`, `mapCategory(raw)`. Money strings must match `/^\d+$/` and be safe integers, else `MappingError("product <id>: prices.<field>")`; missing or empty `id`, `slug`, `name`, `prices` also throw (covers AC-026). Price strings from Woo are already minor units; no division or float anywhere.

Mock (`src/lib/woocommerce/mock/fixtures.ts`, `mock/client.ts`):
- 30 raw products generated from a table: `id = 100 + position`, `slug = sample-<nnn>` (zero-padded position, so `sample-001`), categories by position range (1-15 skincare id 21, 16-20 product-health id 22, 21-30 healthy id 23). Position 1: regular `"179000"`, not on sale. Position 2: regular `"129000"`, sale `"99000"`, on_sale true. Position 3: 120-character Thai name. Position 4: `images: []`. From position 5, deterministic prices, every third one on sale. THB, minor unit 2. Images `/mock/products/sample-<nnn>.svg`.
- Categories: skincare 21, product-health 22, healthy 23, `coming-soon` 24 (no products), `mock-slow` 25, `mock-error` 26, `mock-malformed` 27. `listCategories` returns only 21-23.
- `listProducts` filters by slug, slices by page and perPage, sets `total` and `totalPages = ceil(total / perPage)`. `mock-slow`: waits 1500 ms, then returns the first 3 skincare products. `mock-error`: throws `WooError("mock upstream failure")`. `mock-malformed`: maps one raw record (id 9001) whose `prices` is missing, so `MappingError` is thrown. `coming-soon`: `{ products: [], total: 0, totalPages: 0 }`.
- Placeholder images: `scripts/generate-mock-images.mjs` (Node, no dependency) writes one SVG per product plus `public/mock/placeholder.svg`; outputs are committed.

Migration: none (no existing data). Rollback: delete the branch.

## 3. API / service contract
No HTTP endpoint of ours. The contracts are the route table and the client interface (section 2). All reads are idempotent GETs; repeating a request returns the same result.

| route | behaviour | auth |
|---|---|---|
| `GET /` | `redirects()` in `next.config.ts`: `/` to `/products/`, `permanent: false` (307) | public |
| `GET /products/?page=N` | listing, all products | public |
| `GET /product-category/{slug}/?page=N` | listing of one category | public |
| any other path (including `/product/{slug}/` until P-02, `/terms-and-conditions/`, `/privacy/information`, `/delivery/`) | `app/not-found.tsx` inside the shell | public |

`next.config.ts`: `trailingSlash: true`, the redirect above, `poweredByHeader: false`.

Error handling per AC:
| AC | case | handling | internal error |
|---|---|---|---|
| 020 | `page` not matching `/^[1-9]\d*$/`, repeated (`?page=1&page=2`), or greater than `totalPages` when `totalPages >= 1`, or not 1 when total is 0 | `notFound()` | none |
| 021 | unknown category slug (`getCategoryBySlug` returns null), unmatched path | `notFound()` / Next default | none |
| 022 | category found, `total = 0`, page 1 | render empty state | none |
| 024, 025 | `WooError` | thrown, caught by `app/error.tsx` | `WooError` |
| 026 | `MappingError` | thrown from the client call; Next logs it on the server (message holds product id and field path, never the payload); the browser gets only Next's generic message and digest | `MappingError` |
| 023 | slow source | `loading.tsx` shows the skeleton | none |

Page flow (both listing routes share `src/components/catalogue/ListingPage.tsx`, an async server component taking `{ title, categorySlug?, page }`): 1. `parsePageParam` (null means `notFound()`); 2. for a category route, `getCategoryBySlug` (null means `notFound()`); 3. `listProducts({ categorySlug, page, perPage: 12 })`; 4. `total === 0` and page 1 means empty state, `page > totalPages` or `total === 0` and page > 1 means `notFound()`; 5. render grid and pagination.

## 4. UI contract
Exact copy comes from `src/config/strings.ts`; wording and layout are `ux`'s (`02b-ux.md`). Names fixed by the ACs are used as the accessible names listed in requirements.

| component / page | props in | events out | own state | path (all new) |
|---|---|---|---|---|
| `RootLayout` | children | | | `src/app/layout.tsx` (`<html lang="th">`, font, skip-to-content, bar, header, `<main id="main">`, footer) |
| `AnnouncementBar` (client) | `slides: string[]` from `src/config/announcements.ts` | next / previous / close | `dismissed: boolean` (not persisted) | `src/components/shell/AnnouncementBar.tsx` |
| `Header` (server) | menu from `src/config/menu.ts` | | | `src/components/shell/Header.tsx` |
| `MobileMenu` (client) | `items` | open, close, link click | `open: boolean`; effect closes on `usePathname()` change; close returns focus to the hamburger | `src/components/shell/MobileMenu.tsx` |
| `IconButton` (inert) | `label`, `icon`, `badge?` | none | | `src/components/shell/IconButton.tsx` (`<button type="button" aria-disabled="true">`, no handler) |
| `Footer` (server) | `company` from `src/config/footer.ts` | | | `src/components/shell/Footer.tsx` |
| `Logo` | | | | `src/components/shell/Logo.tsx` (text wordmark `1577shop`, link to `/`) |
| `ListingPage` | see section 3 | | | `src/components/catalogue/ListingPage.tsx` |
| `ProductCard` | `product` | link to `/product/{slug}/` | | `src/components/catalogue/ProductCard.tsx` |
| `PriceView` | `product` | | | `src/components/catalogue/PriceView.tsx` (uses `getPriceDisplay`; sale price `text-sale`, regular in `<del>`) |
| `Pagination` | `basePath`, `page`, `totalPages` | | | `src/components/catalogue/Pagination.tsx` (`<nav aria-label>`, `aria-current="page"`, page 1 link has no query; renders nothing when `totalPages <= 1`) |
| `ProductGridSkeleton` | | | | `src/components/catalogue/ProductGridSkeleton.tsx` (12 cards, `aria-busy="true"`) |
| `EmptyState` | `title`, message, link | | | `src/components/catalogue/EmptyState.tsx` |
| error boundary | `error`, `reset` | retry click: `startTransition(() => { router.refresh(); reset(); })` | | `src/app/error.tsx` (client) |
| 404 | | | | `src/app/not-found.tsx` (message plus link to `/products/`) |
| routes | | | | `src/app/products/page.tsx`, `src/app/products/loading.tsx`, `src/app/product-category/[slug]/page.tsx`, `src/app/product-category/[slug]/loading.tsx` |
| icons | | | | `src/components/icons.tsx` (inline SVGs: menu, close, search, user, heart, bag, prev, next, social) |

States of the two listing screens:
| state | triggered when |
|---|---|
| loading | `loading.tsx` while `listProducts` / `getCategoryBySlug` is pending (AC-023) |
| empty | category exists, `total = 0`, page 1 (AC-022) |
| error | `WooError` or `MappingError` thrown (AC-024, AC-026) |
| no permission | not applicable, all routes public |
| 404 (extra) | AC-020, AC-021 |

- Routing: `trailingSlash: true`; page size 12; page 1 canonical URL has no query; `Pagination` builds `?page=N` for N > 1.
- Metadata: `generateMetadata` in both pages: title `<h1> | 1577shop`, with `<h1> (หน้า N) | 1577shop` when N > 1 (AC-029). Site name and suffix are constants in `src/config/site.ts`.
- Shared client state: only `dismissed` and `open`, both local; nothing crosses pages (a layout-level `AnnouncementBar` keeps `dismissed` across client navigation and resets on reload).
- Validation shared with server: none (no inputs).
- Tokens in `src/app/globals.css` `@theme`: `--color-navy`, `--color-sale`, `--color-sky`, `--radius-card`, `--radius-pill`, font variable; values set by `ux` from `docs/ux/screens/current-home.png`. Desktop layout from 1024 px (`lg:`); minimum 360 px.
- Config (all new, placeholders per outline section 4): `src/config/site.ts`, `menu.ts` (five items of AC-008), `announcements.ts` (3 slides), `footer.ts` (company, `example.com` addresses, 2 social links, 3 legal links, copyright), `strings.ts`.

## 5. Sequence (mermaid)
not applicable (single read path: route, client, mapper, render).

## 6. Impact on existing code
| existing file / module | change needed | breaking? |
|---|---|---|
| `.gitignore` | none (already covers build output and env files) | no |
| `.agent/project.md` | after the scaffold: re-run `agent-team:init` to replace "planned" commands with run ones (orchestrator's step, not this feature's code) | no |
| everything under `src/`, `public/mock/`, `scripts/`, `e2e/` | (new) | n/a |
| root files (new) | `package.json` (scripts: `dev`, `build`, `start`, `typecheck` = `tsc --noEmit`, `test` = `vitest run`, `e2e` = `playwright test`; no `lint`), `pnpm-lock.yaml`, `tsconfig.json` (`strict: true`), `next.config.ts`, `postcss.config.mjs`, `vitest.config.ts` (node env, `src/**/*.test.ts`), `playwright.config.ts` (webServer `pnpm build && pnpm start -p 3100`, projects: Chromium 1280x800 and Chromium 360x800 mobile), `.env.example` (documents `WOOCOMMERCE_BASE_URL`, `WOOCOMMERCE_CONSUMER_KEY`, `WOOCOMMERCE_CONSUMER_SECRET`, all server-only, none prefixed `NEXT_PUBLIC_`) | n/a |
| tests (new) | `src/lib/money.test.ts`, `pricing.test.ts`, `pagination.test.ts`, `woocommerce/mappers.test.ts`, `config/*.test.ts` (menu order and targets); `e2e/fixtures.ts` (host guard: `page.route("**/*")` aborts and records any request whose host differs from the app's, fails the test in teardown), `e2e/shell.spec.ts`, `e2e/listing.spec.ts`, `e2e/states.spec.ts`, `e2e/secrets.spec.ts` (greps `.next/static` and fetched HTML for the canary) | n/a |

Other (new) library files: `src/lib/money.ts` (`formatMoney`), `src/lib/pricing.ts`, `src/lib/pagination.ts` (`parsePageParam(raw: string | string[] | undefined): number | null`, `buildPageList(current, total): (number | "gap")[]` all pages when total is 7 or fewer, else first, last and current plus or minus 1 with gaps), `src/lib/woocommerce/index.ts` (`getWooClient`).

## 7. Traceability
| AC ID | covered by |
|-------|------------|
| AC-001 | `package.json` scripts, `tsconfig.json`, `getWooClient()` mock default, `/products/` route |
| AC-002 | `next/font/google` self-hosting, local images in `public/mock`, no external URL in config, `e2e/fixtures.ts` host guard |
| AC-003 | `mappers.ts` + `mappers.test.ts` |
| AC-004 | `money.ts` + `money.test.ts` |
| AC-005 | `pricing.ts` + `pricing.test.ts` |
| AC-006, AC-007 | `AnnouncementBar` |
| AC-008 | `Header`, `src/config/menu.ts`, `IconButton`, `MobileMenu` hidden at `lg` and up |
| AC-009, AC-010, AC-011 | `MobileMenu` |
| AC-012 | `IconButton` |
| AC-013 | `Footer`, `src/config/footer.ts` |
| AC-014 | `next.config.ts` redirects |
| AC-015, AC-016 | `ListingPage`, `ProductCard`, `PriceView`, `getPriceDisplay`, mock fixtures |
| AC-017, AC-018 | `Pagination`, `pagination.ts` |
| AC-019 | `product-category/[slug]/page.tsx`, `ListingPage`, mock fixtures |
| AC-020 | `parsePageParam`, page-range check in `ListingPage` |
| AC-021 | `app/not-found.tsx`, `getCategoryBySlug` null, no route for `/product/*`, legal paths |
| AC-022 | `EmptyState`, mock `coming-soon` |
| AC-023 | `loading.tsx` x2, `ProductGridSkeleton`, mock `mock-slow` |
| AC-024 | `app/error.tsx`, mock `mock-error`, `WooError` |
| AC-025 | `app/error.tsx` retry handler |
| AC-026 | `MappingError` in `mappers.ts`, mock `mock-malformed`, `error.tsx` |
| AC-027 | `ProductCard`: fallback to `/mock/placeholder.svg` when `images` is empty; image `alt` is `""` when it is missing or equals `product.name` (placeholder included), otherwise the editor's `alt` is kept |
| AC-028 | Tailwind classes: grid with `min-w-0`, names wrap fully, no clamp (UX-006), `overflow-wrap:anywhere`; checked by e2e at 360 |
| AC-029 | `<html lang="th">`, `generateMetadata` |
| AC-030 | server-only env reads in `getWooClient`, no `NEXT_PUBLIC_` Woo variable, `e2e/secrets.spec.ts` |

## 8. Threat model
Public read-only storefront; no personal data, no authentication, no user input stored or forwarded. New entry points are only the GET routes above.
| question | answer |
|---|---|
| New entry points | `/products/`, `/product-category/{slug}/` (query `page`), redirect, 404 |
| Whose data flows | none per user; mock catalogue is public. No owner id exists, so no IDOR surface |
| Stolen or replayed token | not applicable, no tokens or cookies set |
| Substituted ids | slug and page are the only inputs: slug is looked up by exact match (never interpolated into a path or query string beyond the later Woo client), page is validated by regex before use (denial of service: a huge page number is rejected by `notFound()` before any large work) |
| Must never appear in a response, log or error | Woo keys (AC-030); raw upstream payloads and stack traces (AC-024, AC-026: only product id and field name are logged) |
| Other STRIDE | spoofing, repudiation, elevation: none (no accounts). Tampering: query string only reaches `parsePageParam`. XSS: all text rendered through React escaping; product description HTML is not rendered in this part (P-02, trusted per project decision). External social links use `rel="noopener noreferrer"` |
| New dependency | none beyond the approved stack: `next`, `react`, `react-dom`, `typescript`, `@types/*`, `tailwindcss` with `@tailwindcss/postcss` (and `postcss`, its documented peer), `swiper`, `vitest`, `@playwright/test`. If the owner treats `@tailwindcss/postcss` or `postcss` as separate libraries, that is a NEEDS-PM for the scaffold task |

## 9. Changes after GATE 1
- 2026-12-01 — AC-027 (section 7 row; ProductCard) — owner ruling at GATE 2 fixing UX U-02: card image alt empty when equal to name or missing, so the link name holds the name once — AC-027 rewritten; ProductCard alt rule added to traceability; AC-003 mapper fallback unchanged
- 2026-12-01 — AC-015 — owner ruling "Card image alt" (same as AC-027): image clause said non-empty `alt`, contradicting AC-027 — changed to "its image (`alt` per AC-027)"
