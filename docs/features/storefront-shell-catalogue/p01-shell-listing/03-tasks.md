# Tasks: storefront shell and product listings (P-01)

Greenfield: the repo has only `docs/`, `.agent/`, `.gitignore` (Grepped: it already ignores `node_modules/`, `.next/`, `.env`, `.env.*` with `!.env.example`, `playwright-report/`, `test-results/`). Every file below is new unless marked edit. Notes for the orchestrator:
- Checkpoint command between tasks: `pnpm typecheck && pnpm build` (from T-001). `pnpm test` (Vitest) works from T-001 too, because the script is `vitest run --passWithNoTests`.
- Two kinds of test command: `pnpm vitest run <path>` (pure modules) and `pnpm exec playwright test <path>` (rendered pages; Playwright builds and starts the app itself, see T-003).
- Playwright projects (decided in T-003): `desktop` (Chromium 1280x800, ignores `*.mobile.spec.ts`) and `mobile` (Chromium 360x800, runs only `*.mobile.spec.ts`). Specs that need other widths call `page.setViewportSize`.
- Two small additions to the design, needed by UX-009 and UX-011: `src/components/shell/NavLink.tsx` (client; reads `usePathname()` for the current-page cue, because `Header` is a server component) and the logo link carries `id="site-logo"` (focus target after the announcement bar closes). Both are foundation items.
- Design deviation to confirm at GATE 1: package.json `test` script is `vitest run --passWithNoTests` (design says `vitest run`); needed so the checkpoint works before the first test exists.

## Order
T-001 → T-002 → T-003 → (T-004 ‖ T-005 ‖ T-006 ‖ T-008 ‖ T-009) → T-007 (after T-006) → T-010 (after T-004, T-006) → T-011 → T-012 → T-013 → T-014 → T-015 → T-016 → T-017 → T-018 → T-019 → T-020 → T-021 → (T-022 ‖ T-023)

`src/app/layout.tsx` is edited by T-002, T-011, T-012, T-013 in that order, so those four never run in parallel. `src/components/catalogue/ListingPage.tsx` is edited by T-014, T-015, T-017 in that order.

## Coverage
| design element | where defined | created / edited by |
|---|---|---|
| package.json scripts, tsconfig strict, next.config.ts (`trailingSlash`, redirect `/`, `poweredByHeader:false`) | design 3, 6 | T-001 |
| `.gitignore` "already ignores build output" | design 1, 6 — Grepped, present | none (no change) |
| postcss.config.mjs, Tailwind v4, `@theme` tokens, font (`next/font/google` Noto Sans Thai), `RootLayout` base | design 1, 4; ux 4 | T-002 (new) |
| vitest.config.ts, playwright.config.ts, `.env.example`, host-guard fixture `e2e/fixtures.ts` | design 6 | T-003 (new) |
| `scripts/generate-mock-images.mjs`, `public/mock/placeholder.svg`, `public/mock/products/*.svg`, `src/components/icons.tsx` | design 2, 4 | T-004 (new) |
| `formatMoney` (`src/lib/money.ts`) | design 1, 6 | T-005 (new) |
| `types.ts` (raw + mapped types, `WooError`, `MappingError`), `mappers.ts` | design 2 | T-006 (new) |
| `getPriceDisplay` (`src/lib/pricing.ts`) | design 1, 6 | T-007 (new) |
| `parsePageParam`, `buildPageList` (`src/lib/pagination.ts`) | design 6 | T-008 (new) |
| `src/config/site.ts`, `strings.ts`, `menu.ts` | design 4; ux 6 | T-009 (new) |
| `WooClient` interface, mock fixtures, mock client, `getWooClient` | design 2 | T-010 (new) |
| `Logo`, `IconButton`, `NavLink`, `Header`, skip link, `<main id="main">` | design 4; ux S-01, 5 | T-011 (new + layout edit) |
| `AnnouncementBar`, `src/config/announcements.ts` | design 4; ux S-01, 5 | T-012 (new + layout edit) |
| `Footer`, `src/config/footer.ts` | design 4; ux S-01 | T-013 (new + layout edit) |
| `ListingPage`, `ProductCard`, `PriceView`, `/products/` route + `generateMetadata` | design 3, 4; ux S-02 | T-014 |
| `Pagination` | design 4; ux S-02 | T-015 |
| `/product-category/[slug]/` route | design 3, 4 | T-016 |
| `EmptyState` | design 4; ux S-02 | T-017 |
| `not-found.tsx` (full) | design 4; ux S-03 | T-018 (T-001 creates a bare stub) |
| `loading.tsx` x2, `ProductGridSkeleton` | design 4; ux S-02 | T-019 |
| `error.tsx` retry | design 4; ux 5 | T-020 |
| `MobileMenu` | design 4; ux S-01, 5 | T-021 (new + Header edit) |
| `/` redirect test | design 3 | T-003 (test), T-001 (config) |
| responsive, token contrast, reduced motion checks | ux 7, 8 | T-022 |
| host guard run, secrets canary, clean build/start check | design 6, 8 | T-023 |
| `getProductBySlug`, `listCategories`, `mapCategory` (no P-01 page uses them) | design 2 | T-006 (mapCategory), T-010 (client methods) |

## Details

### T-001 — Scaffold the Next.js project and make typecheck, build and test run
- **complexity**: low
- **ACs covered**: foundation — design 1 (Framework version), 3 (`next.config.ts`), 6 (root files); `needed by: every task`; also starts AC-001 and AC-014
  - AC-001: Given a fresh checkout after `pnpm install`, no environment variables set, when `pnpm build` runs, then `pnpm start`, then `GET /products/`, then the build exits 0 (it includes the TypeScript strict type check), the response is 200, and the page shows mock products. (completed by T-014 and T-023)
  - AC-014: Given the app is running, when `GET /`, then the response is a temporary redirect (307) with `Location: /products/`. (config here, test in T-003)
- **design refs**: section 1 (Framework version, Rendering), section 3 (`next.config.ts`), section 6 (root files), section 8 (New dependency)
- **files touched**:
  - `package.json` (new)
  - `pnpm-lock.yaml` (new, generated)
  - `tsconfig.json` (new, `strict: true`)
  - `next.config.ts` (new: `trailingSlash: true`, `poweredByHeader: false`, `redirects()` returning `/` to `/products/` with `permanent: false`)
  - `src/app/layout.tsx` (new, bare: `<html lang="th"><body>{children}</body></html>`) and `src/app/not-found.tsx` (new, bare stub returning `<h1>404</h1>`, so `next build` has a route to build)
- **depends on**: —
- **Definition of Done**:
  - [ ] `pnpm install` exits 0; dependencies pinned to exact versions: `next`, `react`, `react-dom`, `typescript`, `@types/node`, `@types/react`, `@types/react-dom`, `tailwindcss`, `@tailwindcss/postcss`, `postcss`, `swiper`, `vitest`, `@playwright/test`. Nothing else.
  - [ ] Scripts exist: `dev`, `build` (`next build`), `start` (`next start`), `typecheck` (`tsc --noEmit`), `test` (`vitest run --passWithNoTests`), `e2e` (`playwright test`). No `lint`. `engines.node` is `>=24`.
  - [ ] `pnpm typecheck` exits 0
  - [ ] `pnpm build` exits 0
  - [ ] `pnpm test` exits 0
  - [ ] Test for this task: `pnpm build && (pnpm start -p 3100 & sleep 5; curl -s -o /dev/null -w "%{http_code} %{redirect_url}\n" http://localhost:3100/ ; kill %1)` prints `307 http://localhost:3100/products/`
  - [ ] Dependency audit: `pnpm audit --prod` shows no high or critical advisories, and the report notes, per dependency, the last release date and maintainer (Next.js/Vercel, React/Meta, Tailwind Labs, Swiper, Vitest, Playwright/Microsoft). If `@tailwindcss/postcss` or `postcss` is not acceptable as a separate library → NEEDS-PM (design 8)
- **do not touch**: `docs/`, `.agent/`, `.gitignore`

### T-002 — Wire Tailwind, design tokens and the Thai font into the root layout
- **complexity**: low
- **ACs covered**: foundation — design 1 (Tailwind, Font), design 4 (Tokens, `RootLayout`), ux 4 (token table, Font), ux 7; `needed by: T-011 and every UI task`; also AC-029 (part)
  - AC-029: `/products/?page=2` has `<html lang="th">` and document title `สินค้าทั้งหมด (หน้า 2) | 1577shop` (the `lang` part is here; the title is T-014)
  - UX-013 (part): the font and focus ring style used by every interactive element: 2 px navy outline, 2 px offset (white outline on the navy bar), contrast at least 3:1 against its background
