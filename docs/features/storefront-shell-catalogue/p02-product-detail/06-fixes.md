# Fix batch 1 — storefront-shell-catalogue/p02-product-detail

Chosen by the owner at GATE 2 (2026-12-01): F-01, F-02, F-04, F-05, F-06, F-08, F-09, F-10.
Left as decided: F-03 (soft 404 with HTTP 200 — P-01 ruling), F-07 (whole-description scroll container — GATE 1 decision; design s1 forbids rewriting the HTML). Do not change either.

Full finding text: `05-review.md` (R-), `07-ux-audit.md` (U-), `04-test-report.md` (BUG-), all in this folder.
Project conventions: `.agent/project.md` (styling tokens only; e2e assertions scoped to the element under test with hard-coded AC values; stop `next-server` by PID, never `kill %1`; leave port 3100 free).

## F-01 — major — review R-01 (+ qa: UX-011 red)
- Where: `e2e/product-description.spec.ts:13`, `:34-36` · `e2e/product-actions.spec.ts:69`, `:82`, `:85`
- Problem: since T-008 added `src/app/product/[slug]/loading.tsx`, the product arrives streamed inside a hidden `<div hidden id="S:0">` and is revealed after `load`. These specs read `page.locator("#short-description")` / `page.locator("h1")` straight after `goto`, so they can measure the hidden copy (heights 0/0, `boundingBox()` null). Fails 23/30 under load; UX-008 can pass vacuously.
- Fix: a shared helper (in the spec files or `e2e/fixtures.ts`) that, after each `goto` to a product page, waits for `page.getByRole("heading", { level: 1 })` to be visible; use it in every product spec that measures or locates content right after `goto`, and replace `page.locator("h1")` with the role locator in those places. No product code change.
- Must satisfy: AC-013, AC-014, AC-015, UX-001, UX-008, UX-011. Prove it: `pnpm exec playwright test e2e/product-description.spec.ts e2e/product-actions.spec.ts --repeat-each=10 --workers=6` passes with 0 failures.

## F-02 — minor — qa BUG-02
- Where: `src/components/product/ProductGallery.tsx:28`, `:59`
- Problem: the gallery is `role="group"`; AC-008 says "a region named แกลเลอรีภาพสินค้า".
- Fix: `role="region"`, keeping the accessible name แกลเลอรีภาพสินค้า (from `strings.ts`) on both branches; update any spec that queries the gallery by `group`.
- Must satisfy: AC-008, AC-027.

## F-04 — minor — qa note
- Where: `tests/qa.spec.ts:10`
- Problem: P-01's qa test expects noindex/404 on `/product/sample-001/`, which is now a real product page.
- Fix: use `/product/nope/` (same change T-010 made in `e2e/states-notfound.spec.ts`).
- Must satisfy: P-01 AC-021 (404 content + noindex) on an unknown product slug.

## F-05 — minor — ux U-01
- Where: `src/components/product/CollapsibleHtml.tsx:13`
- Problem: collapsed text ends in a half-clipped line — `max-h-[6.4em]` does not land on a line boundary once paragraph gaps are counted.
- Fix: `line-clamp-4` on the collapsed wrapper, or a fade-out over the last line (token colours only). The cut must not show half a line.
- Must satisfy: AC-013 (collapsed visible height < full height), AC-014, AC-015, UX-008 (collapsed ≤ 4 lines, button ≥ 44 px, focus stays on the button).

## F-06 — minor — ux U-02
- Where: `src/components/product/ProductDetail.tsx:58-75`
- Problem: in the details list, the หมวดหมู่ label and its link sit about 9 px apart vertically at 360 px (the link has `min-h-11`).
- Fix: `items-baseline` on the row (or equivalent) so label and value share a baseline; keep the 44 px link target.
- Must satisfy: AC-004, UX-010/UX-011 layout unchanged otherwise.

## F-08 — minor — ux U-04
- Where: `src/components/product/Breadcrumb.tsx:23`
- Problem: breadcrumb links are 20 px high at 1366 px, under the 24 px minimum in `02b-ux.md` section 7.
- Fix: `lg:min-h-6` (keep the 44 px minimum below lg).
- Must satisfy: 02b-ux.md section 7 target sizes; UX-002.

## F-09 — minor — review R-02
- Where: `e2e/product-actions.spec.ts:78-103`, `e2e/product-detail.spec.ts:125`
- Problem: (a) UX-011 only compares bounding boxes; DOM order of gallery and buttons is never checked. (b) AC-023's "no short-description block" check is keyed to a Tailwind class string, so it passes whether or not a block renders.
- Fix: (a) in the UX-011 loop assert `compareDocumentPosition` FOLLOWING for each consecutive pair: breadcrumb, gallery, h1, price, add-to-cart button, `#short-description`, description section (as `product-detail.spec.ts:167-174` does). (b) assert on content: e.g. give the short-description wrapper a `data-testid` in `ProductDetail.tsx` and assert count 0 on `sample-004`.
- Must satisfy: UX-011, AC-023.

## F-10 — minor — review R-03
- Where: `docs/features/storefront-shell-catalogue/p02-product-detail/02-design.md:14` · `e2e/product-quality.spec.ts:11`
- Problem: the design's "Wide content" row says `[&_table]:block [&_table]:overflow-x-auto`, which is not what was built; the spec comment says networkidle never fires on product pages, which is false.
- Fix: update the design row to what `RichText.tsx` does (table-presence → focusable `overflow-x-auto` group container labelled `tableLabel`, `[&_table]:[overflow-wrap:normal]`) and log it in design section 9; correct the comment. Change nothing else in the design.
- Must satisfy: none (documentation).

## Done when
- `pnpm typecheck && pnpm build` and `pnpm test` pass.
- Full `pnpm exec playwright test` passes (0 failed), plus the F-01 repeat run above.
- `pnpm exec playwright test -c tests/playwright.qa.p02.config.ts` and the P-01 `pnpm exec playwright test -c tests/playwright.qa.config.ts` (includes `tests/qa.spec.ts`) pass.
- One commit (Conventional Commits, trailer `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`); do not commit `.agent/state.md` or this folder's 04/05/07 reports.
