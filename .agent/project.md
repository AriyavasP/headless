# Project context

> Humans maintain this file. **Every agent reads it on every call.**
> Not filled in yet → run skill `agent-team:init`: it mines the code and asks only what it cannot mine.
> A blank reads as "no constraint" — if you do not know yet, write `not decided yet — agents must return NEEDS-PM if they hit this`
> **Keep this file under ~200 lines.** Every agent pays for it on every call, so merge overlapping rules and delete what is no longer true — this is not a log.

## What this project is
A new headless storefront for **1577shop.co.th**, the owner's existing Thai health and beauty shop. It replaces the
WordPress theme front end (Glozin + Elementor) while **WooCommerce stays the back office**: products, prices,
coupons, orders, customers and invoices remain in WordPress admin. The owner holds the brand: reuse its
name, logo, product data, images and copy. Structural reference of the current site: `docs/impact/1577shop-site-breakdown.md`
(captured 2026-12-01). Screenshots: `docs/ux/screens/current-home.png`, `docs/ux/screens/current-product.png`.

## Product profile
> Domain rules for this kind of product, from `.agent/profiles/` (see its `INDEX.md`). `agent-team:init` sets it. Write `none` if no profile fits.
- Profile: finance (e-commerce: prices, coupons, payments, refunds)

## Stack
- Language / runtime: TypeScript (strict) on Node.js 24 LTS
- Frontend: Next.js (App Router, server rendering) + React; Tailwind CSS; Swiper for carousels (already used by the current site)
- Backend: Go service in `backend/` (Go 1.24, `go-redis/v9`, `pgx/v5`) sits between Next.js and **WooCommerce**; Next.js server code (route handlers / server actions) is the BFF that calls the backend and, as needed, **WooCommerce**:
  Store API (`/wp-json/wc/store/v1`: cart, coupons, checkout) and REST API v3 (`/wp-json/wc/v3`, server-side only, keys never reach the browser)
