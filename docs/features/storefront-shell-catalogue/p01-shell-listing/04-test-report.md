# Test Report: storefront-shell-catalogue / p01-shell-listing — 2026-12-01
VERDICT: FAIL
Summary: 30 / 30 ACs behave correctly; 2 e2e tests are red (test defects) | regression: fail (2 red e2e, unit/typecheck green) | bugs: 0 blocker / 2 major / 0 minor

Why FAIL: the suite checkpoint `pnpm exec playwright test` exits 1. Both red tests are test defects already ruled in 05-review.md (R-01, R-02). The product code behaves correctly; my own checks below confirm that. They stay open until triage fixes the two files.

## Whole-suite run
- `pnpm typecheck` → exit 0
- `pnpm test` → 7 files, 77 tests passed
- `pnpm exec playwright test` → 59 passed, 2 failed, 3 skipped (the 3 AC-030 canary tests, skipped without the env vars)
  - failed: e2e/listing-cards.spec.ts:43 (UX-001), e2e/states-notfound.spec.ts:39 (AC-021 for `/product-category/nope/`)
- AC-030 canary run: built and started with `WOOCOMMERCE_CONSUMER_KEY=ck_canary WOOCOMMERCE_CONSUMER_SECRET=cs_canary`, `e2e/secrets.spec.ts` → 3 passed. `grep -rl "ck_canary\|cs_canary" .next` found nothing. I then rebuilt without the env vars so `.next` holds no canary build.
- My own tests: `tests/qa.spec.ts` with `tests/playwright.qa.config.ts` → 8 passed. Run with `pnpm exec playwright test -c tests/playwright.qa.config.ts` against a running server on port 3100.

## AC results
| AC ID | how tested | result | evidence |
|-------|------------|--------|----------|
| AC-001 | e2e/clean-start.spec.ts, `pnpm build` with no env | PASS | full run green; build exit 0 (R-03 notes a weak assertion, see Requirement gaps) |
| AC-002 | e2e/network.spec.ts, host guard on every test | PASS | green; guard is an auto fixture in all e2e tests |
| AC-003, 004, 005 | Vitest mappers, money, pricing | PASS | `pnpm test` → 77 passed |
| AC-006, 007 | e2e/shell-bar.spec.ts | PASS | green |
| AC-008 | e2e/shell-header.spec.ts, 1280 px | PASS | green |
| AC-009, 010, 011 | e2e/shell-menu.mobile.spec.ts, 360 px | PASS | green (mobile project) |
| AC-012 | e2e/shell-header.spec.ts, plus my qa.spec.ts | PASS | all four controls have aria-disabled="true"; URL unchanged, no dialog |
| AC-013 | e2e/shell-footer.spec.ts | PASS | green. The test reads hrefs from config (R-03), so exact hrefs are only weakly checked |
| AC-014 | e2e/redirect.spec.ts, plus my test called twice | PASS | 307, Location ends `/products/`, same on repeat |
| AC-015, 016, 027 | e2e/listing-cards.spec.ts | PASS | green |
| AC-017, 018 | e2e/listing-pagination.spec.ts | PASS | green |
| AC-019 | e2e/listing-category.spec.ts | PASS | green |
| AC-020 | e2e/listing-pagination.spec.ts, plus my 15-value partition | PASS | `page=4,0,-1,abc,1.5,01,empty,%2B1,1e1,huge number,1&page=2` all give noindex 404 body; `page=` absent, 1, 2, 3 do not |
| AC-021 | e2e/states-notfound.spec.ts (4 of 5 paths green, 1 red), plus my own check | PASS (product) | my test: for all 4 URLs a noindex robots tag is present, no robots tag without noindex, banner and contentinfo visible, link to `/products/` visible. The red e2e is BUG-02 |
| AC-022 | e2e/states-empty.spec.ts | PASS | green |
| AC-023 | e2e/states-loading.spec.ts | PASS | green |
| AC-024, 025 | e2e/states-error.spec.ts, plus my test | PASS | button ลองอีกครั้ง shown; body text has no Error, stack, MappingError, WooError or product id 9001; no product links |
| AC-026 | Vitest mapper tests, e2e error spec, my test | PASS | mapper tests green; mock-malformed shows same error state with no record data |
| AC-028 | e2e/responsive.mobile.spec.ts | PASS | green |
| AC-029 | e2e/listing-cards.spec.ts:57 | PASS | green |
| AC-030 | canary build and e2e/secrets.spec.ts | PASS | 3 passed; grep of `.next` for both canaries empty |
| UX-001 (not mine; own check only to settle the red test) | my test | PASS (product) | each of the 12 `main ul > li` has exactly 1 `a`. Red e2e is BUG-01 |