- **design refs**: section 1 (Tailwind, Font), section 4 (Tokens in globals.css, RootLayout)
- **ux refs**: section 4 token table and Font line, section 5 "Keyboard", section 7
- **files touched**:
  - `postcss.config.mjs` (new: `@tailwindcss/postcss` plugin)
  - `src/app/globals.css` (new: `@import "tailwindcss";` and `@theme` with `--color-navy #0B1F45`, `--color-sale #C0281E`, `--color-sky #87CDE0`, `--color-page #F8F9FB`, `--color-border #E5E7EB`, `--color-muted #595F6B`, `--radius-card 16px`, `--radius-pill 9999px`, `--font-sans` bound to the font variable; body 16px / line-height 1.6, headings 1.4; global `:focus-visible` rule = 2px solid navy outline, offset 2px; a `.on-navy` or equivalent rule gives a white outline on the navy bar; `@media (prefers-reduced-motion: reduce)` sets `animation: none` and `transition-duration: 0s` on `*`; `.sr-only` comes from Tailwind)
  - `src/app/layout.tsx` (edit: import `./globals.css`; `next/font/google` `Noto_Sans_Thai_Looped` with subsets `thai`, `latin`, falling back to `Noto_Sans_Thai` if the looped face is not available in the installed Next; `<html lang="th" className={font.variable}>`; body class uses page background and `font-sans`; still renders only `{children}` otherwise)
- **depends on**: T-001
- **Definition of Done**:
  - [ ] `pnpm typecheck` exits 0
  - [ ] `pnpm build` exits 0 with network available (the font is fetched at build time and self-hosted)
  - [ ] Test for this task: `pnpm build && grep -c 'lang="th"' .next/server/app/_not-found.html` prints a number >= 1, and `grep -rl "fonts.googleapis.com\|fonts.gstatic.com" .next/server/app .next/static` prints nothing (no runtime Google request; this protects AC-002)
  - [ ] Token values are exactly those of ux section 4 (any adjustment is at most 3 % lightness and is re-checked in T-022)
- **do not touch**: `next.config.ts`, `package.json` except adding nothing (Tailwind is already installed by T-001)

### T-003 — Add Vitest and Playwright configuration, the host guard and the redirect test
- **complexity**: low
- **ACs covered**: AC-014 (test), AC-002 (guard tool), foundation — design 6 (`vitest.config.ts`, `playwright.config.ts`, `.env.example`, `e2e/fixtures.ts`); `needed by: all tests`
  - AC-014: Given the app is running, when `GET /`, then the response is a temporary redirect (307) with `Location: /products/`.
  - AC-002: Given the app is running in mock mode, when a browser opens `/products/` and `/product-category/skincare/` with Playwright's host guard on, then every request (document, scripts, fonts, images) goes to the app's own host; none goes to any other host, including 1577shop.co.th. (the guard is built here; the test that uses it is T-023)
