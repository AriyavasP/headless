# Fixes: apply-live-design — batch 1 (GATE 2, 2026-12-01)

Chosen by the owner at GATE 2: F-01, F-03, F-04, F-06, F-07, F-08, F-09, F-13, F-17. Every finding below is in this one batch.
Not in this batch (recorded by the orchestrator, no code): F-02 (amendment A-02 in `03-tasks.md`), F-05 (AC-023 amended to allow `cdn.1577shop.co.th`), F-12 (`.agent/project.md` Styling line), F-16 (UX-009 amended to allow 2 px). Deferred: F-10, F-11, F-14, F-15.
Sources: `05-review.md` (R-), `07-ux-audit.md` (U-), `04-test-report.md` (BUG-). Rulings: `.agent/project.md` → "Decisions made", rows "apply-live-design GATE 2" and "Logo".

## F-01 [major] Pagination wraps onto two rows at 360 (R-01, U-01, BUG-01)
- Where: `src/components/catalogue/Pagination.tsx:10` (and :21); test `e2e/design-listing.spec.ts:221-223`.
- Problem: on `/products/?page=2` at 360 x 800 the row needs ~351 px but has 330, so ถัดไป wraps alone onto a second row. The existing `row.width <= 330` check cannot fail, because the list is capped at the container width and wraps instead of growing.
- Fix: make the whole row fit in 330 px below `lg` with every target still at least 44 x 44 — e.g. hide the prev/next arrow icons below `lg` (review measured ~311 px) or reduce the prev/next padding and the gap below `lg` (ux). Keep the accessible names ก่อนหน้า / ถัดไป. Change the test to assert one row: every pagination link has the same top, and the list height is at most one item height + 1 px, at 360 on pages 1, 2 and 3.
- Must satisfy: AC-017, UX-010, UX-001 (44 x 44 at 360, 24 x 24 at 1280), AC-011. qa's `tests/qa.live-design.spec.ts` "AC-017 / R-01" (run with `-c tests/playwright.qa.live.config.ts` against `next start -p 3100`) must pass.

## F-03 [minor] Tailwind scans docs, agent notes and tests (R-08)
- Where: `src/app/globals.css:1`.
- Problem: Tailwind v4 automatic source detection reads `docs/`, `.agent/` and test files. Class-like text there broke `pnpm dev` once today ("Parsing CSS source code failed"), and the shipped CSS contains `.max-w-7xl`, `.sm\:flex-1` and `.outline-none`, which AC-005 forbids, generated from test strings.
- Fix: add `@source not` rules (paths relative to `globals.css`) so Tailwind ignores `docs/`, `.agent/`, `e2e/`, `tests/` and `*.test.ts(x)` files; keep `src/` scanned. Then confirm the built CSS (`.next/static/**/*.css`) contains none of `max-w-7xl`, `sm\:flex-1`, `outline-none`, and `pnpm build` prints no "Expected identifier in class selector" warning.
- Must satisfy: AC-005; `pnpm dev` serves `/products/` without a CSS error.

## F-04 [minor] Photo download script follows redirects, no timeout (R-04)
- Where: `scripts/fetch-mock-photos.mjs:33`.
- Problem: `fetch` follows redirects, so a redirect can leave the host allow-list; there is no timeout.
- Fix: `redirect: "error"` and `signal: AbortSignal.timeout(15000)`; keep the allow-list (hosts `1577shop.co.th`, `cdn.1577shop.co.th`; path `/wp-content/uploads/`), the image content-type check and the 200 KB cap. Do not re-download the photos (the script must still `skip` existing files).
- Must satisfy: AC-022, AC-023 (as amended at GATE 2).

## F-06 [minor] Logo sits 40 px in from the content edge at 1280 (U-02)
- Where: `src/components/shell/Header.tsx:17-19`.
- Problem: the empty MobileMenu wrapper stays in the flex row from `lg` and `lg:gap-10` puts 40 px in front of the logo (logo x = 80, content edge x = 40).
- Fix: hide the wrapper itself from `lg` up so the logo starts at the content edge.
- Must satisfy: AC-010 (order logo, nav, icons at 1280), AC-009 (mobile layout unchanged). Add an assertion: at 1280 the logo's left edge equals the `container-page` content edge (±1 px).