## End-to-end flows tested
| flow | tasks involved | result |
|---|---|---|
| `/` → 307 → `/products/` → ถัดไป → page 2 → ก่อนหน้า back to `/products/` | redirect, listing, pagination | PASS (redirect, pagination specs) |
| mobile: open menu → select บำรุงผิว → category page, menu closed | menu, header, category listing | PASS (shell-menu.mobile) |
| mock-error and mock-malformed → error boundary inside shell → retry | mock source, mapper, error state, shell | PASS |
| 404 under routes with loading.tsx (`nope`, `?page=4`) inside the shell with noindex | listing routes, loading, not-found, shell | PASS in content, red test BUG-02 |
| canary-set production build → static assets and HTML | config, build, listing | PASS |

## Bugs found
### BUG-01 — [major] UX-001 e2e counts all `main a`, fails on the pagination links (test defect, R-01)
- Reproduce: `pnpm exec playwright test e2e/listing-cards.spec.ts:43`
- Got / expected: 16 links (12 cards + pages 1, 2, 3 + ถัดไป); test expects 12
- Likely source file: e2e/listing-cards.spec.ts:45. Fix as in 05-review R-01 (per-card `li` check; my tests/qa.spec.ts has a working version)

### BUG-02 — [major] AC-021 e2e requires exactly one noindex tag (test defect, R-02)
- Reproduce: `pnpm exec playwright test e2e/states-notfound.spec.ts` (fails only for `/product-category/nope/`; `?page=4` shows the same two tags in a browser)
- Got / expected: 2 identical `<meta name="robots" content="noindex">` after hydration, the second added client-side under segments with loading.tsx; test expects 1. AC-021 only requires the tag to be present.
- Likely source file: e2e/states-notfound.spec.ts:42. Fix as in 05-review R-02. If the human wants exactly one tag, that is an app change, not a test change.

## Requirement gaps
- AC-021 and Assumption 2 do not say whether duplicate noindex tags are allowed; the review ruled them harmless.
- Weak but passing tests from review R-03 (footer hrefs read from config; clean-start `สินค้าตัวอย่าง 1` is a prefix of positions 10-12). Not filed as bugs; hrefs verified by reading the AC against rendered footer in review only.
- Not covered by any AC: R-04 (menu left open when viewport widens leaves body scroll locked), R-07 (empty whole-catalogue copy), R-06 (404 titles differ by route). Not re-tested; review reproduced R-06.
- Not reached: no screenshots or visual review (UX is audited by `ux`); no real-device Safari/Android run (Chromium only).

## Retest — 2026-12-01, after fix batch F-01, F-02, F-03, F-04, F-05, F-06, F-09, F-10, F-11, F-12, F-13, F-14 (commit 6d1896a)
VERDICT: PASS
Summary: UX-001 and AC-021 now PASS (BUG-01, BUG-02 closed) | AC-013, AC-015, AC-027, AC-009, AC-010, AC-019, AC-020, AC-025, AC-029 PASS | regression: pass | bugs open: 0 blocker / 0 major / 0 minor