- Database: WooCommerce (MySQL) is the system of record for products/orders; our Postgres stores login identities and sessions; Redis is a cache
- ORM / query layer: none — a typed WooCommerce client module
- Payments: **Omise mock** behind a payment-provider interface for now; real Omise later, most likely through the WooCommerce Omise plugin
- Test runner: Vitest (unit), Playwright (e2e + page screenshots)
- Package manager: npm (pnpm removed from the owner's machine 2026-12-02; `package-lock.json` is the lockfile)
- Hosting: the owner's own VPS running Node, with **Cloudflare** in front as CDN/proxy

## Common commands
> Every command here must have been run and passed — not copied from the README
```bash
# dev:                 npm run dev
# backend:             npm run backend
# go test:             cd backend && go test ./...
# build:               npm run build
# test (whole suite):  npm test                       (Vitest, src/**/*.test.ts and *.test.tsx)
# test (single file):  npx vitest run <path>
# e2e:                 npx playwright test            (desktop 1280x800 runs every spec; mobile 360x800 runs only *.mobile.spec.ts — set a 360 viewport inside a desktop spec for phone checks; webServer builds and serves on port 3100)
# e2e on this machine: Playwright's bundled Chromium does not install (macOS 13) and the owner runs e2e themselves; if an agent must, use a temporary copy of playwright.config.ts with channel: "chrome" (delete it after) and start with WOOCOMMERCE_BASE_URL= REDIS_URL= DATABASE_URL= BACKEND_API_KEY= empty
# qa e2e:              npm run build && npx next start -p 3100, then npx playwright test -c tests/playwright.qa.config.ts (and -c tests/playwright.qa.p02.config.ts, -c tests/playwright.qa.home.config.ts) — these configs have no webServer
# lint:                none — npm run typecheck stands in (owner decision)
# typecheck:           npm run typecheck  (tsc --noEmit)
# checkpoint per task: npm run typecheck && npm run build
# migrate:             automatic when backend starts if DATABASE_URL is set (files: backend/internal/db/migrations/*.sql)
```

## Project conventions
> No code yet. The scaffold task sets these; re-run init after it and replace this section with mined facts.
- Folder layout: `src/app` routes; `src/components/shell` (header, bar, menu, footer), `src/components/catalogue` (listing, card, price, pagination, states) and `src/components/product` (product page; `RichText.tsx` is the only `dangerouslySetInnerHTML` in the repo — product HTML goes through it and nowhere else); `src/lib/woocommerce` (client seam → `mappers.ts` → `types.ts`, mock in `mock/`); `src/lib/richtext.ts`; `src/config` (all Thai UI copy lives in `strings.ts`, plus menu, site, footer, announcements)
- Unit-test imports: `vitest.config.ts` has the `@/` alias and runs `src/**/*.test.ts` and `src/**/*.test.tsx` (since landing-page T-002); older tests keep their relative imports
- Architecture layers (bottom to top): WooCommerce client → domain mappers (Woo JSON → our types) → server actions / route handlers → React server components → client components
- Error handling: the data layer throws `WooError` / `MappingError` (messages are "<subject>: <field path>", never payload values); `src/app/error.tsx` shows Thai copy and never renders the error object
- Styling: follow `docs/design/DESIGN.md`; use only the `@theme` tokens in `src/app/globals.css` (e.g. `bg-border`, `rounded-media`, `rounded-pill`, `text-navy`, `text-sale`, `text-link`, `text-title`) and the `container-page` utility for page width — never raw Tailwind palette colours, hex literals, `max-w-7xl`, `max-w-[1280px]`, shadows or letter-spacing (`src/app/style-rules.test.ts` enforces this). Element-level CSS in `globals.css` (`body`, headings, `:focus-visible`) lives in `@layer base` — unlayered rules beat Tailwind v4 utilities; never work around that with `!`
- Tailwind sources: `globals.css` excludes `docs/`, `.agent/`, `e2e/`, `tests/` and `*.test.*` with `@source not`; keep any new non-app folder out the same way — class-like text there lands in the shipped CSS or breaks `npm run dev`
- Stale e2e specs: the specs asserting the pre-redesign shell (`e2e/shell-bar*`, `shell-header`, `shell-menu*`, `home*`, `design-shell`, `home-carousels`) are red until amended (owner ruling 2026-12-03) — a red run of these is not a regression signal; never change `src/` to satisfy a stale spec
- Input validation: not decided yet — agents must return NEEDS-PM if they hit this (a validation library is a new dependency, see Constraints)
- Naming (files / classes / functions / env vars / tables): not decided yet — agents must return NEEDS-PM if they hit this
- **Reference files to copy the shape from**: none yet — set after the scaffold
  - backend service: none yet
  - API/controller: none yet
  - frontend component: none yet
  - test: e2e assertions are scoped to the element under test (per card / per region, never a global count such as `main a`) and hard-code the AC's values instead of importing the config being checked; a route with `loading.tsx` streams its content hidden first, so after `goto` wait for the visible h1 (`gotoProduct` in `e2e/fixtures.ts`, or `getByRole("heading", { level: 1 })`) before measuring, never `page.locator("h1")`; after adding elements to a shared region or a `loading.tsx`, run the full e2e suite, not only the task's spec; every assertion must be able to fail — check "one row" by equal tops, never by a width the container caps; no check inside an `if` that can skip it; select by role, text or `data-testid`, never by a Tailwind class string; `renderToStaticMarkup` outside Next drops `next/link`'s trailing slash — assert the href with an optional slash (`href="/products/?"`); the browser still lands on `/products/`
- Mock data that depends on time (coupon expiry, sales) must be relative to now, never a fixed date; a fixed date turns e2e red on that day
- A mock endpoint built to be slow or to fail (mock-slow, mock-error) must bypass every cache layer (Next fetch cache and backend cache), or only the first spec that hits it sees the state
- e2e must not assert a computed box-shadow as one exact string: Tailwind prepends empty ring layers, compare the visible (last) layer

## UI / UX
> `ux` reads this on every UI feature. Skip only if the project has no UI.
- Users and devices: Thai shoppers, mostly on **mobile**. Mobile-first; minimum viewport 360 px; support latest iOS Safari and Android Chrome (desktop Chrome/Safari also render correctly)
- UI language: Thai
- Date format: Buddhist era, short Thai month as on the current site (e.g. `31 ธ.ค. 69`); time zone Asia/Bangkok; currency `฿1,790.00` (baht sign, thousands comma, 2 decimals)
- Design: **match the current site as closely as possible**. `docs/design/DESIGN.md` is binding for every screen (tokens, fonts, component rules, hit areas); a change to it goes back through the design lane, not into a feature task. Background and live captures: `docs/design/directions.md`, `docs/design/samples/`.
- Thai glyphs overflow the 1.4 heading line-height by about 2 px (P-02 T-009, apply-live-design T-020 / UX-009): text-overflow checks allow 2 px; never set Thai line-height below 1.4
- Target sizes: links and buttons at least 44 px high below `lg` and at least 24 px from `lg` up; render pages with `npm run build` + `npx next start -p <free port>` and Playwright, stopping `next-server` by PID

## Voice and style
> Mined from the current site's copy (2026-12-01).
- Language and register: Thai, friendly and promotional, polite; emoji such as ✨ in product copy; deal phrasing like "คุ้มสุด ถูกชัวร์"
- Glossary — one word per concept: หยิบใส่ตะกร้า (add to cart) · ซื้อเลย (buy now) · ตะกร้าสินค้า (cart) · เก็บคูปอง (collect coupon) · สินค้าทั้งหมด (all products) · ชำระเงินปลายทาง (cash on delivery) · บทความ / รีวิวผลิตภัณฑ์ (articles / reviews) · เข้าสู่ระบบ (log in) · ช้อปเลย (shop now)
- Words and patterns to avoid: none recorded yet
- Document habits: none recorded yet

## Reference work — what good looks like here
- Documents: none yet
- Screens: the current live site — `docs/ux/screens/current-home.png`, `docs/ux/screens/current-product.png`
- Code: none yet — see "Reference files" above

## Git
- Local repository first; remote origin = https://github.com/AriyavasP/headless.git
- Branch convention: `feat/<slug>`, `fix/<slug>` from `main`
- Commit convention: Conventional Commits (`feat: …`, `fix: …`)
- One branch per task? No — one branch per feature

## Constraints that must not be broken
- **No new dependencies** beyond the confirmed stack above (Next.js, React, TypeScript, Tailwind CSS, Swiper, Vitest, Playwright, npm). Anything else → NEEDS-PM.
- **Never call the production WooCommerce site from dev or tests.** For now everything runs on **mocked data** shaped like the WooCommerce Store/REST API responses; the staging site (URL and keys to come) will be connected later behind the same client interface.
- **Prices, discounts, coupon effects and totals come from WooCommerce** (cart/checkout responses). The storefront never computes a price itself; it only displays what Woo returns.
- WooCommerce API keys and payment secrets stay server-side (env vars), never in client bundles.
- Payments are mocked: no real Omise call until a feature explicitly replaces the mock.
- Invoices/receipts are issued by the WooCommerce invoice generator plugin, not by this storefront.
- Stop any server you start by its `next-server` PID (killing npm leaves `next-server` on 3100 and Playwright's `reuseExistingServer` then tests a stale build); port 3000 is the owner's own dev server (`npm run dev`) — never stop it; `next dev` rewrites `next-env.d.ts`, restore it with `git checkout -- next-env.d.ts` before committing
- Regulations: legal figures (personal data, marketing consent) come only from `.agent/regulations.md`, as dated configuration data, never as literals; a missing or unverified row → NEEDS-PM. Marketing/newsletter opt-in is a separate, unticked consent, never bundled with checkout.

## Business rules newcomers get wrong
- Bundle deals ("2 ฟรี 2", "6 ฟรี 5", tiered sets) are priced **dynamically** by WooCommerce pricing rules, not hard-coded: always show the price Woo returns for the current cart.
- A product has a regular price and a sale price; show the sale price in red and the regular price struck through, as the current site does.
- Coupons are "collected" by the shopper and applied in the cart. Which coupons stack with which deals is decided by WooCommerce, not the front end.
- Cash on delivery is offered alongside online payment.

## Decisions made
> Every time an agent returns NEEDS-PM and you choose, record it here.
> **Chat answers do not count** — the next agent starts with empty context and cannot see the chat.

| date | topic | decision | reason |
|------|-------|----------|--------|
| 2026-12-01 | Stack | Next.js (TypeScript) headless storefront on the existing WooCommerce. Rejected: Nuxt (Vue) on Woo; staying on the WordPress theme | Owner wants a custom storefront in TypeScript although the team's background is PHP; keeping Woo keeps the admin, orders and invoice flow unchanged |
| 2026-12-01 | Brand and content | Reuse 1577shop's brand, products, images and copy | Owner's own site |
| 2026-12-01 | Payments | Mock Omise first; connect the real one later, likely via WooCommerce | Owner's choice |
| 2026-12-01 | Hosting / CDN | Own VPS running Node, Cloudflare in front | Owner's choice |
| 2026-12-01 | Design | Match the current site as closely as possible | Owner's choice |
| 2026-12-01 | Dependencies | No libraries beyond the confirmed stack without approval. Tailwind CSS, Vitest and Playwright approved explicitly | Owner: "do not add libraries the original does not have"; approved these three on 2026-12-01 |
| 2026-12-01 | Data source | Build against mocked WooCommerce data shaped like the real Store/REST API; staging will be connected later | Owner's choice; staging URL and keys come later |
| 2026-12-01 | Git | Local repo first; `feat/<slug>` / `fix/<slug>` branches; Conventional Commits | Owner confirmed |
| 2026-12-01 | Devices | Mobile-first, minimum viewport 360 px; latest iOS Safari and Android Chrome | Owner confirmed |
| 2026-12-01 | storefront-shell-catalogue outline | Approved split: P-01 shell + listings, then P-02 product detail; shared decisions in `00-outline.md` section 3 accepted as written (`/` redirects to `/products/`, blog menu item omitted, inert header icons) | Owner approved at the outline gate |
| 2026-12-01 | Newsletter form | Dropped from storefront-shell-catalogue entirely (not in P-01 or P-02); the footer has no newsletter form until a feature builds real subscription and consent recording | Owner: a mock-only form adds ACs and buys nothing before consent recording (regulations s.19) exists |
| 2026-12-01 | Product description HTML | Treated as trusted owner content and rendered without a sanitizer library | Owner: only the shop owner edits product content |
| 2026-12-01 | Lint | No ESLint/Prettier; `pnpm typecheck` stands in for lint | Owner declined adding lint dependencies |
| 2026-12-01 | PostCSS | `postcss` and `@tailwindcss/postcss` approved as dependencies (Tailwind v4 build plugin) | Owner approved at GATE 1 of storefront-shell-catalogue P-01 |
| 2026-12-01 | P-01 open questions | Defaults of `p01-shell-listing/01-requirements.md` section 6 stand: announcement bar manual next/previous only, three placeholder texts, closing not remembered; 404 pages guarantee content + `noindex`, HTTP status may be 200; finance-profile rows not applicable; mock-only test categories reachable by URL; company details are placeholders (text wordmark `1577shop`); title suffix ` \| 1577shop` | Owner approved GATE 1 with the defaults |
| 2026-12-01 | Card image alt (P-01 F-13 / U-02) | AC-027 amended: a card image whose alt equals the product name or is missing (including the placeholder) renders with `alt=""`, so the card link's accessible name contains the product name once; an editor-written alt that differs from the name is kept | Owner chose at GATE 2 to fix UX finding U-02, which conflicted with the approved AC-027 |
| 2026-12-01 | Out-of-range `?page` (P-01 F-07 / U-03) | Accepted as is: an out-of-range page number shows the 404 content under the listing's title | Owner accepted at GATE 2; cosmetic, not on a common path |
| 2026-12-01 | Empty whole catalogue wording (P-01 F-08 / R-07) | Deferred: `/products/` with an empty catalogue keeps the category empty-state wording for now; copy to be decided in a later part | Owner deferred at GATE 2; the real catalogue is never empty |
| 2026-12-01 | `/security-review` on P-01 | Skipped and accepted: the skill needs `origin/HEAD` and the repo has no remote; the orchestrator's targeted check and `pnpm audit` found nothing (gitleaks/semgrep not installed). Run `/security-review` once a remote exists | Owner approved at GATE 3 |
| 2026-12-01 | P-02 open questions and UX choices | Defaults of `p02-product-detail/01-requirements.md` section 6 stand: "show more" above 200 plain-text characters (one config constant); no tab widget, the description is a section headed รายละเอียดสินค้า (departs from the outline's "tab" until a second panel exists); breadcrumb uses the first category Woo returns; product HTML rendered unsanitised (re-confirm when staging is connected); finance-profile rows not applicable; mock-only slugs reachable by URL. `02b-ux.md` wins over design section 4: add-to-cart/buy-now sit directly under the price row; the static line `purchaseUnavailable` ("ยังสั่งซื้อออนไลน์ไม่ได้ในตอนนี้") is kept under the inert buttons; ซื้อเลย uses navy text on sky. A description containing a table renders in a horizontally scrollable, focusable container (`03-tasks.md` T-004) | Owner approved GATE 1 with the defaults |
| 2026-12-01 | UX-008 collapsed height (P-02 BUG-03) | UX-008 amended: the collapsed short description shows at most 4 whole lines; the box may hold one 12 px paragraph gap inside the clamp (≤ 4 × computed line-height + 12 px + 2 px). No second fix batch | Owner chose option (ก) at P-02 GATE 3; the text is exactly 4 lines, only the gap pushes the box to 114 px |
| 2026-12-01 | Unknown product slug status (P-02 F-03) | Accepted: `/product/<unknown>/` returns HTTP 200 with the 404 content and `noindex` (soft 404), as already allowed for P-01 | Owner, P-02 GATE 2 (wont-fix); the P-01 ruling "HTTP status may be 200" already covers it |
| 2026-12-01 | Description scroll container (P-02 F-07 / U-03) | Accepted: the whole description is the horizontal scroll container and tab stop, not each table | Owner, P-02 GATE 2 (wont-fix); wrapping each table means rewriting the HTML, against the GATE 1 decision and design s1 |
| 2026-12-01 | `/security-review` on P-02 | Skipped again (no remote); the security pass in `p02-product-detail/05-review.md` stands in. Run `/security-review` over the whole branch once a remote exists | Owner approved at P-02 GATE 3 |
| 2026-12-01 | Match the live site (design lane `match-live-site`) | All built screens (shell, listing/category, product detail) are restyled to match 1577shop.co.th. `ui-designer` may fetch the live site's **public pages and CSS** read-only to copy exact colours, fonts, sizes and spacing; never `/wp-json` or any API. One direction ("match the live site") with a rendered sample beside the live screenshot, then `docs/design/DESIGN.md` | Owner chose 2026-12-01; the "never call production WooCommerce" constraint covers the API, not reading public pages for design |
| 2026-12-01 | Design direction `match-live-site` | Approved the single direction in `docs/design/directions.md` ("Match 1577shop.co.th"); open questions OQ-1..OQ-8 take the recommended defaults: OQ-1 buy-now keeps the sky fill with `#001633` text; OQ-2 keep live visual sizes but hit areas ≥ 44 px below `lg`, ≥ 24 px from `lg`; OQ-3 keep numbered pagination, restyled to the live look (load-more would be a feature); OQ-4 no letter-spacing on Thai headings; OQ-5 load real IBM Plex Sans Thai Looped 600; OQ-6 keep the text wordmark until the owner supplies a logo file in `public/`; OQ-7 `next/font/google`, fall back to `next/font/local` if the VPS cannot reach Google at build; OQ-8 filter sidebar, sort, coupon chip, mini-cart, cookie banner, payment logos and quick-add stay out until their own features | Owner approved at the design gate |
| 2026-12-01 | `docs/design/DESIGN.md` | Approved as written, including the designer's own choices in its section 8 (heading line-height 1.4 instead of live 1.21; hover = underline or opacity, never sky text; 3-column grid at 768-1023; results line "แสดง N จาก M รายการ"; header and bar not sticky) | Owner approved at the design gate |
| 2026-12-01 | Real product photos in mock data | The mock catalogue uses the owner's real product photos instead of the placeholder SVGs: downloaded **once** from the live site's public image URLs into `public/mock/` and committed. Dev, build and tests read only the local files and never fetch from the live site | Owner chose with DESIGN.md approval; borderless cards need real photos to judge the look |
| 2026-12-01 | apply-live-design open questions | Defaults of `apply-live-design/01-requirements.md` section 6 stand: money keeps two decimals (`฿2,900.00`; DESIGN.md's no-decimal example is wrong); no wishlist button, add-to-cart/buy-now stack full width; description stays the static section รายละเอียดสินค้า (no accordion), restyled; no breadcrumb on listings, centred h1 with results line "แสดง N จาก M รายการ" (N = cards on the page); fonts via `next/font/google`, `next/font/local` only if the build cannot reach Google; footer has three columns (no "1577 Infinite"); short description keeps the 4-line clamp. Inert purchase buttons stay at full opacity (02b-ux.md), not DESIGN.md's 0.5 | Owner approved GATE 1 with the defaults |
| 2026-12-01 | apply-live-design GATE 2 | Fix F-01 (pagination one row at 360), F-03 (Tailwind `@source not` docs/.agent/tests), F-04 (download script: no redirects, timeout), F-06, F-07, F-08, F-09 (`:focus-visible` into `@layer base`; product cards keep an inset focus ring so neighbours' rings do not overlap — a deliberate exception to DESIGN s3's 2 px offset), F-13, and F-17 (logo image). AC-023 amended: photo sources may be `1577shop.co.th` or the owner's CDN `cdn.1577shop.co.th`, path `/wp-content/uploads/`. UX-009 amended: unclamped text may exceed its box by up to 2 px (Thai glyphs vs the 1.4 heading line-height; nothing clipped). Deferred cleanup: F-10, F-11, F-14, F-15 | Owner approved the orchestrator's recommendation at GATE 2 |
| 2026-12-01 | Logo | Use the live site's logo image (downloaded once from the owner's CDN into `public/`) instead of the text wordmark; supersedes OQ-6's default | Owner approved at GATE 2 |
| 2026-12-02 | landing-page open questions | Defaults of `landing-page/01-requirements.md` section 6 stand: Q1 hero/banner/tile images downloaded once from `cdn.1577shop.co.th/wp-content/uploads/` into `public/home/` and committed, content in `src/config/home.ts` (WordPress-managed banners are a later change); Q2 every hero card and banner links to `/products/` until brand pages exist; Q3 one carousel per category (บำรุงผิว, เพื่อสุขภาพ, อาหารเสริม) replaces the live per-brand carousels; Q4 FAQ / why-us / contact copy taken from the live home page as plain text, "click here" links dropped, contact reuses the footer data; Q5 mock best sellers use a fixed `BEST_SELLER_IDS` order; Q6 coupons, blog teaser and badges left out. The commercial claims (free delivery nationwide, instalments up to 10 months, cash on delivery) were **not** confirmed at GATE 1: the owner checks the copy in `src/config/home.ts` at GATE 3 before ship | Owner approved GATE 1 with the defaults |
| 2026-12-02 | `/` route | `/` is the landing page; the P-01 redirect `/` → `/products/` (storefront-shell-catalogue P-01 AC-014 and outline section 3) is superseded and removed from `next.config.ts` | Owner approved landing-page GATE 1 |
| 2026-12-02 | landing-page vs DESIGN.md | Hero and tile images keep the `rounded-media` 5 px radius (no new token, although the live cards are rounder); the three equal hero cards and three category tiles are kept as live photo cards despite DESIGN s9; a white hero pill (`white` + `navy` tokens only) is an approved new button variant | Owner approved landing-page GATE 1 (02b-ux.md section 9 conflicts) |
| 2026-12-02 | landing-page test scope | `vitest.config.ts` gains `src/**/*.test.tsx` and the `@/` alias (T-002), reversing the "relative imports in Vitest" convention once T-002 lands; the home page's per-section loading / error / empty states are tested by unit tests only (`/` cannot reach the slow or failing mock) | Owner approved landing-page GATE 1 |
| 2026-12-02 | landing-page banner carousel (amendment stop at T-007, option A) | Banners show 1 per view below 768 px, 2 from 768 px, 3 from 1024 px, each in a square box showing the whole image; `banner-2` (2560x850, the only wide banner) is removed from the config, manifest and `public/home/`, leaving 4 banners. "ถัดไป" moves one slide. Off-screen banner slides scroll into view when they receive keyboard focus (02b-ux s5 Carousel rule). Rejected: 1 per view with a height cap (empty desktop space), cropping to a wide box (cuts promo text), wide desktop + square mobile art (two images per campaign) | Owner chose A; T-007 measured square banners at 1200x1200 px at 1280 (viewport 800) and the live site shows several banners side by side |
| 2026-12-02 | landing-page GATE 2 | All 9 findings (F-01..F-09, incl. the F-01 free-shipping vs FAQ wording conflict) closed as wont-fix; superseded by the landing-page-redesign feature that matches docs/example/landingPage.html | Owner is redesigning the whole page, so patching the old one is wasted work. The redesign's spec must settle shipping/payment wording (F-01) |
| 2026-12-02 | P-01 reference fidelity | Owner ruling: P-01 matches docs/example/landingPage.html 100%. This overrides the P-01 defaults Q-01..Q-06 (bar messages incl. 11.11 sale and coupons, auto-rotating bar, banner links and "ช้อปเลย" button, 1200 px header breakpoint, overlaid arrows, header/footer behaviour as in the reference). Only what cannot work in our app (login/cart/search modals, links to pages that do not exist) stays inert | Owner states the reference is the real target |
| 2026-12-03 | landing-page-redesign P-01 speed mode | For the rest of P-01: implement per 03-tasks "Exact change" only; no e2e authoring or Playwright runs — the owner verifies the UI visually; per-task check = targeted vitest + typecheck + build. T-013..T-015 skipped, T-017 reduced to unit+build green; VERIFY reduced to the owner's visual check. Supersede this row when the owner wants the full pipe again | Owner ruling in chat 2026-12-03; recorded so later sessions do not "fix" the skipped verification back in |
| 2026-12-03 | Full-width layout | Page content spans the full viewport width with only the side padding (15 px / 30 px from `lg`); the centred 1260 px `container-page` cap is removed (DESIGN.md updated) | Owner: "ขยายขนาดหน้าจอให้เต็ม ไม่เอาแค่ตรงกลาง" — the reference is full-width |
