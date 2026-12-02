# Review: apply-live-design — 2026-12-01
VERDICT: CHANGES-REQUESTED
Findings: 0 blocker / 2 major / 10 minor
Reviewed: 48 source, test and script files across T-001..T-022 (`git diff c81d3de..HEAD` + working tree); 65 photo binaries (32 webp added, 33 svg deleted) checked only through the manifest and tests
Library: git-pr-reviewer (checklist only). Profile: finance, sections 1 and 5 (no money arithmetic or money data in this diff; prices still come from `formatMoney` over Woo data, unchanged)
Verification run by the reviewer: `pnpm typecheck` (ok), `pnpm vitest run` (107 passed), and a Playwright measurement script against the existing `.next` build of HEAD on port 3197. The server was stopped by its PID afterwards. The full e2e suite was not re-run.

## Findings

### R-01 — [major][correctness][85] src/components/catalogue/Pagination.tsx:10, e2e/design-listing.spec.ts:221-223
Problem: at 360, the pagination on `/products/?page=2` does not fit on one row. Measured: the `ul` is 330 x 92 and ถัดไป wraps to a second line (prev 112 + 3 x 44 + next 91 + 4 gaps = 351 px > 330). UX-010 says "the whole row fits in 330 px". The test cannot catch this: the `ul` sits in a `flex justify-center` nav, so its width is capped at the container and it wraps instead of growing, which makes `row.width <= 330` true in every case. The UX audit's U-01 reports the same defect; merge the two in triage.
Fix: in `Pagination.tsx`, render the chevrons as `<PrevIcon className="hidden size-4 lg:inline" />` and `<NextIcon className="hidden size-4 lg:inline" />`. This saves 40 px and gives about 311 px at 360. In `design-listing.spec.ts`, replace the `row.width` check with: every `nav a` has the same rounded `y`, and the `ul` height is at most `size + 1`.
Ref: UX-010, AC-017 / T-011

### R-02 — [major][scope][95] edits outside a task's "files touched"
Problem: six files were changed by tasks that did not list them:
- `e2e/responsive.spec.ts:29,39` (T-009). Price bottoms became price tops. This file is also missing from requirements s1's table of tests allowed to change, so AC-029 ("no other existing test weakened") is technically breached.
- `e2e/product-actions.spec.ts:119` (T-014). 1216 became 1200. The file belongs to T-015.
- `src/components/shell/Footer.tsx:8`, `src/components/product/ProductDetail.tsx:34,91`, `src/components/catalogue/PriceView.tsx:20`, `src/components/shell/IconButton.tsx:18`, `src/components/product/RichText.tsx:9` (T-018). These are AC-006 line-height fixes. T-018 only allows edits to files that the static scan flags.
- `src/components/shell/Logo.tsx:6` and `src/components/catalogue/ProductCard.tsx:13` (T-019). Neither is on T-019's fix list.

Each edit is justified by an AC value that DESIGN changed, and the T-018 and T-019 commits list them. The T-009 and T-014 commit messages do not.

`e2e/shell-header.spec.ts` (T-003) is not in this list: T-003's DoD explicitly allows spec edits caused by the token change, and its commit lists them.
Fix: no code change. Record an amendment `A-02` in `03-tasks.md` "Amendments" that names these files, the task that edited each one and the AC that forced it, and add `e2e/responsive.spec.ts` (UX-005 price alignment, AC-014) to requirements s1's table. If the human rejects any edit, revert that hunk.
Ref: AC-029 / T-009, T-014, T-018, T-019

### R-03 — [minor][spec-deviation][90] src/lib/woocommerce/mock/photos.json:4-128, src/lib/woocommerce/mock/photos.test.ts:8, scripts/fetch-mock-photos.mjs:22
Problem: AC-023, design s2's "Script contract" and the s8 threat model all name only `1577shop.co.th`. Every manifest source is on `cdn.1577shop.co.th`, and both the script and the test allow-list that host. AC-023 is therefore not met as written, and no owner ruling is recorded. T-001's DoD also asked for the source pages to be listed, including "one product page"; the commit lists only listing pages 1-3.
Fix: the owner rules on the host. If accepted, amend AC-023 and design s8 to read "`1577shop.co.th` or `cdn.1577shop.co.th`" and add a "Decisions made" row in `.agent/project.md`. If rejected, re-source the 32 URLs from `1577shop.co.th/wp-content/uploads/` and drop `cdn.` from both allow-lists.
Ref: AC-023 / T-001

