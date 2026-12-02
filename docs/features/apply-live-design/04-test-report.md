# Test Report: apply-live-design — 2026-12-01
VERDICT: PASS
Summary: 30 / 30 ACs passed | regression: pass | bugs: 0 blocker / 0 major / 1 minor (R-01/U-01 confirmed, already filed)

Runs: `pnpm test` 107 passed (10 files); `pnpm typecheck` clean; `pnpm build` ok; `pnpm exec playwright test` 193 passed, 3 skipped (the P-01 secrets canary test, which needs ck_canary env, plus its sibling skips; none belong to this feature), 0 failed, both projects; qa configs: `qa` 8/8, `qa.p02` 7/7, `qa.live` (new) 5 passed, 1 failed (R-01, expected, below). Servers stopped by PID; nothing listens on 3100 or my dev port; 3000 untouched.

## AC results
| AC | how tested | result | evidence |
|----|------------|--------|----------|
| AC-001..003, 006, 030 | e2e/design-tokens.spec.ts, re-run | PASS | full e2e 193 passed |
| AC-004 | src/app/tokens.test.ts (no AC id in name; asserts hex and contrast) | PASS | vitest 107 passed |
| AC-005 | src/app/style-rules.test.ts | PASS | vitest |
| AC-007..013 | e2e/design-shell.spec.ts, design-hit-focus.spec.ts | PASS | e2e |
| AC-014..016 | e2e/design-listing.spec.ts; my qa.live: results line `แสดง 6 จาก 30 รายการ` on ?page=3, invalid pages (0, -1, abc, 99) give noindex | PASS | e2e + qa.live |
| AC-017 | e2e design-listing (pill sizes, aria-current, hrefs) PASS; my 360 page-2 row check FAILS | PASS (as written) | AC text has no no-wrap clause; see BUG-01 |
| AC-018..021, 028 | e2e/design-product.spec.ts | PASS | e2e |
| AC-020 extra | qa.live: two forced clicks on inert buttons, URL unchanged, one button, purchaseUnavailable line shown | PASS | qa.live |
| AC-022 | e2e/mock-photos.spec.ts; qa.live: all 12 card images on /products/ return 200, own host, raster (placeholder.svg only for position 4) | PASS | both |
| AC-023 | photos.test.ts (manifest, no AC id in name) | PASS | vitest |
| AC-024..027 | e2e/design-states.spec.ts | PASS | e2e |
| AC-029 | whole suite and build | PASS | numbers above |
| AC-030 (320) | design-tokens e2e; qa.live: scrollWidth <= 320 on /products/, ?page=2, sample-005, sample-002, category | PASS | qa.live |

Dev check (R-08): `pnpm dev` on port 3217: `/products/` and `/product/sample-001/` both 200, no "Parsing CSS" or build error in the response or the dev log, the CSS chunk loads 200. PASS.

## End-to-end flows tested
| flow | tasks | result |
|------|-------|--------|
| /products/?page=2 -> first card -> product page -> breadcrumb home link, at 1280 and 360, zero pageerror/console.error | listing, cards, pagination, product, shell | PASS |
| /products/ -> card -> product -> breadcrumb to category -> back (qa.p02) | same | PASS |
| error and empty states, 404s, redirect `/` 307 twice (qa) | states, shell | PASS |

## Bugs found
### BUG-01 — [minor] Pagination wraps on page 2 at 360 (same as review R-01 / UX U-01, not a new finding)
- Reproduce: at 360x800 open `/products/?page=2`. Measured in `nav[aria-label="เลือกหน้า"]`: ก่อนหน้า at left 52, top 1863 (w 112); 1, 2, 3 at top 1863; ถัดไป at left 135, top 1911, so it sits on a second row. No horizontal overflow (scrollWidth 360).
- Got / expected: two rows / one row. AC-017 does not require one row, so no AC fails.
- Test: `tests/qa.live-design.spec.ts` "AC-017 / R-01" fails until fixed.
- Likely source: pagination component in `src/components/catalogue/` (pill widths and gap).

## Requirement gaps
- AC-017 has no "one row at 360" clause; add one.
- AC-004 and AC-023 are covered by tests whose names carry no AC id; traceability only.
- No AC for a listing with `?page=` invalid input under the new header (covered by P-01 only).

## Retest — 2026-12-02, after fix batch F-01, F-03, F-04, F-06, F-07, F-08, F-09, F-13, F-17 (commit 44a9f76)
VERDICT: PASS
Summary: 8 / 8 re-checked ACs and UX criteria passed | regression: pass | bugs open from this retest: 0 (BUG-01 / R-01 / U-01 fixed, F-01)

