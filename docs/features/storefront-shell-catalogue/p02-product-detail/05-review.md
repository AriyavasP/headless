# Review: storefront-shell-catalogue / p02-product-detail — 2026-12-01
VERDICT: CHANGES-REQUESTED
Findings: 0 blocker / 1 major / 2 minor
Reviewed: 30 files across tasks T-001..T-010 (`git diff 8cc6a36..43453d5`; `.agent/state.md` is orchestrator state and was not reviewed)

## Findings
### R-01 — [major][tests][95] e2e/product-description.spec.ts:13 (the two full-suite failures)
Problem: This is a spec defect, not a product defect. T-008 added `src/app/product/[slug]/loading.tsx`, so every product page now streams. The skeleton is sent first and the product is sent in React's hidden segment `<div hidden id="S:0">`. React 19.3's `$RC` then reveals it in a later `requestAnimationFrame` or throttled `setTimeout`, which can run after the `load` event that `page.goto` waits for. These specs read the DOM straight after `goto` with locators that do not wait and can match hidden elements (`page.locator("#short-description")`, `page.locator("h1")`). So they read the hidden copy: `clientHeight` and `scrollHeight` are both 0, and `boundingBox()` returns null. Reproduced: `--repeat-each=10 --workers=6` on `product-description.spec.ts:11` and `product-actions.spec.ts:78` failed 23 of 30 runs. A load-free single run passed. A probe right after `goto` found `#short-description` inside `[hidden]` with the skeleton still present. Once the h1 was visible, the same element measured 102 px visible against 178 px full. The other specs pass because they use `getByRole` (which skips hidden elements), scope to `main`, or wait on a web-first assertion first. Same pattern, all locations:
- `e2e/product-description.spec.ts:13` — AC-013, the reported failure.
- `e2e/product-description.spec.ts:34-36` — UX-008. While the copy is hidden, `visible` is 0, so `<= 4 * lineHeight + 2` passes without testing anything.
- `e2e/product-actions.spec.ts:82` and `:85` — UX-011, `page.locator("h1")` and `page.locator("#short-description")`. This is the reported "y() returned null".
- `e2e/product-actions.spec.ts:69` — UX-001, `page.locator("h1")`. Failed 2 of 4 under the same load.

Fix: after every `page.goto` in these two specs, add `await expect(page.getByRole("heading", { level: 1 })).toBeVisible();`. Put it in a shared `openProduct(page, slug)` helper next to `heights` / `area` and call that instead of `page.goto`. Also replace `page.locator("h1")` with `page.getByRole("heading", { level: 1 })` at `product-actions.spec.ts:69` and `:82`. Leave product code unchanged: the streamed skeleton is what AC-018 requires.
Ref: AC-013, UX-008, UX-011, UX-001 / T-006, T-007, T-008, T-010 DoD (full suite passes)

### R-02 — [minor][tests][85] e2e/product-actions.spec.ts:78-103, e2e/product-detail.spec.ts:125
Problem: Two places where a test would not catch the defect it is meant to catch.
(a) UX-011 says "DOM order equals visual order at both widths", and the T-007 DoD asks for it with the gallery and buttons included. The actions spec only compares `boundingBox` y and x. The DOM-order check in `product-detail.spec.ts:167-174` predates the gallery and buttons and does not include them. So a CSS `order-*` reordering of the gallery or the buttons would go unnoticed.
(b) AC-023's "no short-description block" is checked with `page.locator('main [class*="[&_ul]:list-disc"]')`, which is tied to one Tailwind class string. If `RichText`'s classes change, the count is 0 anyway and the test passes whether or not a block renders.

Fix: (a) In the UX-011 loop, collect element handles for crumb, gallery, h1, price, add button, `#short-description` and the description section. Assert `compareDocumentPosition(...) & Node.DOCUMENT_POSITION_FOLLOWING` for each consecutive pair, as `product-detail.spec.ts:167-174` already does. (b) Assert on content instead: the info column (`h1(page).locator("xpath=..")`) has no text from another product's short description, and has `#short-description` count 0 with no `p` after the price row. Or give the short-description wrapper a `data-testid` (P-01 already uses `data-testid` in skeletons) and assert that it has count 0.
Ref: UX-011, AC-023 / T-004, T-007

### R-03 — [minor][convention][85] docs/features/storefront-shell-catalogue/p02-product-detail/02-design.md:14, e2e/product-quality.spec.ts:11
Problem: Docs and comments no longer match what was built. (a) The design's "Wide content" row still prescribes `[&_table]:block [&_table]:overflow-x-auto`. The task (T-004) and the code use a focusable `role="group"` scroll container plus `[&_table]:[overflow-wrap:normal]`, and the GATE 1 decision in project.md points to T-004. (b) `product-quality.spec.ts:11` says `"networkidle" never fires` on the product page. But `product-actions.spec.ts:11` (AC-005, sample-001) and `product-states.spec.ts:93` (AC-020) wait for `networkidle` on product pages and pass. The comment was copied from the P-01 listing context and is false here.
Fix: (a) Change 02-design.md row "Wide content" to read: "`RichText`: `max-w-full`, `[overflow-wrap:anywhere]`, `[&_table]:[overflow-wrap:normal]`, `[&_img]:max-w-full [&_img]:h-auto`; when the HTML contains `<table`, the container gets `overflow-x-auto`, `tabIndex=0`, `role="group"`, `aria-label=tableLabel`". (b) Change the comment at `product-quality.spec.ts:11` to "load plus one settle, matching e2e/network.spec.ts". The waitForTimeout stays, as the T-009 DoD allows.
Ref: T-004, T-009

