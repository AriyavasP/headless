# Test Report: p02-product-detail — 2026-12-01
VERDICT: FAIL
Summary: 27 / 27 ACs verified working in the product; 2 e2e specs red (R-01, a spec defect), so the suite is not green | regression: fail (2 of 121 e2e) | bugs: 0 blocker / 0 major / 2 minor (plus known R-01)

Runs: `pnpm typecheck` clean; `pnpm test` 90 passed; `pnpm exec playwright test` -> 2 failed, 3 skipped, 116 passed (desktop and mobile); extra QA spec `tests/qa.p02.spec.ts` -> 7 passed. The two failures are `e2e/product-actions.spec.ts:78` UX-011 at 1280 and 360 px. They are the known R-01 (hidden streamed copy read before the reveal), not new.

## AC results
| AC | how tested | result | evidence |
|----|-----------|--------|----------|
| AC-001..004 | e2e/product-detail.spec.ts, full run | PASS | in the 116 passed |
| AC-005, AC-006 | e2e/product-actions.spec.ts; my test on sample-006 (label shown, no cart link) | PASS | passed |
| AC-007 | e2e, plus my journey test (listing card -> product) | PASS | passed |
| AC-008..011, AC-022 | e2e/product-gallery.spec.ts; my test: next x3, prev, aria-current, disabled states | PASS (see BUG-02 on "region") | passed |
| AC-012..016 | e2e/product-detail + product-description | PASS in full run (AC-013 flaky under load = R-01) | passed |
| AC-017 | e2e, plus my slug partition (nope, SAMPLE-001, Thai-encoded, %00, ..%2f, 3000 chars, trailing space, "-") | PASS on UI and noindex; HTTP status see BUG-01 | all show the 404 page with noindex |
| AC-018..021 | e2e/product-states.spec.ts | PASS | server log: `MappingError: product 9001: prices` (id and field, no values), `WooError: mock upstream failure` |
| AC-023 | e2e, plus my sample-004 test | PASS | passed |
| AC-024..027 | product-responsive, product-quality, network specs | PASS | passed |

UX- criteria were not retested (the ux audit owns them). UX-011 is the 2 failing specs (R-01).

## End-to-end flows tested
| flow | tasks | result |
|---|---|---|
| /products/ -> sample-001 card -> product page (h1, price once) -> breadcrumb "บำรุงผิว" -> category listing shows the product -> browser back -> หน้าแรก; zero pageerror and console.error | P-01 listing, T-002..T-004, shell | PASS |
| every mock product sample-001..012 loads with exactly one h1 | data + page | PASS |
| same product requested twice; URL without trailing slash redirects | routing | PASS |

## Bugs found
### BUG-01 — [minor] Unknown product returns HTTP 200 (soft 404) (from AC-017)
- Reproduce: serve the build, then `curl -s -o /dev/null -w "%{http_code}" localhost:3100/product/nope/` -> 200. `/product-category/nope/` is also 200; `/nothing/` is 404.
- Got / expected: 200 with the Thai 404 page and `noindex`; expected status 404. The AC says only "404 page UI", so the AC passes, and `noindex` limits the harm.
- Likely source: `src/app/product/[slug]/loading.tsx` (T-008) makes the route stream, so the status is sent before `notFound()` in `src/app/product/[slug]/page.tsx` runs. The category route behaves the same (P-01, pre-existing).

### BUG-02 — [minor] Gallery is `role="group"`, AC-008 says "region" (from AC-008)
- `src/components/product/ProductGallery.tsx:28` and `:59` use `<div role="group" aria-label=...>`. `getByRole("region", {name:"แกลเลอรีภาพสินค้า"})` finds nothing. Existing specs pass because they use group. Either change the role or amend the AC; a human decides.

## Test hygiene notes
- `tests/qa.spec.ts:10` (P-01 own check) now fails: it expects `/product/sample-001/` to carry noindex, which was true before P-02. It is a stale test, not a product bug, and is outside `pnpm test`. I did not edit it.
- R-01 stands; the fix is in the specs (see 05-review.md).
- Added: `tests/qa.p02.spec.ts` and `tests/playwright.qa.p02.config.ts` (run with a server on port 3100: `pnpm exec playwright test -c tests/playwright.qa.p02.config.ts`).

## Requirement gaps
- No AC states the HTTP status of the product 404 (BUG-01).
- No AC for keyboard-only gallery use or touch/swipe; the mobile project matches only *.mobile.spec.ts.
- AC-008 says "region" while the build uses "group" (BUG-02): the AC wording and the role were never reconciled.