### R-04 — [minor][security-hardening][95] scripts/fetch-mock-photos.mjs:33
Problem: `fetch` follows redirects by default, and the host/path allow-list is checked only on the requested URL. A manifest URL on an allowed host that redirects elsewhere is therefore downloaded, so design s8's claim that "a swapped URL cannot pull other content into the repo" does not hold. There is also no timeout, so a stalled response hangs the script.

Why this is not a blocker: the script is dev-only and was run once by hand. Its output is committed and checked by `photos.test.ts` (raster, ≤ 200 KB). Exploiting it needs control of the owner's own CDN, and that control already lets an attacker serve any image directly.
Fix: `fetch(url, { redirect: "error", signal: AbortSignal.timeout(15_000), headers: { "User-Agent": "Mozilla/5.0" } })`.
Ref: design s2 "Script contract", s8 / T-001

### R-05 — [minor][convention][90] src/app/globals.css:63-71, src/components/catalogue/ProductCard.tsx:13
Problem: `:focus-visible` and `.on-navy :focus-visible` are still unlayered, so they beat every Tailwind utility. That is why ProductCard needs `focus-visible:-outline-offset-2!`, the same class of defect A-01 fixed for headings. The inset ring (offset -2) also departs from binding DESIGN s3 ("focus ring on the link, 2 px navy, offset 2 px"), and the departure is not recorded through the design lane. It was needed because adjacent card links touch (`gap-x-0`), so +2 rings overlap (UX-002).
Fix: move both focus rules into the existing `@layer base { ... }` block in `globals.css`, change ProductCard to `focus-visible:-outline-offset-2` (no `!`), and record the card ring offset as a DESIGN s3 change (design lane, or a "Decisions made" row).
Ref: UX-002, A-01 / T-019, T-022

### R-06 — [minor][seam][90] src/components/catalogue/PriceView.tsx:14,18,20, src/components/product/ProductDetail.tsx:34
Problem: the contract is split between a prop and `className`. `size="detail"` (T-009) styles only the sale branch, while the single-price branch (line 14) ignores `size`. ProductDetail (T-014) therefore passes `text-price leading-normal lg:text-price-lg` again through `className`, so the same classes sit on the wrapper and on the sale span. A future `size="detail"` caller without that `className` gets a 15 px single price.
Fix: in PriceView, define `const detailSale = "text-price leading-normal lg:text-price-lg"` and apply it to the single-price span (line 14) and the sale span (line 20) when `size === "detail"`. Remove `className="text-price leading-normal lg:text-price-lg"` from `ProductDetail.tsx:34`.
Ref: AC-019, AC-006 / T-009, T-014, T-018

### R-07 — [minor][convention][85] src/app/globals.css:25-32, src/components/shell/Footer.tsx:8, src/components/product/ProductDetail.tsx:91, src/components/product/RichText.tsx:9-11
Problem: the type tokens disagree with AC-006, so components patch around them.
- The headings use `text-md`, whose line-height is 1.6, so `leading-[1.4]` is repeated in three places.
- `--text-price--line-height` and `--text-price-lg--line-height` (1.4) are always overridden by `leading-normal` (non-heading text must be ≥ 1.5), so those token values are dead.
- RichText sets `leading-[1.4]` with `[&_:is(h1,...,h6)]:` but enumerates six variants each for `text-base`, `font-semibold` and `mt-[15px]`.
Fix:
- In `globals.css`, set the price and price-lg line-heights to `1.5` and drop `leading-normal` from PriceView and ProductDetail.
- Add `--text-heading-sm: 16px; --text-heading-sm--line-height: 1.4` and use `text-heading-sm` in place of `text-md leading-[1.4]` in Footer and ProductDetail. These are token changes, so route them through the design lane.
- In RichText, use `[&_:is(h1,h2,h3,h4,h5,h6)]:text-base`, `…:font-semibold` and `…:mt-[15px]` in place of the 18 enumerated classes.
Ref: AC-006 / T-003, T-016, T-018

