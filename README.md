# rea-storefront

A headless storefront for [1577shop.co.th](https://1577shop.co.th), a Thai health and beauty shop. It replaces the WordPress theme front end, while WooCommerce stays the back office for products, prices, coupons, orders, customers and invoices.

## Status

In development. The app currently runs on **mock data only**: the real WooCommerce client is not implemented yet, and the payment provider is not connected.

## Stack

- Next.js 16 (App Router, server rendering), React 19, TypeScript (strict)
- Tailwind CSS 4, Swiper
- Vitest (unit tests), Playwright (end-to-end tests)

## Getting started

Requires Node.js 24 or later and npm.

```bash
npm install
npm run dev
```

Then open <http://localhost:3000>.

No environment variables are needed. Leave `WOOCOMMERCE_BASE_URL` unset: setting it makes the app throw an error, because there is no real client yet. [.env.example](.env.example) lists the variables reserved for the WooCommerce connection. Those values are server-only and must never reach the browser or be committed.

## Commands

| Command | What it does |
|---|---|
| `npm run dev` | Start the development server |
| `npm run build` | Create a production build |
| `npm start` | Serve the production build |
| `npm run typecheck` | Type-check with `tsc` (there is no separate linter) |
| `npm test` | Run the Vitest unit tests |
| `npx vitest run <path>` | Run a single test file |
| `npm run e2e` | Run the Playwright tests (see below) |

### End-to-end tests

- Install the browser once with `npx playwright install chromium`.
- `playwright.config.ts` still starts its server with `pnpm`, so either have `pnpm` available, or first run `npm run build && npx next start -p 3100` in another terminal and let Playwright reuse that server.
- Some specs still assert the old header and home page and currently fail: `shell-bar*`, `shell-header`, `shell-menu*`, `home*`, `design-shell` and `home-carousels`.

## Pages

| Path | Page |
|---|---|
| `/` | Home |
| `/products/` | All products |
| `/product-category/[slug]/` | Category listing |
| `/product/[slug]/` | Product detail |

## Project layout

```
src/app/              Routes and global styles
src/components/       UI components
src/config/           Thai UI copy, menu, home page and footer content
src/lib/woocommerce/  Data client, mappers, types and mock data
e2e/, tests/          Playwright and QA tests
scripts/              Image fetching and generation scripts
docs/                 Design system, feature specs and notes
```

## Conventions

- The UI is in Thai and mobile-first, with a minimum width of 360 px.
- Styling follows [docs/design/DESIGN.md](docs/design/DESIGN.md). Use the theme tokens in `src/app/globals.css`, not raw colours.
- This Next.js version differs from older releases. Check the guides in `node_modules/next/dist/docs/` before writing code (see [AGENTS.md](AGENTS.md)).
