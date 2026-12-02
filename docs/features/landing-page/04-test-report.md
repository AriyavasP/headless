# Test Report: landing-page — 2026-12-02
VERDICT: PASS
Summary: 32 / 32 ACs passed | regression: pass | bugs: 0 blocker / 0 major / 0 minor

Runs (build bdd6e66, `pnpm build` then `next start -p 3100`, stopped by PID afterwards):
- `pnpm test` → 20 files, 168 passed. `pnpm typecheck` → clean.
- `pnpm exec playwright test` (twice) → 260 passed, 3 skipped (the `e2e/secrets.spec.ts` canary test, which needs `ck_canary` env vars; the 3 skips are that one test, not a landing-page test), 0 failed.
- `-c tests/playwright.qa.config.ts` → 8 passed. `-c tests/playwright.qa.p02.config.ts` → 7 passed.
- NEW `-c tests/playwright.qa.home.config.ts` → 7 passed. NEW `pnpm exec vitest run -c tests/vitest.qa.config.ts` → 9 passed (8 existing + 4 new home-page tests... file total 9).
- Known flake `e2e/shell-bar.spec.ts:25`: passed in both full runs and in 3 x `--repeat-each=3` (9/9). Not reproduced.

## AC results
| AC | how tested | result | evidence |
|---|---|---|---|
| AC-001 | e2e/home.spec.ts (status, no Location twice, title, one sr-only h1); qa.home.spec exact `<title>` and one `<h1` in raw HTML | PASS | e2e + qa.home pass |
| AC-002 | e2e/home.spec.ts "header current-page cue, banner, footer"; qa E2E asserts `aria-current=page` after returning | PASS | pass |
| AC-003 | e2e/home.spec.ts heading order | PASS | pass |
| AC-004 | e2e/home.spec.ts fresh context; qa.home empty cookie header | PASS | pass |
| AC-005 | e2e/home.spec.ts `?foo=bar`; qa.home also `?page=2`, unicode+script, 4 KB query: all 200, no Location, same h1 count, no reflected script | PASS | pass |
| AC-006..009 | e2e/home-layout.spec.ts (equal cards, hrefs); qa.home E2E: tile click -> listing, hero pill click -> /products/ | PASS | pass |
| AC-010, 011 | e2e/home-carousels.spec.ts (6 s wait, alts, Enter/Space at 360, square whole banners) | PASS | pass |
| AC-012 | e2e banner click -> /products/; qa.home banner/hero click | PASS | pass |
| AC-031, 032 | e2e/home-carousels.spec.ts (1/2/3/3 per view at 360/768/1024/1280, 2-4 end state, Tab to banner 4 with no sideways scroll) | PASS | pass |
| AC-013..017 | e2e/home-carousels.spec.ts (order, 8, 5 no empty slide, next reveals card, sale prices equal /products/); unit ProductSections.test.tsx | PASS | pass |
| AC-018..021 | e2e/home-info.spec.ts at 360 and 1280 (click, Enter, Space, multi-open, tel/mailto equal footer data) | PASS | pass |
| AC-022 | unit SectionSkeleton.test.tsx (count, h2) + e2e skeleton gone check; not reachable on `/` (owner decision 2026-12-02) | PASS (unit only; not browser-verified) | 4 tests pass |
| AC-023 | unit SectionError.test.tsx + ProductSections.test.tsx (WooError and MappingError -> message, link, no detail); NEW whole-page test | PASS (unit; not browser-verified) | pass |
| AC-024 | unit ProductSections.test.tsx (MappingError); NEW whole-page test: only the `healthy` section errors, others render | PASS (unit) | pass |
| AC-025 | unit empty -> null; NEW whole-page test: best sellers + all categories empty, hero/banner/tiles/FAQ/why-us/contact present, no product headings, one h1 | PASS (unit) | pass |
| AC-026 | NEW whole-page test: best sellers fail while categories render (1 error section), and the reverse (3 error sections, best sellers render); no error text leaks | PASS (unit) | pass |
| AC-027 | e2e/network.spec.ts for `/`; NEW qa.home at 360 and 1280 (every request same host, no console error) | PASS | pass |
| AC-028 | e2e/home-layout.spec.ts overflow and target sizes at 360/1280 (+ e2e/home-carousels, design-hit-focus) | PASS | pass |
| AC-029 | e2e/home-quality.spec.ts CLS < 0.1 at 360 and 1280, width/height, eager first hero | PASS | pass |
| AC-030 | unit src/config/home-images.test.ts (one-to-one manifest, <= 300 KB, no stray raster) | PASS | pass |

## End-to-end flows tested (tests/qa.home.spec.ts, real browser, zero console/page errors)
| flow | tasks involved | result |
|---|---|---|
| `/` -> best-sellers next -> open sample-002 -> product page shows 990.00 -> back -> `/` complete, "หน้าแรก" current | shell, hero/banner, product carousel, product page | PASS |
| `/` -> category tile -> `/product-category/skincare/` listing with sample-001 -> "หน้าแรก" -> `/` | tiles, listing, shell | PASS |
| `/` -> hero "ช้อปเลย" -> `/products/` | hero, listing | PASS |
| `/` at 360 and 1280: only own-host requests | all | PASS |

Edge cases run: repeat GET, odd/long/unicode query strings, no cookies, POST/PUT/DELETE on `/` (all < 500).

## Bugs found
None.

## Requirement gaps
- AC-022..026 are verified only by unit and server-render tests (owner decision); no browser check of the real loading or error look exists for `/`.
- Rendered markup has hero/tile `href="/products"` without trailing slash; the browser ends up on `/products/` (Next adds it), so the ACs hold, but the requirement text says `/products/`. Not a defect.
- No AC for non-GET methods on `/` or oversized query strings; both behaved (no 5xx).