- **design refs**: section 6 (root files, tests), section 8
- **files touched**:
  - `vitest.config.ts` (new: node environment, `include: ["src/**/*.test.ts"]`)
  - `playwright.config.ts` (new: `webServer` command `pnpm build && pnpm start -p 3100`, url `http://localhost:3100`, `reuseExistingServer: !process.env.CI`, `timeout: 240000`; `baseURL` the same; projects `desktop` = Chromium 1280x800 with `testIgnore: /\.mobile\.spec\.ts/`, and `mobile` = Chromium viewport 360x800 with `hasTouch: true`, `isMobile: true`, `testMatch: /\.mobile\.spec\.ts/`; `testDir: "e2e"`)
  - `.env.example` (new: documents `WOOCOMMERCE_BASE_URL`, `WOOCOMMERCE_CONSUMER_KEY`, `WOOCOMMERCE_CONSUMER_SECRET`, comment "server-only, never prefix with NEXT_PUBLIC_", all values empty)
  - `e2e/fixtures.ts` (new: exports `test` and `expect`; an auto fixture runs `page.route("**/*")`, continues requests whose host equals the app's host, aborts others and records them; in teardown fails the test listing every foreign URL; also exports `hostViolations` helper if useful)
  - `e2e/redirect.spec.ts` (new: AC-014 using `request.get("/", { maxRedirects: 0 })`, expects status 307 and `location` ending `/products/`)
- **depends on**: T-002
- **Definition of Done**:
  - [ ] `pnpm typecheck` exits 0 (tsconfig includes `e2e/` and the two config files)
  - [ ] `pnpm exec playwright install chromium` has been run
  - [ ] `pnpm exec playwright test e2e/redirect.spec.ts --project=desktop` passes
  - [ ] `pnpm test` exits 0
  - [ ] `.env.example` contains no `NEXT_PUBLIC_` name: `! grep -n NEXT_PUBLIC_ .env.example` succeeds
- **do not touch**: `package.json`, `next.config.ts`, anything under `src/`

### T-004 — Generate placeholder images and add the shared icon set
- **complexity**: low
- **ACs covered**: AC-027 (asset), AC-002 (all images local), foundation — design 2 (placeholder images), design 4 (`icons.tsx`); `needed by: T-010, T-011, T-012, T-013, T-014, T-015, T-021`
  - AC-027: A product without images (position 4): its card shows a placeholder image of the same size as other card images, with `alt` equal to the product name.
  - AC-002: every request goes to the app's own host (so no image may be remote).
- **design refs**: section 2 "Placeholder images", section 4 (icons row)
- **ux refs**: S-02 Card ("grey placeholder with a neutral picture icon")
- **files touched**:
  - `scripts/generate-mock-images.mjs` (new: Node, no dependency; writes `public/mock/products/sample-001.svg` … `sample-030.svg`, each a square 600x600 SVG with a soft background and the position number, and `public/mock/placeholder.svg`, a grey square with a neutral picture icon)
  - `public/mock/placeholder.svg` and `public/mock/products/sample-001.svg` … `sample-030.svg` (new, generated and committed)
  - `src/components/icons.tsx` (new: named exports `MenuIcon`, `CloseIcon`, `SearchIcon`, `UserIcon`, `HeartIcon`, `BagIcon`, `PrevIcon`, `NextIcon`, `FacebookIcon`, `LineIcon` (the two social icons), each an inline SVG taking `className`, `aria-hidden="true"`, `currentColor`)
- **depends on**: T-003
- **Definition of Done**:
  - [ ] `pnpm typecheck` exits 0
  - [ ] Test for this task: `node scripts/generate-mock-images.mjs && test "$(ls public/mock/products/*.svg | wc -l)" -eq 30 && test -f public/mock/placeholder.svg` succeeds
  - [ ] Running the script a second time leaves `git status --short public/mock` empty (deterministic output)
  - [ ] `! grep -rEn "https?://" public/mock` except the `http://www.w3.org/2000/svg` namespace: `grep -rEn "https?://" public/mock | grep -v "www.w3.org/2000/svg"` prints nothing
- **do not touch**: `src/app/*`, `package.json`

### T-005 — Implement `formatMoney`
- **complexity**: low
- **ACs covered**: AC-004
  - AC-004: Given amounts as integer minor units with currency THB and 2 decimals, when `formatMoney` is called with 179000, 0, 5, 100 and 123456789, then it returns `฿1,790.00`, `฿0.00`, `฿0.05`, `฿1.00` and `฿1,234,567.89`; given 1790.5 (non-integer), a negative number or a currency other than THB it throws `RangeError`.
- **design refs**: section 1 (Money)
- **files touched**:
  - `src/lib/money.ts` (new: `formatMoney(money: Money): string`; imports the `Money` type from T-006's `types.ts`? No: to stay independent, declare the argument inline as `{ amount: number; currency: string; minorUnit: number }`; rule: `Number.isSafeInteger(amount) && amount >= 0`, `currency === "THB"` and `minorUnit === 2`, otherwise `throw new RangeError(...)`; integer division and remainder, `Intl.NumberFormat("en-US")` only on the integer part; output `฿` + integer part + `.` + two-digit remainder)
  - `src/lib/money.test.ts` (new)
- **depends on**: T-003
- **Definition of Done**:
  - [ ] `pnpm typecheck` exits 0
  - [ ] `pnpm vitest run src/lib/money.test.ts` passes; the test covers the five formatted values of AC-004, and `RangeError` for 1790.5, -1, `NaN`, `Number.MAX_SAFE_INTEGER + 1`, currency `USD` and `minorUnit` 0
  - [ ] No `parseFloat`, `toFixed` or `/ 100` in the file: `! grep -nE "toFixed|parseFloat|/ ?100" src/lib/money.ts`
- **do not touch**: `src/lib/woocommerce/*`

### T-006 — Define the WooCommerce types and the product and category mappers
- **complexity**: high
- **ACs covered**: AC-003, AC-026 (mapper part)
  - AC-003: Given a Store API v1 product JSON where prices are strings of minor units (`"99000"`, `"129000"`), `currency_code` THB, `currency_minor_unit` 2, `on_sale` true, with brands, categories, images, sku and descriptions, when the mapper converts it, then the result has integer minor-unit amounts with currency and minor-unit count, numeric `id`, `slug`, `name`, brand name, category list, images with `id`, `src`, `alt` (empty `alt` becomes the product name), `sku`, descriptions and `inStock`; no amount is a non-integer number.
  - AC-026 (mapper part): Given a product record missing `slug` or with a price that is not a whole-number string (`"99.5"`), when given to the mapper, then the mapper rejects it with an error naming the product id and the field.
- **design refs**: section 2 (all types, mappers paragraph)
- **files touched**:
  - `src/lib/woocommerce/types.ts` (new: exactly the interfaces of design 2 — `StoreApiProduct`, `StoreApiCategory`, `Money`, `Image`, `Brand`, `Category`, `Product`, `ProductPage` — plus `class WooError extends Error` and `class MappingError extends Error`, both setting `this.name`)
  - `src/lib/woocommerce/mappers.ts` (new: `mapProduct(raw: unknown): Product`, `mapCategory(raw: unknown): Category`. Money strings must match `/^\d+$/` and be safe integers, else `throw new MappingError("product <id>: prices.<field>")` with `<field>` one of `price`, `regular_price`, `sale_price`; missing or empty `id`, `slug`, `name`, or missing `prices` also throw `MappingError("product <id>: <field>")` (`<id>` is `unknown` when the id itself is missing); `sale_price` `""` maps to `salePrice: null`; empty image `alt` becomes the product name; `brand` is the first of `brands` or `null`; category `parent` defaults to 0; the error message never contains the record payload)
  - `src/lib/woocommerce/mappers.test.ts` (new)
- **depends on**: T-003
- **Definition of Done**:
  - [ ] `pnpm typecheck` exits 0
  - [ ] `pnpm vitest run src/lib/woocommerce/mappers.test.ts` passes; it covers: the AC-003 example (checks `Number.isInteger` on every amount, alt fallback, brand name, `inStock` from `is_in_stock`); empty `sale_price` gives `null`; missing `slug` rejects with a message containing the product id and `slug`; `"99.5"` rejects with a message containing the id and `prices.price`; missing `prices` rejects (id 9001 case); the error message does not contain the product name
  - [ ] `! grep -nE "parseFloat|Number\(|toFixed" src/lib/woocommerce/mappers.ts` except a `Number.isSafeInteger` check; if a conversion is needed use `parseInt(value, 10)` after the regex test
- **do not touch**: `src/lib/money.ts`, `src/lib/woocommerce/mock/*`

### T-007 — Implement the sale-display rule
- **complexity**: low
- **ACs covered**: AC-005
  - AC-005: Given mapped products, when the sale-display rule runs on: on_sale true, sale 99000, regular 129000; on_sale false; on_sale true with sale equal to regular; on_sale true with no sale price, then the first returns "sale" (sale price plus regular price); the other three return "single" (the current price only); no amount, discount or percentage is calculated.
- **design refs**: section 1 (Sale rule); outline section 3 "Sale display" (sale only when `on_sale` and sale price below regular)
- **files touched**:
  - `src/lib/pricing.ts` (new: `getPriceDisplay(product: Product): { kind: "sale"; sale: Money; regular: Money } | { kind: "single"; price: Money }`; "sale" only when `product.onSale && product.salePrice !== null && product.salePrice.amount < product.regularPrice.amount`; "single" returns `product.price`; no arithmetic on amounts other than that comparison)
  - `src/lib/pricing.test.ts` (new)
- **depends on**: T-006
- **Definition of Done**:
  - [ ] `pnpm typecheck` exits 0
  - [ ] `pnpm vitest run src/lib/pricing.test.ts` passes, covering the four cases of AC-005 and a sale price greater than regular (returns "single")
- **do not touch**: `src/lib/woocommerce/*`

### T-008 — Implement the pagination helpers
- **complexity**: low
- **ACs covered**: AC-020 (parse rule), AC-017 (page list)
  - AC-020: `/products/?page=` is 4, 0, -1, abc, 1.5, `01` or empty (only whole numbers from 1 with no sign or leading zero are valid; no `page` means 1) → the Thai 404 page is shown inside the shell with a link to `/products/`. (this task: the parser; the page behaviour is T-014, T-018)
  - AC-017: `/products/` with 30 products, page 1 is opened → pagination lists pages 1, 2, 3 as links; page 1 is marked current (`aria-current="page"`); a ถัดไป link points to `/products/?page=2`; there is no ก่อนหน้า link. (this task: the page list; the component is T-015)
- **design refs**: section 6 last paragraph (`parsePageParam`, `buildPageList`), section 3 (AC-020 row)
- **files touched**:
  - `src/lib/pagination.ts` (new: `parsePageParam(raw: string | string[] | undefined): number | null` returns 1 for `undefined`, `null` for an array, an empty string or anything not matching `/^[1-9]\d*$/`, and `null` when the number is not a safe integer; `buildPageList(current: number, total: number): (number | "gap")[]` returns all pages when `total <= 7`, else first, last and current plus or minus 1 with `"gap"` between non-adjacent entries)
  - `src/lib/pagination.test.ts` (new)
- **depends on**: T-003
- **Definition of Done**:
  - [ ] `pnpm typecheck` exits 0
  - [ ] `pnpm vitest run src/lib/pagination.test.ts` passes, covering: `undefined` gives 1; `"1"`, `"3"`, `"12"` are returned as numbers; `"0"`, `"-1"`, `"abc"`, `"1.5"`, `"01"`, `""`, `"+2"`, `"99999999999999999999"` and `["1","2"]` give `null`; `buildPageList(1,3)` is `[1,2,3]`; `buildPageList(1,10)`, `(5,10)`, `(10,10)` follow the rule with `"gap"`
- **do not touch**: `src/components/*`

### T-009 — Add site, strings and menu configuration
- **complexity**: low
- **ACs covered**: AC-008 (menu data), AC-029 (suffix), foundation — design 4 (Config), ux 6; `needed by: T-011 to T-021`
  - AC-008 (menu part): the menu in this order and with these targets: หน้าแรก `/`, สินค้าทั้งหมด `/products/`, บำรุงผิว `/product-category/skincare/`, เพื่อสุขภาพ `/product-category/product-health/`, อาหารเสริม `/product-category/healthy/`.
  - AC-029: document title `สินค้าทั้งหมด (หน้า 2) | 1577shop`.
- **design refs**: section 4 (Config, Metadata)
- **ux refs**: section 4 (state copy), section 5, section 6
- **files touched**:
  - `src/config/site.ts` (new: `SITE_NAME = "1577shop"`, `TITLE_SUFFIX = " | 1577shop"`, `PAGE_SIZE = 12`, `pageTitle(h1: string, page: number): string` returning `<h1> | 1577shop` or `<h1> (หน้า N) | 1577shop` when page > 1)
  - `src/config/strings.ts` (new: every Thai string quoted in ux sections 4-6, as one exported `strings` object, and two small functions `countLine(n)` = `{n} รายการ` with thousands comma, and `pageLabel(n)` = `หน้า {n}`. Keys must include: all products `สินค้าทั้งหมด`, retry `ลองอีกครั้ง`, retry pending `กำลังลองอีกครั้ง…`, empty heading `เร็วๆ นี้`, empty message `หมวดหมู่นี้ยังไม่มีสินค้า เราจะเพิ่มสินค้าเร็วๆ นี้`, error heading `โหลดสินค้าไม่สำเร็จ`, error message `ระบบโหลดรายการสินค้าไม่ได้ในตอนนี้ ลองอีกครั้งได้เลย`, 404 heading `ไม่พบหน้าที่ต้องการ`, 404 message `ลิงก์อาจไม่ถูกต้องหรือหน้านี้ถูกย้ายแล้ว`, loading `กำลังโหลดสินค้า`, skip link `ข้ามไปที่เนื้อหาหลัก`, menu open `เมนู`, menu close `ปิดเมนู`, bar `ข้อความก่อนหน้า` / `ข้อความถัดไป` / `ปิดประกาศ`, icons `ค้นหา` / `บัญชีของฉัน` / `รายการโปรด` / `ตะกร้าสินค้า`, pagination `ก่อนหน้า` / `ถัดไป` / nav label `เลือกหน้า`, price words `ราคาลดเหลือ` / `ราคาปกติ`)
  - `src/config/menu.ts` (new: `menuItems` array of `{ label, href }` in the AC-008 order)
  - `src/config/menu.test.ts` (new)
- **depends on**: T-003
- **Definition of Done**:
  - [ ] `pnpm typecheck` exits 0
  - [ ] `pnpm vitest run src/config/menu.test.ts` passes: five items, exact labels, exact hrefs, exact order; `pageTitle("สินค้าทั้งหมด", 2)` equals `สินค้าทั้งหมด (หน้า 2) | 1577shop` and `pageTitle("สินค้าทั้งหมด", 1)` equals `สินค้าทั้งหมด | 1577shop`; `countLine(30)` equals `30 รายการ` and `countLine(1234)` equals `1,234 รายการ`
  - [ ] None of the banned words appears: `! grep -nE "ทำการ|มีความ|ได้รับการ|ท่าน" src/config/strings.ts`
- **do not touch**: `src/config/announcements.ts`, `src/config/footer.ts` (created by T-012, T-013)

### T-010 — Create the WooClient seam, the mock catalogue and `getWooClient`
- **complexity**: low
- **ACs covered**: AC-001 (mock default), AC-015 (data), AC-019 (data), AC-022, AC-023, AC-024, AC-026 (data sources of the states), AC-030 (server-only reads)
  - AC-001: Given a fresh checkout after `pnpm install`, no environment variables set, when `pnpm build` runs, then `pnpm start`, then `GET /products/`, then the build exits 0, the response is 200, and the page shows mock products.
  - AC-015 data: the mock catalogue has 30 products, each in exactly one real category, in fixed order across `/products/`: 1-15 `skincare` (บำรุงผิว), 16-20 `product-health` (เพื่อสุขภาพ), 21-30 `healthy` (อาหารเสริม). Position 1: not on sale, price ฿1,790.00. Position 2: on sale, regular ฿1,290.00, sale ฿990.00. Position 3: product name of 120 characters. Position 4: no images.
  - AC-022: `/product-category/coming-soon/` (category exists, 0 products).
  - AC-023: `/product-category/mock-slow/` responds after about 1.5 s.
  - AC-024: `/product-category/mock-error/` (data source fails).
  - AC-026: `/product-category/mock-malformed/` returns one product record missing its prices.
  - AC-030: with `WOOCOMMERCE_CONSUMER_KEY=ck_canary` and `WOOCOMMERCE_CONSUMER_SECRET=cs_canary` set during build and start, the strings appear in no file under `.next/static` and in no HTML response (so `getWooClient` must read env on the server only and never reference the keys).
- **design refs**: section 2 (WooClient, Mock), section 1 (Client selection, Test hooks for states)
- **files touched**:
  - `src/lib/woocommerce/client.ts` (new: the `WooClient` interface exactly as design 2)
  - `src/lib/woocommerce/mock/fixtures.ts` (new: generates the 30 raw `StoreApiProduct` records per the design: `id = 100 + position`, `slug = sample-<nnn>`, categories by range (skincare id 21, product-health id 22, healthy id 23), position 1 regular `"179000"` price `"179000"` not on sale, position 2 regular `"129000"` sale `"99000"` price `"99000"` on_sale true, position 3 a 120-character Thai name, position 4 `images: []`, from position 5 deterministic prices with every third product on sale (price strings are minor-unit strings, `sale_price` `""` when not on sale), THB, `currency_minor_unit` 2, images `/mock/products/sample-<nnn>.svg` with `alt` `""`; mock categories as raw `StoreApiCategory`: skincare 21, product-health 22, healthy 23, `coming-soon` 24, `mock-slow` 25, `mock-error` 26, `mock-malformed` 27, where the name of each `mock-*` and `coming-soon` category equals its slug; and the malformed raw record id 9001 with no `prices`)
  - `src/lib/woocommerce/mock/client.ts` (new: `createMockClient(): WooClient`; every product passes through `mapProduct`, every category through `mapCategory`; `listProducts` filters by `categorySlug`, slices by `page` and `perPage`, sets `total` and `totalPages = ceil(total / perPage)`; `mock-slow` waits 1500 ms then returns the first 3 skincare products; `mock-error` throws `new WooError("mock upstream failure")`; `mock-malformed` maps record 9001 so `MappingError` is thrown; `coming-soon` returns `{ products: [], total: 0, totalPages: 0 }`; `getCategoryBySlug` returns the category for the seven slugs, else `null`; `getProductBySlug` returns the product or `null`; `listCategories` returns only ids 21-23)
  - `src/lib/woocommerce/index.ts` (new: `getWooClient(): WooClient`; if `process.env.WOOCOMMERCE_BASE_URL` is set it throws `new Error("real WooCommerce client not implemented")`, else returns the mock; imports `server-only`? NOT allowed (new dependency): instead start the file with a comment and never import it from a client component)
  - `src/lib/woocommerce/mock/client.test.ts` (new)
- **depends on**: T-004, T-006
- **Definition of Done**:
  - [ ] `pnpm typecheck` exits 0
  - [ ] `pnpm vitest run src/lib/woocommerce/mock/client.test.ts` passes, covering: `listProducts({page:1, perPage:12})` returns positions 1-12 in order with `total` 30 and `totalPages` 3; page 3 has 6 products; `product-health` returns 5 products (ids 116-120) and `totalPages` 1; position 1 price amount 179000 and not on sale; position 2 `price` 99000, `regularPrice` 129000; position 3 name length 120; position 4 `images` empty; `coming-soon` returns `{products:[],total:0,totalPages:0}`; `mock-error` rejects with `WooError`; `mock-malformed` rejects with `MappingError` whose message contains `9001`; `mock-slow` with `vi.useFakeTimers()` does not resolve before 1500 ms and resolves after; `getCategoryBySlug("nope")` is `null`; `getWooClient()` returns a client when `WOOCOMMERCE_BASE_URL` is unset and throws `real WooCommerce client not implemented` when it is set
  - [ ] No external URL in the fixtures: `! grep -rnE "https?://" src/lib/woocommerce/mock`
  - [ ] `! grep -rn "NEXT_PUBLIC_" src`
- **do not touch**: `src/lib/woocommerce/types.ts`, `src/lib/woocommerce/mappers.ts`

### T-011 — Build the header (desktop), skip link and main landmark
- **complexity**: low
- **ACs covered**: AC-008, AC-012, UX-010, UX-013 (UX-009 is asserted in T-016 and T-021; its markup is built here)
  - AC-008: Given viewport 1280 px wide, when any page is opened, then the header shows the logo (link to `/`), the menu in this order and with these targets: หน้าแรก `/`, สินค้าทั้งหมด `/products/`, บำรุงผิว `/product-category/skincare/`, เพื่อสุขภาพ `/product-category/product-health/`, อาหารเสริม `/product-category/healthy/`; four icon controls named ค้นหา, บัญชีของฉัน, รายการโปรด, ตะกร้าสินค้า; the wishlist and cart controls show badge `0`; the hamburger control is not visible. (the hamburger itself is added by T-021; until then it does not exist, which satisfies "not visible")
  - AC-012: Given any page, when the visitor activates the search, account, wishlist or cart control, then nothing happens: the URL and visible content stay the same, no dialog or drawer opens, and the control has `aria-disabled="true"`.
  - UX-009: Given `/products/` at 1280 px, then `/product-category/healthy/`, when the menu is read, then only the link of the current route has `aria-current="page"` and an underline.
  - UX-010: Given any page, keyboard only, when Tab reaches an inert icon and the visitor presses Enter and Space, then the icon is focusable with a visible focus ring, and nothing changes (URL, DOM, focus); the control's computed `cursor` is `default`.
  - UX-013: Given any page just loaded, when the visitor presses Tab once, then Enter, then focus is on the skip link, visible; Enter moves focus into `#main`; every interactive element shows a focus outline of at least 2 px with at least 3:1 contrast against its background.
- **design refs**: section 4 (`RootLayout`, `Header`, `IconButton`, `Logo`)
- **ux refs**: S-01, section 5 ("Inert controls", "Current page cue", "Skip link", "Keyboard")
- **files touched**:
  - `src/components/shell/Logo.tsx` (new: `next/link` to `/`, text wordmark `1577shop`, `id="site-logo"`)
  - `src/components/shell/IconButton.tsx` (new: `<button type="button" aria-disabled="true">` with accessible name = `label`, no handlers, `cursor-default`, 44x44 below `lg`, optional `badge` rendered `aria-hidden` in a sky circle with navy text, top-right)
  - `src/components/shell/NavLink.tsx` (new, client: `next/link` that adds `aria-current="page"` and `underline` when `usePathname()` equals `href` (compare with trailing slash as is); used by Header now and by MobileMenu in T-021)
  - `src/components/shell/Header.tsx` (new, server: white, bottom border, not sticky; logo left, `menuItems` through `NavLink` centred in a `<nav>` visible from `lg`, four `IconButton`s right (labels from `strings`, icons from `icons.tsx`, badge `0` on wishlist and cart))
  - `src/app/layout.tsx` (edit: add a skip link as first body child, `href="#main"`, text `strings` skip link, visually hidden until focused; render `<Header />`; wrap `{children}` in `<main id="main" tabIndex={-1}>`)
  - `e2e/shell-header.spec.ts` (new)
- **depends on**: T-003, T-004, T-009
- **Definition of Done**:
  - [ ] `pnpm typecheck` exits 0
  - [ ] `pnpm exec playwright test e2e/shell-header.spec.ts --project=desktop` passes; it opens `/nothing/` (the bare 404 stub inside the shell; no listing route exists yet) at 1280 and covers AC-008 (logo href `/`, five links in order with hrefs, four named buttons, badges `0`), AC-012 (click, Enter and Space on each icon leave URL and body HTML unchanged, `aria-disabled="true"`), UX-010 (computed `cursor` is `default`), UX-013 (first Tab focuses the skip link, Enter moves focus into `#main`, outline width >= 2 px). The current-page cue of UX-009 is asserted in T-016 and T-021, once the routes exist
  - [ ] `pnpm build` exits 0
- **do not touch**: `src/components/shell/MobileMenu.tsx`, `src/config/*`, `src/lib/*`

### T-012 — Build the announcement bar
- **complexity**: low
- **ACs covered**: AC-006, AC-007, UX-011
  - AC-006: Given any page, announcement bar showing slide 1 of 3, when the visitor activates the "next" control of the bar, then slide 2 is visible and slide 1 is not.
  - AC-007: Given any page with the announcement bar visible, when the visitor activates its close control, then the bar is removed from the page; a full page reload shows it again (the choice is not stored).
  - UX-011: Given the bar on slide 3; then the bar is closed with the keyboard, when the visitor activates next; later activates ปิดประกาศ, then slide 1 is shown; after closing, focus is on the logo link; all three bar controls are at least 44x44 px at 360 px.
- **design refs**: section 1 (Announcement slider), section 4 (`AnnouncementBar`)
- **ux refs**: S-01 layout (bar), section 5 ("Announcement bar", "Keyboard")
- **files touched**:
  - `src/config/announcements.ts` (new: three neutral Thai placeholder texts: welcome, health and beauty products, cash on delivery available (use the glossary term ชำระเงินปลายทาง))
  - `src/components/shell/AnnouncementBar.tsx` (new, client: Swiper React `loop`, no autoplay, no Swiper navigation module; own buttons named ข้อความก่อนหน้า, ข้อความถัดไป, ปิดประกาศ calling `swiper.slidePrev()`, `slideNext()` and setting `dismissed`; text region `aria-live="polite"`; import `swiper/css`; navy background, 36-44 px min height, text wraps at most 2 lines at 360 px; controls at least 44x44 below `lg`; on close, focus moves to `document.getElementById("site-logo")`; `dismissed` is plain `useState`, never persisted, and nothing is written to `localStorage` or cookies)
  - `src/app/layout.tsx` (edit: render `<AnnouncementBar slides={announcements} />` above `<Header />`)
  - `e2e/shell-bar.spec.ts` (new)
  - `e2e/shell-bar.mobile.spec.ts` (new: only the 44x44 target-size check of UX-011 at 360 px)
- **depends on**: T-011
- **Definition of Done**:
  - [ ] `pnpm typecheck` exits 0
  - [ ] `pnpm exec playwright test e2e/shell-bar.spec.ts --project=desktop` passes: next shows slide 2 and hides slide 1 (use the active slide's `aria-hidden`/visibility, not a pixel check); from slide 3, next shows slide 1; previous from slide 1 shows slide 3; close removes the bar; after reload the bar is back; `localStorage.length` and `document.cookie` are empty after closing; focus is on `#site-logo` after closing by keyboard
  - [ ] `pnpm exec playwright test e2e/shell-bar.mobile.spec.ts --project=mobile` passes (three controls at least 44x44)
- **do not touch**: `src/components/shell/Header.tsx`, `src/config/footer.ts`

### T-013 — Build the footer
- **complexity**: low
- **ACs covered**: AC-013
  - AC-013: Given any page, when the visitor scrolls to the footer, then it shows the company name, address, contact number, email, two social links (open in a new tab with `rel="noopener noreferrer"`), the links ข้อกำหนดและเงื่อนไข (`/terms-and-conditions/`), นโยบายความเป็นส่วนตัว (`/privacy/information`) and การจัดส่ง (`/delivery/`), and a copyright line, all from placeholder configuration; it contains no form, text input or checkbox.
- **design refs**: section 4 (`Footer`, Config `footer.ts`)
- **ux refs**: S-01 footer layout
- **files touched**:
  - `src/config/footer.ts` (new: placeholder company name, address, phone, email on `example.com`, two social links on reserved example domains (`https://example.com/...`), three legal links with the fixed labels and hrefs of AC-013, copyright line)
  - `src/components/shell/Footer.tsx` (new, server: white, top border; mobile one column in the ux order: name and address, phone and email, social links, legal links, copyright; desktop company block left, legal and social right, copyright full width underneath; social links `target="_blank" rel="noopener noreferrer"` with accessible names; legal link text in navy, copyright in muted text; no `<form>`, `<input>`, checkbox)
  - `src/app/layout.tsx` (edit: render `<Footer />` after `<main>`)
  - `e2e/shell-footer.spec.ts` (new)
- **depends on**: T-012, T-004
- **Definition of Done**:
  - [ ] `pnpm typecheck` exits 0
  - [ ] `pnpm exec playwright test e2e/shell-footer.spec.ts --project=desktop` passes: footer shows the company name, address, phone, email, copyright; exactly two social links with `target="_blank"` and `rel` containing `noopener` and `noreferrer`; three legal links with the exact labels and hrefs; `footer form, footer input, footer textarea, footer select` count is 0
  - [ ] `! grep -rniE "1577shop\.co\.th" src/config` (no real domain in placeholders)
- **do not touch**: `src/components/shell/Header.tsx`, `src/components/shell/AnnouncementBar.tsx`

### T-014 — Build the `/products/` listing with product cards
- **complexity**: low
- **ACs covered**: AC-001, AC-015, AC-016, AC-027, AC-029, UX-001, UX-007
  - AC-001: (see T-001) build exits 0, `GET /products/` is 200 and shows mock products, no env vars set.
  - AC-015: Given the mock catalogue, when `/products/` is opened, then heading `สินค้าทั้งหมด` and exactly 12 product cards, positions 1-12 in order; each card shows its image (non-empty `alt`), its name and its price, and links to `/product/{slug}/`; position 1 shows `฿1,790.00` once and no struck-through price.
  - AC-016: Given the mock catalogue, when `/products/` is opened, then the card of position 2 shows `฿990.00` in the sale colour and `฿1,290.00` struck through (computed `text-decoration-line: line-through`).
  - AC-027: Given a product without images (position 4), then its card shows a placeholder image of the same size as other card images, with `alt` equal to the product name.
  - AC-029: `/products/?page=2` has `<html lang="th">` and document title `สินค้าทั้งหมด (หน้า 2) | 1577shop`.
  - UX-001: Given `/products/` page 1, when the links on the page are counted inside `<main>`, then each card contributes exactly one link, and that link's accessible name contains the product name and its price.
  - UX-007: Given the card of position 2, when the accessibility tree is read, then the text `ราคาลดเหลือ` precedes `฿990.00` and `ราคาปกติ` precedes `฿1,290.00`.
- **design refs**: section 3 (Page flow steps 1-4 and 5 without pagination, route table), section 4 (`ListingPage`, `ProductCard`, `PriceView`, Metadata, Routing)
- **ux refs**: S-02 (Hierarchy, Layout pattern, Card), section 6 (Money, Sale price accessible text)
- **files touched**:
  - `src/components/catalogue/PriceView.tsx` (new: uses `getPriceDisplay` and `formatMoney`; "sale": visually hidden `ราคาลดเหลือ`, sale price with class `text-sale` semibold, then hidden `ราคาปกติ` and `<del>` regular price in muted text; "single": price in navy)
  - `src/components/catalogue/ProductCard.tsx` (new: the whole card is one `next/link` to `/product/{slug}/`; white, `--radius-card`, 1:1 image area with `<img>` (`width`, `height`, `loading="lazy"`, object-cover) from `images[0]` or `/mock/placeholder.svg` with `alt` = product name when there are none; name wraps fully with `overflow-wrap:anywhere`, 14 px mobile / 16 px desktop; `PriceView` at the card bottom; cards in a row share height; hover darker border on desktop only; image `alt` is the mapped alt, never empty)
  - `src/components/catalogue/ListingPage.tsx` (new, async server component taking `{ title, categorySlug?, rawPage }`: page flow of design 3 — `parsePageParam(rawPage)` null → `notFound()`; if `categorySlug`, `getCategoryBySlug` null → `notFound()`; `getWooClient().listProducts({categorySlug, page, perPage: PAGE_SIZE})`; `total === 0` → leave the empty branch as a clearly marked placeholder (`// T-017`) that still renders nothing but the h1; `page > totalPages` when total > 0 → `notFound()`, `total === 0` and page > 1 → `notFound()`; renders `<h1>`, count line `countLine(total)` in muted text, and the grid: 2 columns below 768 px, 3 at 768-1023, 4 from 1024, gap 12 px / 24 px, page padding 16 px / 32 px, `max-w-[1280px]`, `min-w-0` on cells)
  - `src/app/products/page.tsx` (new: `generateMetadata({searchParams})` returns `{ title: pageTitle("สินค้าทั้งหมด", page) }` with `page` from `parsePageParam` (1 if null); the page awaits `searchParams` and renders `<ListingPage title={strings.allProducts} rawPage={sp.page} />`; `export const dynamic = "force-dynamic"`)
  - `e2e/listing-cards.spec.ts` (new)
- **depends on**: T-004, T-005, T-007, T-008, T-009, T-010, T-011
- **Definition of Done**:
  - [ ] `pnpm typecheck` exits 0 and `pnpm build` exits 0 with no env vars set
  - [ ] `pnpm exec playwright test e2e/listing-cards.spec.ts --project=desktop` passes: status 200; h1 `สินค้าทั้งหมด`; exactly 12 `main` product links in mock order (hrefs `/product/sample-001/` to `/product/sample-012/`); each card image has a non-empty `alt`; position 1 text contains `฿1,790.00` once and has no `del`; position 2 sale element has the sale colour (`rgb(192, 40, 30)`) and `del` containing `฿1,290.00` with computed `text-decoration-line: line-through`; position 4 image `src` ends `/mock/placeholder.svg` and its `alt` equals its name and its box size equals another card's image box; UX-001 link count and accessible name; UX-007 hidden words precede the prices; `/products/?page=2` has `lang="th"` and the exact title of AC-029
  - [ ] `pnpm test` exits 0
- **do not touch**: `src/components/catalogue/Pagination.tsx`, `EmptyState.tsx`, `src/app/product-category/*`

### T-015 — Add pagination to the listing
- **complexity**: low
- **ACs covered**: AC-017, AC-018, UX-003
  - AC-017: Given `/products/` with 30 products, when page 1 is opened, then pagination lists pages 1, 2, 3 as links; page 1 is marked current (`aria-current="page"`); a ถัดไป link points to `/products/?page=2`; there is no ก่อนหน้า link.
  - AC-018: Given `/products/` page 1, when the visitor activates ถัดไป, then the URL is `/products/?page=2`, cards for positions 13-24 are shown in order, page 2 is current, and ก่อนหน้า links to `/products/` (no query).
  - UX-003: Given `/products/` page 1 scrolled to the pagination, when the visitor activates ถัดไป or a page number, then the new page loads with `window.scrollY` 0 and the h1 inside the viewport; page 3 is reachable from page 1 in 1 click.
- **design refs**: section 4 (`Pagination`, Routing), section 6 (`buildPageList`)
- **ux refs**: S-02 Pagination, section 6 (Pagination names)
- **files touched**:
  - `src/components/catalogue/Pagination.tsx` (new: props `basePath`, `page`, `totalPages`; renders nothing when `totalPages <= 1`; `<nav aria-label="เลือกหน้า">`; page links via `next/link`, name `หน้า N`, href `basePath` for page 1 and `basePath?page=N` for N > 1; current page `aria-current="page"`, filled navy circle, white bold number; ก่อนหน้า absent on page 1, ถัดไป absent on the last page; each link at least 44x44 below `lg`; `"gap"` rendered as a non-link `…`)
  - `src/components/catalogue/ListingPage.tsx` (edit: render `<Pagination>` below the grid, centred, with `basePath` = `/products/` or `/product-category/<slug>/`; add a `basePath` prop)
  - `src/app/products/page.tsx` (edit: pass `basePath="/products/"`)
  - `e2e/listing-pagination.spec.ts` (new)
- **depends on**: T-014
- **Definition of Done**:
  - [ ] `pnpm typecheck` exits 0
  - [ ] `pnpm exec playwright test e2e/listing-pagination.spec.ts --project=desktop` passes: on page 1 the nav has links named `หน้า 1`, `หน้า 2`, `หน้า 3`, `หน้า 1` has `aria-current="page"`, ถัดไป href is `/products/?page=2`, no ก่อนหน้า; clicking ถัดไป gives URL `/products/?page=2`, cards `sample-013` to `sample-024` in order, `หน้า 2` current, ก่อนหน้า href `/products/`; clicking `หน้า 3` from page 1 shows 6 cards; after clicking ถัดไป with the page scrolled down, `window.scrollY` is 0 and the h1 is in the viewport; page 3 has no ถัดไป
- **do not touch**: `src/lib/pagination.ts`, `src/components/catalogue/PriceView.tsx`

### T-016 — Add the category listing route
- **complexity**: low
- **ACs covered**: AC-019, AC-011 (route half), UX-002 (desktop half), UX-009 (category case)
  - AC-019: Given the mock catalogue, when `/product-category/product-health/` is opened, then heading `เพื่อสุขภาพ`, exactly 5 cards (positions 16-20), and no pagination controls.
  - UX-002 (desktop half): from `/products/` at 1280 px, going to `/product-category/skincare/` using the menu takes 1 click.
- **design refs**: section 3 (route table, Page flow step 2), section 4 (routes, Metadata)
- **files touched**:
  - `src/app/product-category/[slug]/page.tsx` (new: awaits `params` and `searchParams`; `generateMetadata` uses the category name (via `getCategoryBySlug`, fallback to `strings` 404 title when null) and `pageTitle`; renders `<ListingPage title={category.name} categorySlug={slug} basePath={"/product-category/" + slug + "/"} rawPage={sp.page} />`; `dynamic = "force-dynamic"`)
  - `src/components/catalogue/ListingPage.tsx` (edit: when `categorySlug` is given, the `<h1>` is the category name returned by `getCategoryBySlug`, not the `title` prop; keep `title` for `/products/`)
  - `e2e/listing-category.spec.ts` (new)
- **depends on**: T-015
- **Definition of Done**:
  - [ ] `pnpm typecheck` exits 0
  - [ ] `pnpm exec playwright test e2e/listing-category.spec.ts --project=desktop` passes: `/product-category/product-health/` has h1 `เพื่อสุขภาพ`, exactly 5 card links `sample-016` to `sample-020`, and `nav[aria-label="เลือกหน้า"]` count 0; `/product-category/skincare/` shows 12 cards and a 2-page nav; at 1280 px a click on the บำรุงผิว header link from `/products/` lands on `/product-category/skincare/` (1 click); on `/product-category/healthy/` only the อาหารเสริม menu link has `aria-current="page"`
- **do not touch**: `src/app/products/*`, `src/components/catalogue/Pagination.tsx`

### T-017 — Add the empty state
- **complexity**: low
- **ACs covered**: AC-022
  - AC-022: Given `/product-category/coming-soon/` (category exists, 0 products), then heading `เร็วๆ นี้`, a Thai message saying the category has no products yet, and a link labelled สินค้าทั้งหมด to `/products/`; no product cards, no pagination.
- **design refs**: section 3 (AC-022 row, Page flow step 4), section 4 (`EmptyState`)
- **ux refs**: S-02 States "empty"
- **files touched**:
  - `src/components/catalogue/EmptyState.tsx` (new: props `title`, `message`, `linkLabel`, `href`; centred block, `<h1>` title, message paragraph, navy pill link; no `role="alert"`)
  - `src/components/catalogue/ListingPage.tsx` (edit: replace the `// T-017` placeholder: category found, `total === 0` and page 1 → render `EmptyState` with the strings of T-009 and href `/products/`, and return before the grid, count line and pagination)
  - `e2e/states-empty.spec.ts` (new)
- **depends on**: T-016
- **Definition of Done**:
  - [ ] `pnpm typecheck` exits 0
  - [ ] `pnpm exec playwright test e2e/states-empty.spec.ts --project=desktop` passes: on `/product-category/coming-soon/` the h1 is `เร็วๆ นี้`, the message text `หมวดหมู่นี้ยังไม่มีสินค้า` is visible, a link named `สินค้าทั้งหมด` has href `/products/`, no product card links (`main a[href^="/product/"]` count 0), no pagination nav
- **do not touch**: `src/components/catalogue/Pagination.tsx`, `src/app/*`

### T-018 — Build the Thai 404 page and test the invalid-URL cases
- **complexity**: low
- **ACs covered**: AC-020, AC-021
  - AC-020: Given `/products/?page=` is 4, 0, -1, abc, 1.5, `01` or empty (only whole numbers from 1 with no sign or leading zero are valid; no `page` means 1), then the Thai 404 page is shown inside the shell with a link to `/products/`.
  - AC-021: Given a URL with no matching resource: `/product-category/nope/`, `/product/sample-001/` (until P-02), `/terms-and-conditions/`, `/nothing/`, then the same Thai 404 page inside the shell, with Next's automatic `<meta name="robots" content="noindex">`; the shell (announcement bar, header, footer) is present.
- **design refs**: section 3 (AC-020, AC-021 rows, route table), section 4 (404)
- **ux refs**: S-03
- **files touched**:
  - `src/app/not-found.tsx` (edit the T-001 stub: centred block, `<h1>` `ไม่พบหน้าที่ต้องการ` in navy, message `ลิงก์อาจไม่ถูกต้องหรือหน้านี้ถูกย้ายแล้ว`, navy pill link `สินค้าทั้งหมด` to `/products/`; min-height so the footer is not pulled up; text from `strings`)
  - `e2e/states-notfound.spec.ts` (new)
- **depends on**: T-013, T-017
- **Definition of Done**:
  - [ ] `pnpm typecheck` exits 0
  - [ ] `pnpm exec playwright test e2e/states-notfound.spec.ts --project=desktop` passes: for `/products/?page=` with `4`, `0`, `-1`, `abc`, `1.5`, `01`, and empty (`/products/?page=`) and `/products/?page=1&page=2` the h1 is `ไม่พบหน้าที่ต้องการ`, the link `สินค้าทั้งหมด` has href `/products/`, and the header, footer and announcement bar are present; for `/product-category/nope/`, `/product/sample-001/`, `/terms-and-conditions/`, `/privacy/information`, `/delivery/`, `/nothing/` the same, plus `meta[name="robots"][content*="noindex"]` exists; `/products/?page=3` still renders cards (valid)
- **do not touch**: `src/components/catalogue/*`

### T-019 — Add the loading skeletons
- **complexity**: low
- **ACs covered**: AC-023
  - AC-023: Given `/product-category/mock-slow/` while the data source is still responding, then the shell plus a skeleton of 12 card-shaped placeholders (container `aria-busy="true"`) is visible before the data arrives; when it arrives the skeleton is replaced by product cards and none remains.
- **design refs**: section 3 (AC-023 row), section 4 (`ProductGridSkeleton`, routes, loading state)
- **ux refs**: S-02 States "loading", section 5 "Loading"
- **files touched**:
  - `src/components/catalogue/ProductGridSkeleton.tsx` (new: an h1 placeholder bar, then a container `aria-busy="true"` using the same grid classes as `ListingPage` with 12 card-shaped grey blocks (`data-testid="skeleton-card"`), slow pulse via Tailwind `animate-pulse` (already disabled under reduced motion by T-002); a `role="status"` element with visually hidden text `กำลังโหลดสินค้า`)
  - `src/app/products/loading.tsx` (new: renders `ProductGridSkeleton`)
  - `src/app/product-category/[slug]/loading.tsx` (new: renders `ProductGridSkeleton`)
  - `e2e/states-loading.spec.ts` (new)
- **depends on**: T-016
- **Definition of Done**:
  - [ ] `pnpm typecheck` exits 0
  - [ ] `pnpm exec playwright test e2e/states-loading.spec.ts --project=desktop` passes: navigating to `/product-category/mock-slow/` without waiting (`waitUntil: "commit"`) finds a `[aria-busy="true"]` container with 12 `skeleton-card` elements and the header; after the cards appear (3 card links) the skeleton count is 0 and no `[aria-busy="true"]` remains
- **do not touch**: `src/components/catalogue/ListingPage.tsx`

### T-020 — Add the error state with retry
- **complexity**: high
- **ACs covered**: AC-024, AC-025, AC-026 (page part), UX-012
  - AC-024: Given `/product-category/mock-error/` (data source fails), then inside the shell: a Thai error message and a button ลองอีกครั้ง; no stack trace, no internal error text, no partial product grid.
  - AC-025: Given the error state of AC-024 is shown, when the visitor activates ลองอีกครั้ง, then a new request for the page is sent to the server; because the source still fails, the error state is shown again and the button works again.
  - AC-026: Given `/product-category/mock-malformed/`, and a product record missing `slug` or with a price that is not a whole-number string (`"99.5"`), given to the mapper, then the mapper rejects it with an error naming the product id and the field; the page shows the same error state as AC-024; the server log has a line with the product id and the field name, and the page shows no part of the record.
  - UX-012: Given the error state of `/product-category/mock-error/`, when ลองอีกครั้ง is activated, then during the request the label is `กำลังลองอีกครั้ง…` and a second activation sends no second request; the error block has `role="alert"` and the label returns to `ลองอีกครั้ง` when the error shows again.
- **design refs**: section 3 (AC-024..026 rows), section 4 (error boundary row)
- **ux refs**: S-02 States "error", section 5 ("Feedback", "Retry button")
- **files touched**:
  - `src/app/error.tsx` (new, client: props `error`, `reset`; block with `role="alert"`, `<h1>` `โหลดสินค้าไม่สำเร็จ`, the message, navy pill button `ลองอีกครั้ง`; click handler `startTransition(() => { router.refresh(); reset(); })` with `useTransition` pending state: label `กำลังลองอีกครั้ง…`, `aria-disabled="true"`, further activations ignored; never renders `error.message` or `error.stack`)
  - `e2e/states-error.spec.ts` (new)
- **depends on**: T-016
- **Definition of Done**:
  - [ ] `pnpm typecheck` exits 0
  - [ ] `pnpm exec playwright test e2e/states-error.spec.ts --project=desktop` passes: `/product-category/mock-error/` and `/product-category/mock-malformed/` both show the h1 `โหลดสินค้าไม่สำเร็จ`, a button named `ลองอีกครั้ง`, the header and footer, no `skeleton`/product card links, and the page text contains none of `mock upstream failure`, `9001`, `prices`, `WooError`, `MappingError`, `at ` stack lines; clicking the button sends a new document/RSC request to the page URL (count `page.on("request")` before and after), the error block is shown again and the button is usable again; during the request the label is `กำลังลองอีกครั้ง…` (slow the request with `page.route` delay) and a second click adds no second request; the block has `role="alert"`
  - [ ] Server log check for AC-026: `pnpm build && (pnpm start -p 3101 > .next/server.log 2>&1 & sleep 5; curl -s -o /dev/null http://localhost:3101/product-category/mock-malformed/; sleep 1; kill %1); grep -E "9001.*prices|prices.*9001" .next/server.log` prints a line, and `grep -c "prices\":" .next/server.log` prints 0 (the log holds the id and field name, not a record payload)
- **do not touch**: `src/lib/woocommerce/*`, `src/components/catalogue/ListingPage.tsx`

### T-021 — Add the mobile menu
- **complexity**: low
- **ACs covered**: AC-009, AC-010, AC-011, UX-002 (mobile half), UX-008, UX-009 (mobile half)
  - AC-009: Given viewport 360 px wide, when the visitor activates the hamburger control (named เมนู), then the five menu links appear in the order of AC-008, and the control reports `aria-expanded="true"`; before activation the menu links are not visible.
  - AC-010: Given the mobile menu is open, when the visitor activates its close control (named ปิดเมนู), then the menu links are hidden, `aria-expanded` is `false`, and keyboard focus is on the hamburger control.
  - AC-011: Given the mobile menu is open on `/products/`, when the visitor selects บำรุงผิว, then the URL becomes `/product-category/skincare/`, the page shows that category, and the menu is closed.
  - UX-002: a 360 px viewport on `/products/` → going to `/product-category/skincare/` using the menu takes 2 taps (hamburger, link).
  - UX-008: Given the mobile menu is open, when the visitor presses Esc; and separately measures the link rows, then Esc closes the menu and focus is on the hamburger; every link row is at least 48 px high; the document does not scroll while the menu is open.
  - UX-009 (mobile half): on 360 px, inside the open menu only the link of the current route has `aria-current="page"` and an underline.
  - UX-015 (menu part): with `prefers-reduced-motion: reduce` the menu animates nothing (computed `animation-name` is `none`, transition duration 0).
- **design refs**: section 4 (`MobileMenu`)
- **ux refs**: S-01 (mobile menu panel), section 5 ("Mobile menu")
- **files touched**:
  - `src/components/shell/MobileMenu.tsx` (new, client: hamburger button (`MenuIcon`, name `เมนู`, `aria-expanded`, `aria-controls`), hidden from `lg` (`lg:hidden`); panel below the header, full width, white, over content (absolute under the header); five `NavLink`s each row at least 48 px high with a bottom divider; ปิดเมนู button top right of the panel; on open focus moves to ปิดเมนู; Esc and ปิดเมนู close and return focus to the hamburger; link click and `usePathname()` change close it; while open `document.body.style.overflow = "hidden"` (restored on close and unmount); no animation except a transition disabled by the global reduced-motion rule)
  - `src/components/shell/Header.tsx` (edit: render `<MobileMenu items={menuItems} />` left of the logo; hide the desktop `<nav>` below `lg`)
  - `e2e/shell-menu.mobile.spec.ts` (new)
- **depends on**: T-016, T-011
- **Definition of Done**:
  - [ ] `pnpm typecheck` exits 0
  - [ ] `pnpm exec playwright test e2e/shell-menu.mobile.spec.ts --project=mobile` passes: before activation the five links are not visible; after activating เมนู they appear in the AC-008 order and `aria-expanded="true"`; ปิดเมนู hides them, `aria-expanded="false"`, focus is on the hamburger; Esc does the same; from `/products/` choosing บำรุงผิว gives URL `/product-category/skincare/`, h1 `บำรุงผิว` and the menu closed; reaching the category took exactly 2 taps; each link row height >= 48; `document.body` computed `overflow` is `hidden` while open; the current route link has `aria-current="page"` and underline; with `reducedMotion: "reduce"` the panel's computed `animation-name` is `none` and `transition-duration` `0s`
  - [ ] `pnpm exec playwright test e2e/shell-header.spec.ts --project=desktop` still passes (the hamburger is not visible at 1280)
- **do not touch**: `src/components/shell/NavLink.tsx`, `src/app/layout.tsx`

### T-022 — Check responsive layout, equal-height cards and token contrast
- **complexity**: low
- **ACs covered**: AC-028, UX-004, UX-005, UX-006, UX-014, UX-015
  - AC-028: At viewport 360 x 800, `/products/` page 1 (including the 120-character name of position 3, announcement bar visible, mobile menu closed): `document.documentElement.scrollWidth` is at most 360 and no card text is cut off outside its card.
  - UX-004: Given viewport 360x800 with the bar visible, `/products/` page 1, when the page loads, then the h1 and the top edge of the first card image are inside the first 800 px (no scrolling needed to see a product); at 1366x768 the whole first row of images is visible.
  - UX-005: Given `/products/` page 1, when viewport is 360, 768, 1024, then the grid has 2, 3, 4 columns; in each row all cards have equal height and the bottom edges of the price blocks are equal.
  - UX-006: Given card of position 3 (120-character name) at 360 px, when the card is rendered, then the whole name is visible: the name element's `scrollHeight` equals its `clientHeight`, no `text-overflow: ellipsis`, no line clamp.
  - UX-014: Given the tokens in `globals.css`, when each text and token pair of section 7 is computed, then every ratio meets its threshold (4.5:1 text, 3:1 large text and UI parts). Pairs: white on navy, sale on white and on `#F8F9FB`, muted on `#F8F9FB`, navy on sky.
  - UX-015: Given viewport 320x640 with `prefers-reduced-motion: reduce`, when `/products/` and the open mobile menu are loaded, then `scrollWidth` <= 320; the skeleton (`mock-slow`) and the menu animate nothing (computed `animation-name` is `none`, transition duration 0).
- **design refs**: section 7 (AC-028 row)
- **ux refs**: section 7, section 8
- **files touched**:
  - `src/app/tokens.test.ts` (new: Vitest; reads `src/app/globals.css`, extracts the token hex values, computes WCAG relative-luminance contrast, asserts the pairs of ux 7 and the minimum ratios; also asserts the focus outline colour has at least 3:1 against `#FFFFFF`)
  - `e2e/responsive.mobile.spec.ts` (new: AC-028, UX-004 at 360x800, UX-006, UX-015 at 320x640 with reduced motion)
  - `e2e/responsive.spec.ts` (new: UX-004 at 1366x768, UX-005 at 360, 768, 1024 via `setViewportSize`)
- **depends on**: T-021, T-019
- **Definition of Done**:
  - [ ] `pnpm typecheck` exits 0
  - [ ] `pnpm vitest run src/app/tokens.test.ts` passes
  - [ ] `pnpm exec playwright test e2e/responsive.mobile.spec.ts --project=mobile` passes
  - [ ] `pnpm exec playwright test e2e/responsive.spec.ts --project=desktop` passes
  - [ ] If a check fails because of a style, fix only the offending class or token in the component or `globals.css` (a token change of at most 3 % lightness); anything larger → BLOCKED with the UX section
- **do not touch**: `src/lib/*`, `src/config/*`

### T-023 — Check the network guard, the secrets canary and a clean build
- **complexity**: low
- **ACs covered**: AC-001, AC-002, AC-030
  - AC-001: Given a fresh checkout after `pnpm install`, no environment variables set, when `pnpm build` runs, then `pnpm start`, then `GET /products/`, then the build exits 0 (it includes the TypeScript strict type check), the response is 200, and the page shows mock products.
  - AC-002: Given the app is running in mock mode, when a browser opens `/products/` and `/product-category/skincare/` with Playwright's host guard on, then every request (document, scripts, fonts, images) goes to the app's own host; none goes to any other host, including 1577shop.co.th.
  - AC-030: With `WOOCOMMERCE_CONSUMER_KEY=ck_canary` and `WOOCOMMERCE_CONSUMER_SECRET=cs_canary` set during `pnpm build` and `pnpm start`, the strings `ck_canary` and `cs_canary` appear in no file under `.next/static` and in no HTML response of `/products/` or `/product-category/skincare/`.
- **design refs**: section 6 (tests: `e2e/fixtures.ts`, `e2e/secrets.spec.ts`), section 8
- **files touched**:
  - `e2e/network.spec.ts` (new: uses the host-guard `test` from `e2e/fixtures.ts`; opens `/products/` and `/product-category/skincare/` with `waitUntil: "networkidle"`, and asserts the recorded request list is non-empty (images, scripts, fonts loaded) and every URL has the app's host; the guard fails the test on any foreign host)
  - `e2e/secrets.spec.ts` (new: expects to run against a server built with the two canary variables; reads `process.env.WOOCOMMERCE_CONSUMER_KEY` to skip with a message if unset; greps every file under `.next/static` and the HTML of the two pages for `ck_canary` and `cs_canary`)
  - `e2e/clean-start.spec.ts` (new: AC-001 — `request.get("/products/")` is 200 and the body contains the name of position 1)
- **depends on**: T-021, T-020
- **Definition of Done**:
  - [ ] `pnpm typecheck` exits 0
  - [ ] `pnpm exec playwright test e2e/network.spec.ts e2e/clean-start.spec.ts --project=desktop` passes
  - [ ] `WOOCOMMERCE_CONSUMER_KEY=ck_canary WOOCOMMERCE_CONSUMER_SECRET=cs_canary pnpm exec playwright test e2e/secrets.spec.ts --project=desktop` passes (the server is built with the variables because `webServer` inherits the environment; run with `reuseExistingServer` off, e.g. `CI=1`)
  - [ ] Whole-suite checkpoint for qa: `pnpm typecheck && pnpm build && pnpm test && pnpm exec playwright test` exits 0
  - [ ] `rm -rf .next && env -i PATH="$PATH" HOME="$HOME" pnpm build` exits 0 (no environment variables set, AC-001)
- **do not touch**: everything under `src/`

## Amendments
none