| AC ID | was | now | evidence |
|-------|-----|-----|----------|
| UX-001 | FAIL (BUG-01, test defect) | PASS | `e2e/listing-cards.spec.ts:51` "UX-001: one link per card" passed; each of 12 `main ul > li` has exactly 1 `a`; `tests/qa.spec.ts` UX-001 own check passed |
| AC-021 | FAIL (BUG-02, test defect) | PASS | `e2e/states-notfound.spec.ts:46` all 5 paths passed (incl. `/product-category/nope/`); `tests/qa.spec.ts` AC-021 own check passed |
| AC-013 | PASS | PASS | `e2e/shell-footer.spec.ts:8` passed with hard-coded label/href pairs (F-03); `e2e/shell-footer.mobile.spec.ts:3` phone and email links ≥ 44 px passed (F-14) |
| AC-015 | PASS | PASS | `e2e/listing-cards.spec.ts:11` passed; each card's accessible name contains the product name exactly once (F-13) |
| AC-027 (amended) | PASS | PASS | `e2e/listing-cards.spec.ts:37` passed (placeholder alt `""`, same size as cards); served HTML of `/products/` shows `alt=""` on all 12 cards; `tests/unit/qa.card-alt.test.tsx` (new, 5 tests, rendered with the real ProductCard): alt equal to name → `""`, no image → placeholder `alt=""`, differing alt `"Front view of bottle"` kept, case-different alt `"sample name"` kept, empty alt → `""` |
| AC-009, AC-010 | PASS | PASS | `e2e/shell-menu.mobile.spec.ts:16` and `:25` passed (mobile project) |
| UX-008 / AC-009 (F-04) | not in list | PASS | `e2e/shell-menu.mobile.spec.ts:81` "crossing 1024 px closes the open menu and unlocks scrolling" passed: open at 360, resize to 1280, `aria-expanded` not `"true"`, body overflow not `hidden` |
| AC-019 | PASS | PASS | `e2e/listing-category.spec.ts` passed; `/product-category/nope/` still 404 with noindex (F-05) |
| AC-020 | PASS | PASS | `e2e/states-notfound.spec.ts:14,20,25,32` passed; curl of `?page=`, `abc`, `0`, `-1`, `1.5`, `01`, `%2B1`, `1&page=2` on both `/products/` and `/product-category/skincare/` → title `ไม่พบหน้าที่ต้องการ \| 1577shop`, one noindex tag (F-06) |
| AC-025 | PASS | PASS | `e2e/states-error.spec.ts:31` "retry requests the page again once and shows the error again" passed; retry button is `toBeFocused()` after each failed retry, 2 attempts (F-12) |
| AC-029 | PASS | PASS | `e2e/listing-cards.spec.ts:68` passed; `/products/?page=4` title `สินค้าทั้งหมด (หน้า 4) \| 1577shop`; `/product-category/skincare/?page=4` → `บำรุงผิว (หน้า 4)` |
| AC-030 (regression) | PASS | PASS | canary build (`WOOCOMMERCE_CONSUMER_KEY=ck_canary WOOCOMMERCE_CONSUMER_SECRET=cs_canary`): `e2e/secrets.spec.ts` 3 passed; `grep -rl ck_canary .next` empty; rebuilt clean afterwards |

### Regression: whole suite
| check | result | output |
|-------|--------|--------|
| `pnpm typecheck` | pass | `tsc --noEmit` exit 0 (re-run after adding tests/unit, still exit 0) |
| `pnpm test` | pass | `Test Files 7 passed (7)`, `Tests 77 passed (77)` |
| `pnpm build` | pass | exit 0; routes `/_not-found`, `/product-category/[slug]`, `/products` built |
| `pnpm exec playwright test` (desktop + mobile) | pass | `64 passed, 3 skipped` (the 3 skipped are AC-030 canaries, run separately above: 3 passed) |
| `pnpm exec playwright test -c tests/playwright.qa.config.ts` | pass | `8 passed` (qa.spec.ts) |
| `pnpm exec vitest run -c tests/vitest.qa.config.ts` | pass | `Tests 5 passed (5)` (tests/unit/qa.card-alt.test.tsx) |
| `git status --short` after typecheck | pass | `tsconfig.tsbuildinfo` not listed (F-10 holds) |

Stale check: `tests/qa.spec.ts` does not assert the old AC-027 (placeholder alt equals name); nothing to report as stale.

### Still failing
- None. All re-checked ACs pass; no open bugs from CLOSE remain.

### Notes for the human
- F-08 and F-07 remain out of this batch as agreed (R-06 out-of-range `?page` keeps the listing title; that is accepted behaviour per 06-fixes.md).
- Chromium only; no real Safari/Android run.
- Serial `pnpm start` server on port 3100 was stopped by PID; port 3100 is free; `.next` is a clean (non-canary) build.