## F-07 [minor] Gap above the price on one-line titles (U-03)
- Where: `src/components/catalogue/ProductCard.tsx:23-26`.
- Problem: the title reserves two lines (`min-h-[45px]`), so one-line titles leave ~40 px of empty space above the price (8 of 12 cards). The live site keeps the price right under the title.
- Fix: keep price tops aligned across a row (AC-014) without a visible gap under one-line titles — e.g. the title sits at the bottom of its reserved box, or the price block uses `mt-auto` in a full-height flex card with the title's reserved height removed. Choose the variant that keeps AC-014 "price tops aligned in a row" true; the gap between title text and price must be 10 px (±1) on every card.
- Must satisfy: AC-014, AC-015, UX-006 (2-line clamp, full name in the link's accessible name).

## F-08 [minor] Fifth line's tone marks peek under the collapsed short description (U-04)
- Where: `src/components/product/CollapsibleHtml.tsx:13`.
- Problem: on `sample-005` at 360 the paragraph gap inside the 4-line clamp lets a sliver of the fifth line show under the ellipsis.
- Fix: clip the collapsed box at the amended UX-008 height (4 × line-height + one 12 px paragraph gap) with overflow hidden, so nothing of the fifth line is visible; expanded state unchanged.
- Must satisfy: P-02 UX-008 as amended (collapsed text at most 4 whole lines, box ≤ 4 × lh + 12 + 2 px, button ≥ 44 px, focus stays on the button), AC-013/014/015 of P-02, this feature's UX-008.

## F-09 [minor] `:focus-visible` rules are outside `@layer base` (R-05)
- Where: `src/app/globals.css:63-71`; `src/components/catalogue/ProductCard.tsx:13`.
- Problem: the unlayered `:focus-visible` rules beat utilities, which forced `focus-visible:-outline-offset-2!` on the card (same problem A-01 fixed for headings).
- Fix: move the `:focus-visible` and `.on-navy :focus-visible` rules into `@layer base` (keep `.on-navy` winning over the plain rule, and keep the reduced-motion block as it is), then drop the `!` from `ProductCard.tsx`. The inset card ring stays (owner ruling: deliberate exception to DESIGN s3's 2 px offset, so neighbouring rings do not overlap).
- Must satisfy: UX-002, AC-011; `grep -rn -- '-outline-offset-2!' src` finds nothing.

## F-13 [minor] Dead hit-area check for the show-more button (R-10)
- Where: `e2e/design-hit-focus.spec.ts:121-122`.
- Problem: the check looks for a button named "แสดงเพิ่ม"; the real label is "ดูเพิ่มเติม" (`strings.showMore`). It sits inside an `if`, so it never runs.
- Fix: use the real label (read the string, do not import config values the AC checks — hard-code "ดูเพิ่มเติม") and remove the `if` so the check must find the button.
- Must satisfy: AC-011.

## F-17 [minor] Logo image instead of the text wordmark (owner, GATE 2)
- Where: `src/components/shell/Logo.tsx`; new file under `public/brand/`.
- Problem: the header shows the text wordmark `1577shop`; the live site shows its logo image ("1577Shop.co.th" with a cart). OQ-6's default is superseded by the owner's ruling.
- Fix: download the logo once from the live site's public header (`ui-designer` found `https://cdn.1577shop.co.th/wp-content/uploads/2026/08/150.webp`, shown ~110 px wide — confirm from the public HTML of the home page header, never `/wp-json/`) into `public/brand/` and commit it; record the source URL in the commit message. Dev, build and tests read only the local file. Render it inside the existing home link with a meaningful `alt` (e.g. `1577shop`) so the link's accessible name is unchanged in meaning; keep the link's hit area (44 px high below `lg`), centred at 360 and at the content edge at 1280; reserve its width and height so it causes no layout shift (UX-004). Update any test that asserted the wordmark text.
- Must satisfy: AC-008, AC-009, AC-010, AC-011, UX-001, UX-004; host guard in `e2e/fixtures.ts` (no foreign request).

## Definition of done for the batch
- `pnpm typecheck && pnpm build` pass with no "Expected identifier in class selector" warning; `pnpm test` passes.
- Full `pnpm exec playwright test` passes (current baseline 193 passed, 3 skipped).
- qa configs pass against `pnpm build && pnpm exec next start -p 3100`: `-c tests/playwright.qa.config.ts`, `-c tests/playwright.qa.p02.config.ts`, `-c tests/playwright.qa.live.config.ts` (the last one is 5/1 today; must be 6/6). Stop the server by its `next-server` PID.
- Never use `git stash`. Never touch anything listening on port 3000 (the owner's dev server).