## Retest — 2026-12-01, after fix batch F-01, F-02, F-04, F-05, F-06, F-08, F-09, F-10 (commit 183faad)
VERDICT: FAIL
Summary: 9 / 10 re-checked ACs passed | regression: pass | bugs now open: 0 blocker / 0 major / 2 minor (BUG-01 P-01 ruling, unchanged; BUG-03 new)

Commands run, in order (exit codes and output kept in the scratchpad):
- `pnpm typecheck` → exit 0
- `pnpm test` → 8 files, 90 passed
- `pnpm build` → exit 0 (clean build, `next start -p 3100`, PID 51849 stopped by PID afterwards)
- `pnpm exec playwright test` (default config, reused the port 3100 build) → 118 passed, 3 skipped (all 3 are `e2e/secrets.spec.ts` AC-030, env-gated, see below)
- `pnpm exec playwright test e2e/product-description.spec.ts e2e/product-actions.spec.ts --repeat-each=10 --workers=6` → 100 passed, 0 failed
- `pnpm exec playwright test -c tests/playwright.qa.p02.config.ts` → exit 0, 7 passed
- `pnpm exec playwright test -c tests/playwright.qa.config.ts` → exit 0, 8 passed
- Extra: AC-030 secrets spec with `WOOCOMMERCE_CONSUMER_KEY=ck_canary WOOCOMMERCE_CONSUMER_SECRET=cs_canary` (canary build, server stopped by PID, port 3100 free) → 3 passed. The clean build was restored afterwards and port 3100 is free.
- Extra: `pnpm exec playwright test e2e/product-detail.spec.ts e2e/product-gallery.spec.ts e2e/product-quality.spec.ts e2e/product-responsive.spec.ts --repeat-each=5 --workers=6` → 185 passed (checks the specs that still use raw `goto` after F-01).

## AC results (re-check)
| AC ID | was | now | how tested | evidence |
|-------|-----|-----|------------|----------|
| AC-008 | FAIL (BUG-02, group not region) | PASS | e2e/product-gallery.spec.ts:33, region `แกลเลอรีภาพสินค้า`, 4 named thumbnails, aria-current, prev disabled | full run: `✓ AC-008: four images show image 1 ...` (508ms) |
| AC-013 | PASS | PASS | e2e/product-description.spec.ts:11, visible < full, aria-expanded false | full run: `✓ AC-013: sample-005 short description is collapsed ...`; probe: clientHeight 114 < scrollHeight 203 |
| AC-014 | PASS | PASS | e2e/product-description.spec.ts:18, expanded visible = full, label ดูน้อยลง, aria-expanded true | full run: `✓ AC-014 and AC-015: the toggle expands and collapses the text` |
| AC-015 | PASS | PASS | same test as AC-014, collapses again, label ดูเพิ่มเติม, aria-expanded false | same line as above; repeat-each=10: 100/100 |
| AC-023 | PASS | PASS (test-quality note) | e2e/product-detail.spec.ts:117 on sample-004; tests/qa.p02.spec.ts:58 | full run `✓ AC-023: product without brand and descriptions omits those parts`; probe on sample-004: testid 0, #short-description 0, h2 รายละเอียดสินค้า 0, dt แบรนด์ 0. No test asserts the testid count is 1 on a product that has a short description (see notes) |
| AC-027 | FAIL (BUG-02) | PASS | e2e/product-gallery.spec.ts:86 (true accessible names via toHaveAccessibleName) and e2e/product-quality.spec.ts:28 for sample-001 and sample-005 (one h1, Thai names) | `✓ AC-027: every gallery control has its Thai accessible name`; `✓ AC-027: sample-001 ...`; `✓ AC-027: sample-005 ...`; probe: DOM `querySelectorAll("h1")` = 1 on sample-001, sample-005 and sample-004 |
| UX-001 | PASS | PASS | e2e/product-actions.spec.ts:66 (1366x768, h1, price, both buttons within 768 px) and e2e/product-detail.spec.ts:130 (360x800 and 1366x768) | `✓ UX-001: h1, price and buttons inside 768 px at 1366x768`; `✓ UX-001: h1 and price are above the fold at 360x800 and 1366x768` |
| UX-008 | PASS (bound was 4 x lh + 2) | FAIL against the written formula | e2e/product-description.spec.ts:31, bound changed by F-05 to 4 x lh + 12 + 2 | spec passes, but the literal formula does not hold: visible 114 px > 104.4 px (see BUG-03). Collapsed text does show exactly 4 whole lines (see below) |
| UX-011 | FAIL in the prior pass (R-01, hidden copy) | PASS | e2e/product-actions.spec.ts:78 (360 and 1280), e2e/product-detail.spec.ts:157 | `✓ UX-011: order of parts at 360 px`, `✓ UX-011: order of parts at 1280 px`; DOM-order check FOLLOWING for each consecutive pair present (F-09a); repeat-each=10: 100/100 |
| P-01 AC-021 (/product/nope/) | PASS | PASS | e2e/states-notfound.spec.ts:46 (`/product/nope/`), tests/qa.spec.ts:10 (switched to /product/nope/ by F-04) | full run `✓ AC-021: /product/nope/ shows the 404 page with noindex`; qa p01 run `✓ AC-021 own check ...`; probe: `/product/nope/` HTTP 200, robots noindex, h1 ไม่พบหน้าที่ต้องการ (200 is the P-01 ruling) |