## Low-confidence notes
- [60] src/components/product/ProductGallery.tsx:415 — slides 2-4 are `loading="lazy"` inside an `overflow-hidden` Swiper. Chrome's lazy loader may treat clipped slides as not intersecting, so each image would only load when it is shown. With `speed={0}` that means an empty white box for a moment on first switch. Not measured; `toBeInViewport` in the gallery spec cannot detect it.
- [60] e2e/product-actions.spec.ts:16-21 — AC-005 asserts `requests` is empty and the URL is unchanged straight after the forced clicks. A handler that sends its request or `router.push` after an `await` could slip past. A short `expect.poll` (or checking again after one animation frame) would make the "sends no request" part of the test able to fail.
- [55] src/components/product/CollapsibleHtml.tsx:154 — the collapsed text is clipped with `overflow-hidden` but stays in the tab order. If an owner's short description has a link below line 4, keyboard focus would land on hidden content. No fixture has a link there.
- [50] playwright.config.ts:25 — all P-02 specs run only on the desktop project (`hasTouch`/`isMobile` off); 360 px tests just resize the viewport. Tapping and swiping the gallery with touch, and mobile viewport-meta behaviour, are never exercised. This follows the T-009 instruction, so it is a coverage gap rather than a defect.

## Checked and clean
- **ACs**: every AC from AC-001 to AC-027 and UX-001 to UX-015 has code in the diff. No file is changed outside the tasks' "files touched". No feature beyond the tasks: no wishlist, quantity or coupon, and buttons are inert with no handler (`ProductActions.tsx` has no `onClick`).
- **Security (OWASP 2025)**: the only `dangerouslySetInnerHTML` in `src` is `RichText.tsx:25`. It renders product HTML unsanitised, which the owner decided (project.md "Decisions made"; re-confirm at staging). No new or unpinned dependency (`package.json` is not in the diff; Swiper was already in the stack). No secrets. `error.tsx` is unchanged and AC-019 and AC-021 assert that no internal text leaks. Category and breadcrumb links are relative paths built from the slug. Routes are public by design, so there is no IDOR surface.
- **Finance profile (section 5)**: no money arithmetic, float money, or tax and currency literals were added. Prices still go through `getPriceDisplay` and `formatMoney` from P-01. The `PriceView` `className` change leaves the default output unchanged.
- **Correctness**: in `page.tsx`, `cache()` shares one lookup between `generateMetadata` and the page, `params` is awaited, and `null` leads to `notFound()`. `mock-error` and `mock-malformed` throw as P-01's `listProducts` does (the same `mapProduct(MALFORMED_PRODUCT)` statement pattern). `mock-slow` resolves at 1500 ms (unit test). `plainTextLength` and `needsShowMore` match the T-001 spec (unit tests pass). In `ProductGallery`, all hooks are called before the early return for 0 or 1 image, the focus handoff runs before the re-render disables the arrow, and the status line only exists for 2 or more images.
- **Developer-flagged points, judged**:
  - T-004 `[&_table]:[overflow-wrap:normal]`: needed. Without it the inherited `overflow-wrap:anywhere` breaks the cells, the table fits, and UX-012's "scrolls inside a focusable container" cannot be met. It stays inside `RichText.tsx`, a touched file, so it is not scope creep. The stale design row is R-03.
  - T-004 DoD `wc -l`: the plan line has a defect (BSD `wc` pads its output) with no code impact. I checked: exactly one file uses `dangerouslySetInnerHTML`.
  - T-005 choices: `speed={0}` matches UX "switching images has no animation". `aria-hidden` is on off-screen slides, which hold no focusable content. `data-testid="gallery-box"` and plain `rounded` follow P-01 (`ProductGridSkeleton.tsx` uses both). No raw palette colours, no `max-w-7xl`.
  - T-007: `click({force:true})` is needed because Playwright treats `aria-disabled` as not enabled. The outline-style check is enough: Chrome's own focus ring computes to `auto`, so `solid` can only come from the `globals.css` `:focus-visible` rule. See the low-confidence note on request timing.
  - T-009: dropping AC-024's h1 height check is acceptable. The AC asks for "fully visible inside the page width", the width check is kept, and a 2 px Thai glyph overflow is still visible.
- **Seams between tasks**: `ProductGallery`, `CollapsibleHtml`, `ProductActions` and the skeleton plug into `ProductDetail` in the order of `02b-ux.md` (buttons under the price row). Strings come from one `strings.ts`. The skeleton and gallery boxes share the square sizing, and the UX-007 specs pass. No dead slots or code left behind by earlier tasks.
- **Verification run**: `pnpm test` (90 passed), `pnpm typecheck` (clean). The product specs were stress-run with `--repeat-each=4 --workers=6`: only the R-01 locations failed. The server I started was stopped by its `next-server` PID.

## Not reviewed
- The full two-project `pnpm exec playwright test` run was not repeated. Only the P-02 specs were stress-run on the desktop project.
- I did not check the server log line for AC-021 at runtime; it rests on the `MappingError` unit test, as T-008 planned.
- No visual comparison with `docs/ux/screens/current-product.png`.
- `.agent/state.md` (orchestrator state, not product code).