### R-08 — [minor][build][95] src/app/globals.css:1
Problem: Tailwind v4's automatic source detection scans `docs/`, `.agent/` and test files.
- The class-like text `[&_h1..h6]` in `03-tasks.md` (line 370) makes `pnpm build` warn. Per `.agent/state.md`, it already broke `pnpm dev` once ("Parsing CSS source code failed").
- The shipped CSS (`.next/static/chunks/1edmvjkodv4ha.css`) contains `.max-w-7xl`, `.sm\:flex-1` and `.outline-none`. No component uses them, and they are exactly the classes AC-005 forbids. They come from the docs and from `style-rules.test.ts`.
Fix: after `@import "tailwindcss";` add `@source not "../../docs";`, `@source not "../../.agent";` and `@source not "../**/*.test.ts";` (Tailwind 4.3.5 supports `@source not`).
Ref: AC-005 / T-018

### R-09 — [minor][docs][95] .agent/project.md:52
Problem: the "Styling" convention still tells every agent to use `rounded-card` and `max-w-[1280px]` for page width. Both now fail `src/app/style-rules.test.ts` (AC-005). `03-tasks.md` assigns this edit to the owner, and it has not been made.
Fix (owner): replace the line with: colour tokens `bg-page`/`text-navy`/`text-body`/`text-link`/`text-sale`/`text-muted`/`border-border`/`bg-sky`; radii `rounded-media`/`rounded-pill`; type `text-xs|sm|base|card-title|md|title|price|price-lg`; page width `container-page`; never `rounded-card`, `max-w-[1280px]`, `max-w-7xl`, `shadow-`, `tracking-`, `outline-none` or raw palette colours.
Ref: AC-005 / Coverage row "`.agent/project.md` Styling line"

### R-10 — [minor][tests][95] e2e/design-hit-focus.spec.ts:121-122
Problem: the spec looks up a button named "แสดงเพิ่ม", but the label is "ดูเพิ่มเติม" (`strings.showMore`, `src/config/strings.ts:36`). Because the assertion is wrapped in `if (await show.isVisible())`, it never runs. `design-product.spec.ts:167-179` covers the same check, so there is no coverage hole, only a dead check.
Fix: delete lines 119-125 (the breadcrumb and show-more part is fully covered by `design-product.spec.ts` "AC-011"). If you keep them, use `getByRole("button", { name: "ดูเพิ่มเติม", exact: true })` without the `if`.
Ref: AC-011 / T-019

### R-11 — [minor][tests][85] e2e/design-tokens.spec.ts:22-27,95, e2e/design-product.spec.ts:210-223
Problem: three coverage gaps.
- No test reaches AC-006 on a detail sale + struck price, because `sample-001` has a single price. The reviewer measured `sample-002`: sale 24/36 px at 360 and 26/39 at 1280, `del` 18/27, so it passes today but nothing protects it.
- The AC-028 test does not assert "uses the container of AC-003".
- AC-002's Prompt check reads a synthetic probe span whose comment ("built in a later task") is stale. The real footer h2s are checked in the T-022 test.
Fix:
- Add `"/product/sample-002/"` to the AC-006 path list at line 95.
- In the AC-028 test, assert that the `[aria-busy="true"]` element's content box starts at x=15 with width 330 at 360, and at x=40 with width 1200 at 1280.
- Replace the probe with `footer h2` and delete the stale comment.
Ref: AC-002, AC-006, AC-028 / T-004, T-017, T-018

### R-12 — [minor][convention][85] src/components/product/ProductGallery.tsx:28,59,97, src/components/product/ProductDetailSkeleton.tsx:15
Problem: `-mx-[15px]` and `px-[19px]` (= 15 + the 4 px `p-1`) hard-code `container-page`'s 15 px inline padding in four places. If the container padding changes, the flush gallery and its skeleton drift silently. Also, `photoUrl` is exported from `fixtures.ts:52` but nothing imports it.
Fix: add `@utility bleed-page { margin-inline: -15px; @media (width >= 64rem) { margin-inline: 0; } }` next to `container-page` in `globals.css`. Use it on the two gallery wrappers and the skeleton block, and move the thumbnail strip out of the bleed wrapper so it keeps plain `p-1` (drop `px-[19px] lg:px-1`). Drop `export` from `photoUrl`.
Ref: AC-018, AC-028 / T-014, T-017