### UX-008 — the 4-line question, answered with measurements
Yes, the collapsed text still shows exactly 4 whole lines, at 360 px and at 1280 px.
- Line-height 25.6 px. Collapsed `#short-description` clientHeight 114 px (box 114.375 px), which is 4 × 25.6 = 102.4 px plus the 12 px `mt-3` gap before the second paragraph.
- Counting text rows by clustering the text rects: 4 rows sit fully inside the box at both widths. At 360 px a fifth row's line box begins 0.8 px above the bottom edge; the screenshot (scratchpad probe/collapsed-360.png) shows no ink from that fifth line, only 4 full lines with the last one ending in "ช่วย..." and the ดูเพิ่มเติม button below.
- The written formula is `≤ 4 × line-height + 2 px` = 104.4 px. The collapsed box is 114 px, so the literal criterion fails by 9.6 px. The spec bound was raised by 12 px for the paragraph gap, so the test now encodes the implementation, not the criterion text. The human needs to decide: amend the UX-008 wording to allow the paragraph gap or count lines, or remove the gap inside the clamp.
- The button is 44 px or more and focus stays on it (the spec's other assertions pass).

## End-to-end flows tested
| flow | tasks involved | result |
|------|----------------|--------|
| listing card → product → toggle → breadcrumb back (tests/qa.p02.spec.ts:3) | P-01 listing, P-02 product, breadcrumb | PASS (7 / 7 qa.p02 pass, in the run above) |

## Bugs found (this pass)
### BUG-03 — [minor] Collapsed short description is 114 px, the UX-008 formula allows 104.4 px (from UX-008)
- Reproduce: `pnpm build && pnpm exec next start -p 3100`; open `/product/sample-005/` at 360 px wide; read `#short-description` `clientHeight` (114) and `getComputedStyle(...).lineHeight` (25.6px). Compare with 4 × 25.6 + 2 = 104.4.
- Got / expected: 114 px visible, 4 whole lines plus one 12 px paragraph gap. Expected: ≤ 104.4 px as written in UX-008, or the wording amended to match what the human decides.
- Likely source file: `src/components/product/CollapsibleHtml.tsx` (line-clamp-4 applies to a wrapper that contains RichText paragraphs with their own 12 px margin) and `e2e/product-description.spec.ts:37` (bound raised to `4 * lineHeight + 12 + 2` by F-05, so the spec passes at 114 px).
- Not a 5-line or half-line defect: 4 lines are shown whole.

## Test hygiene and requirement notes (no bug, not counted in the verdict)
- AC-023 testid: `e2e/product-detail.spec.ts:124` asserts `getByTestId("short-description")` count 0 on sample-004, but no test asserts count 1 on a product that has a short description (the probe shows sample-005 has 1). If the testid were renamed, the check would pass vacuously. Add a positive control.
- F-01 scope: the helper is used in product-description and product-actions, as the fix list said. The fix text also says "every product spec that measures or locates content right after goto". Raw `goto` followed by measuring remains in `e2e/product-detail.spec.ts` (UX-001 lines ~130-145, UX-011 ~157-161, UX-012 ~190), `e2e/product-gallery.spec.ts` (AC-022 lines ~63-76), `e2e/product-responsive.spec.ts` (10, 23) and `tests/qa.p02.spec.ts`. Those specs passed 185 / 185 under repeat-each=5 with 6 workers, so I saw no flake. The fix is only partly applied.
- AC-030 (secrets): the canary spec passes, but no file under `src` reads WOOCOMMERCE_CONSUMER_* yet (grep empty), and the canary string is not in the build output. The guard cannot fail until a real WooCommerce client exists. The 3 skipped tests in the default run are this env-gated spec. They were run with the canary env in this pass and passed 3 / 3.
- The 404 page for a missing product has two identical `<meta name="robots" content="noindex">` tags (observed on /product/nope/). Harmless, noted only.
- BUG-01 (soft 404, HTTP 200) remains as the P-01 ruling. Not reopened.

## Still failing
- UX-008 — BUG-03 (minor): collapsed 114 px vs the written 104.4 px formula. Visible text is 4 whole lines. Needs a human decision on the criterion or the product.