| AC / UX ID | was (original pass) | now | evidence |
|------------|---------------------|-----|----------|
| AC-017 (+ R-01 / BUG-01 / U-01, one row at 360) | FAIL (R-01 test, 1 of 6 in qa.live) | PASS | `pnpm exec playwright test -c tests/playwright.qa.live.config.ts` → `✓ AC-017 / R-01: page 2 pagination fits 360 without wrapping or overflow`; e2e `AC-017 / UX-010: pagination is one row at 360 on pages 1, 2 and 3` ✓; `AC-017 / UX-010: pagination pills` page 2 at 360px and at 1280px ✓ |
| AC-005 | PASS (style-rules unit test) | PASS | built CSS, `.next/static/chunks/268p4sbhi_v_m.css` (18680 B) and `2ggmrshvxr9ze.css` (10242 B): `max-w-7xl`, `sm\:flex-1`, `outline-none` each 0 hits; positive control on the same files matches `flex-1`, `max-w-full`, `outline-offset-2`. `src/app/style-rules.test.ts` in `pnpm test` ✓ |
| AC-010 | PASS | PASS | e2e `AC-010: at 1280 the logo starts at the content edge and shows the logo image` ✓ (logo x within ±1 px of `header .container-page` content edge, F-06 and F-17 assertions); e2e `AC-010: at 1280 order, nav link type, hover underline, icon sizes and badges` ✓ |
| AC-011 | PASS | PASS | e2e `AC-011: footer, breadcrumb, show-more and pagination links at 360 and 1280` ✓ (F-13 label `ดูเพิ่มเติม`, `if` removed); `AC-011: 360: breadcrumb links and the show-more toggle are at least 44 px high` ✓; `AC-011: 1280 ... at least 24 px high` ✓; `AC-011: at 360 mobile menu rows are at least 48 px high` ✓ |
| AC-014 | PASS | PASS | e2e `AC-014: card layout` 360 / 768 / 1024 / 1280 ✓ (columns 2/3/4/4, price tops aligned); `AC-014: grid gaps` 360 and 1280 ✓; `UX-006 / AC-014: the price is 10 px under the title text on every card, one-line titles included` ✓ (F-07) |
| AC-015 | PASS | PASS | e2e `AC-015: price block under the title, sale and regular price styles` ✓ (10 px gap, 5 px between struck and sale price, colours, weights, `฿1,790.00` once) |
| UX-006 | PASS | PASS | e2e `UX-006: 120-character name at 360px stays in 2 lines and opens the product page` ✓ and `... at 1280px` ✓; `AC-028, UX-006` in `e2e/responsive.mobile.spec.ts` ✓ |
| UX-008 | PASS (heading check) / P-02 UX-008 (clip, F-08) | PASS | e2e `UX-008: sample-001 description headings are 15 px, weight 600 or more ...` ✓; `UX-008: sample-005 wide table is still a focusable scroll container` ✓; P-02 `UX-008: collapsed at most 4 lines, button at least 44 px high, focus stays on the button` ✓ (checks `overflow: hidden` on the collapsed box) |
| UX-010 | PASS | PASS | e2e `AC-017 / UX-010: pagination is one row at 360 on pages 1, 2 and 3` ✓ (tops equal, list height ≤ one item + 1 px, all items ≥ 44 × 44); `AC-017 / UX-010: pagination pills` at 360 and 1280 ✓ (aria-current, fill, hrefs) |

Regression (whole suite, after the fix batch):
| check | command | result |
|-------|---------|--------|
| unit / vitest | `pnpm test` | 107 passed (10 files), exit 0 |
| typecheck | `pnpm typecheck` | exit 0, no errors |
| build | `pnpm build` | exit 0, route table printed; "Expected identifier" count in the log: 0 |
| e2e full | `pnpm exec playwright test` | 196 passed, 3 skipped, 0 failed, exit 0 (baseline was 193 / 3; the 3 skips are the AC-030 secrets canary tests that need the `ck_canary` env, the same skips as before) |
| qa | `pnpm exec playwright test -c tests/playwright.qa.config.ts` on `next start -p 3100` | 8 passed, exit 0 |
| qa.p02 | `-c tests/playwright.qa.p02.config.ts` | 7 passed, exit 0 |
| qa.live | `-c tests/playwright.qa.live.config.ts` | 6 passed, exit 0 (was 5 / 1 before the fix batch) |
| dev | `pnpm exec next dev -p 3302` | `/products/` 200, `/product/sample-001/` 200; no "Parsing CSS" in either response or the dev log; the CSS chunk `/_next/static/chunks/%5Broot-of-the-server%5D__1b_arlr76mv12._.css` returns 200 (37310 B) with 0 forbidden-class hits |

Limits of this retest:
- `pnpm build` ran on an existing `.next` (incremental, Turbopack cache). A cold rebuild was not possible: the shell guard blocks deleting `.next` and a human must do it. The CSS check and the zero-warning result are on the output of the build that ran. A cold build may still show a warning that the cache hides; a human should delete `.next` and run `pnpm build` once and check the log for "Expected identifier in class selector".
- The owner's dev server on port 3000 was not touched and was not listening during this run.
- The servers started here were stopped by PID: `next-server` 83958 (port 3100) and 84091 (port 3302).
- `next-env.d.ts` was modified by the dev and build runs and is left as it is, not committed.

### Still failing
- none

### Test-hygiene notes (not bugs, no AC fails)
- `e2e/design-hit-focus.spec.ts:103-119` (AC-011 footer/pagination): the width check uses `min === 44 ? 0 : min - 0.5`, so at 360 only the height is asserted. AC-011 names height only, so this is allowed, but the width check is switched off by design and should be written as a comment or asserted explicitly.