## Low-confidence notes
- [65] e2e/design-quality.spec.ts:242-245: UX-009 accepts `scrollHeight <= clientHeight + 2`, while the UX-009 text says "at most clientHeight". The reason is sound: Thai ascenders overflow the 1.4 line box by about 1.6 px with `overflow: visible`, so nothing is cut, and a wrapped extra line still fails. The owner should record the 2 px allowance as a UX-009 wording change at GATE 2 instead of leaving it only in a test comment.
- [60] src/app/tokens.test.ts:358-366: the P-01 "navy on sky" contrast case was removed. Nothing renders navy on sky any more (buy-now and badge now use `text-link`), but AC-029 says no existing test is deleted. The pair still passes (about 9:1), so keeping it costs nothing.
- [55] e2e/product-states.spec.ts:50: `div[class*='h-[50px]']` selects by Tailwind class string. This continues the pre-existing `h-12` / `bg-border` pattern (P-02 R-02) rather than introducing it; a `data-testid` on the two button blocks would decouple it.
- [55] src/components/shell/IconButton.tsx:18: the badge is a fixed 18 x 18 circle (AC-010). A two-digit count would overflow once the cart is wired up. Not reachable today (inert, always "0").
- [50] e2e/design-listing.spec.ts:43 and e2e/responsive.spec.ts: price-top alignment is checked only on the first row of page 1 at each width. A row where a sale price wraps under the struck price was not seen in the mock data.

## Checked and clean
- **AC walk.** All of AC-001..AC-030 and UX-001..UX-010 have code and a test in the diff (exceptions are noted in R-01, R-03 and R-11). Removals verified: `countLine`, `rounded-card`/`--radius-card` and `font-footer!` are gone from `src/` and `e2e/`. No scope creep: no wishlist button, no listing breadcrumb, no 4th footer column, no accordion, money keeps 2 decimals.
- **Breadcrumb.tsx.** T-016 listed it for editing but did not change it; it already meets AC-021, and `design-product.spec.ts:153-165` asserts that.
- **Security.**
  - No new route, handler, user input, secret or dependency (`package.json` and the lockfile are untouched).
  - The `RichText` change is classes only; `dangerouslySetInnerHTML` is still the single site.
  - Fonts are self-hosted by `next/font` (the e2e host guard in `e2e/fixtures.ts` fails any foreign request in every spec, which covers AC-002's same-host clause).
  - `photos.json` filenames are regex-checked by `photos.test.ts`, so there is no path traversal into `public/`.
  - The script is not imported by `src/`.
- **Finance profile s5.** No float money, no arithmetic on money, no tax or currency literal. `formatMoney` and `getPriceDisplay` are unchanged.
- **Correctness.** No async/data-layer change apart from `photoUrl`, which throws loudly on a missing photo, the right default. `resultsLine` uses `products.length` (cards on the page), as the owner ruled.
- **T-022 layering.** `body` and `h1..h6` are inside `@layer base`, utilities override them, and the plain-h2 test proves the defaults are kept.
- **Arbitrary values the orchestrator flagged** (`px-[7.5px]`, `min-h-[45px]`, `mt-[10px]`, `text-[18px]`, `gap-[10px]`, `h-[50px]`, `min-h-[50px]`, `h-[42px]`, `pt-[60px]`, `gap-y-[30px]`, `h-[26px]`, `py-[15px]`, `h-[18px]`, `text-[10px]`, `text-[22px]`). Each is prescribed verbatim by `03-tasks.md` or DESIGN s3 and there is no matching token. `project.md`'s "tokens only" rule concerns colours, radii and page width, which AC-005 enforces. Not findings, except where they duplicate a token or each other (R-07, R-12).
- **`e2e/shell-header.spec.ts` (T-003).** Allowed by T-003's DoD and listed in its commit.
- **Edits to existing specs.** `listing-cards`, `product-detail`, `product-gallery`, `product-states`, `responsive.mobile` and `product-actions` only changed values DESIGN changed. P-02 UX-012 is stricter (`outer == 16` added, `inner < outer` kept).
- **New specs.** They wait for the visible h1 (or for Swiper initialised), hard-code AC values, scope assertions per card or region, and use `setViewportSize` for 360/320 inside desktop specs, as `project.md` requires.
- **Gates run by the reviewer.** `pnpm typecheck` passes and `pnpm vitest run` gives 107 passed.

## Not reviewed
- The full Playwright suite and the QA configs were not re-run by the reviewer; `.agent/state.md` records 193/0/3 at 13b6911 and the QA configs green (T-021, no commit). The reviewer's runtime checks are only the measurements cited in R-01 and R-11.
- The photos were not inspected visually for content or quality; only size, count, type and aspect rules were checked, through `photos.test.ts` and `mock-photos.spec.ts`.
- Fallback-font behaviour on Linux or the VPS (T-020 notes it may differ from macOS).
- `/security-review` was not run: the repo has no remote, the same situation as P-01 and P-02.
