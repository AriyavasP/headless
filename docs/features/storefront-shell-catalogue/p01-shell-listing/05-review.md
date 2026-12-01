# Review: storefront-shell-catalogue / p01-shell-listing — 2026-12-01
VERDICT: CHANGES-REQUESTED
Findings: 0 blocker / 2 major / 8 minor
Reviewed: 104 files across tasks T-001..T-023 (`git diff 61955695..HEAD`; the working tree only adds `.agent/state.md` and an untracked `tsconfig.tsbuildinfo`)

How it was checked: read the whole diff. Ran `pnpm test` (7 files, 77 tests pass), `pnpm typecheck` (exit 0), a typecheck on a clean `git archive HEAD` export with no `.next/` (exit 0), and `pnpm audit --prod` (no known vulnerabilities). Started the existing production build (`.next`, built 16:39, after the last commit) on a spare port. Then drove it with Playwright scripts to reproduce the two red e2e tests, the 404 metadata, the AC-026 server log and the prefetch behaviour. Compared `formatMoney` against BigInt division on 4 million values.

Both majors are test defects. The product code they cover behaves correctly, but the whole-suite checkpoint of T-023 (`pnpm exec playwright test` exits 0) cannot pass until both tests are fixed.

## Findings

### R-01 — [major][test][95] e2e/listing-cards.spec.ts:45
Problem: UX-001 says each card contributes exactly one link. The test counts every `main a` and expects 12. Since T-015 put the pagination `<nav>` inside `<main>` (as design 4 and UX S-02 specify), page 1 has 16 links: 12 cards plus `1`, `2`, `3` and `ถัดไป` (reproduced: `main a` = 16, `main a[href^='/product/']` = 12). This is a test defect, not a product defect. The test also never checked "one link per card": it only checked a total.
Fix: replace line 45 with a per-card check:
`const items = page.locator("main ul > li:has(a[href^='/product/'])"); await expect(items).toHaveCount(12); for (const li of await items.all()) await expect(li.locator("a")).toHaveCount(1);`
Keep lines 46-48 (accessible name) as they are.
Ref: UX-001 / T-014, T-015

### R-02 — [major][test][85] e2e/states-notfound.spec.ts:42
Problem: AC-021 needs Next's automatic `noindex`. The test requires exactly one `meta[name="robots"]`. Reproduced in the live DOM after hydration:
- `/product-category/nope/` and `/products/?page=4` have **two identical** `<meta name="robots" content="noindex">` tags in `<head>`.
- `/nothing/`, `/product/sample-001/` and `/terms-and-conditions/` have one.
- The server HTML of `/product-category/nope/` contains only one.

So the second tag is added on the client, only under the segments that have a `loading.tsx` (T-019). This matches the developers' suspicion: Next streams the metadata when `notFound()` runs inside a Suspense boundary. The app code sets no robots metadata (`grep -rn robots src` is empty). Two identical `noindex` directives are harmless to crawlers, and AC-021 asks for the tag to exist, not for exactly one. This is a test defect.
Fix: replace line 42 with
`await expect(page.locator('meta[name="robots"][content*="noindex"]').first()).toBeAttached(); await expect(page.locator('meta[name="robots"]:not([content*="noindex"])')).toHaveCount(0);`
Ref: AC-021 / T-018, T-019

### R-03 — [minor][test][90] e2e/shell-footer.spec.ts:2,20 · e2e/clean-start.spec.ts:6
Problem: two assertions cannot fail when the code is wrong.
- `shell-footer.spec.ts` imports `legalLinks` from `src/config/footer` and compares the page against it. A wrong href in the config, such as `/privacy/information/`, still passes, so the exact hrefs of AC-013 are not tested.
- `clean-start.spec.ts` checks that the body contains `สินค้าตัวอย่าง 1`. That text is also a prefix of positions 10, 11 and 12 on the same page, so the test passes even if position 1 is missing.

Fix:
- In `shell-footer.spec.ts`, hard-code the three AC-013 pairs (`ข้อกำหนดและเงื่อนไข` → `/terms-and-conditions/`, `นโยบายความเป็นส่วนตัว` → `/privacy/information`, `การจัดส่ง` → `/delivery/`) and drop the `legalLinks` import.
- In `clean-start.spec.ts`, use `expect(await response.text()).toMatch(/สินค้าตัวอย่าง 1(?!\d)/)`.
Ref: AC-013 / T-013, AC-001 / T-023

### R-04 — [minor][correctness][80] src/components/shell/MobileMenu.tsx:28-41
Problem: when the menu is open below 1024 px and the viewport then crosses `lg`, the menu stays logically open while the wrapper becomes invisible (`lg:hidden`). An example is a tablet rotated from portrait to landscape. `document.body.style.overflow` stays `"hidden"`, so the page cannot scroll, and there is no visible control to close the menu. Esc works only with a keyboard. Following a desktop nav link to a different route also unlocks it.
Fix: inside the `if (open)` effect, add
`const wide = window.matchMedia("(min-width: 1024px)"); const onWide = () => wide.matches && setOpen(false); wide.addEventListener("change", onWide);`
and remove the listener in the cleanup.
Ref: T-021 / UX-008

### R-05 — [minor][seam][90] src/app/product-category/[slug]/page.tsx:16,22-23 · src/components/catalogue/ListingPage.tsx:22-27
Problem: one category request looks the category up three times:
- `generateMetadata`
- the page (for `notFound()` and `title={category.name}`)
- `ListingPage` again (for `notFound()` and the h1)

`ListingPage` ignores its `title` prop for categories, so the page's lookup only serves the null check that `ListingPage` repeats. With the mock this costs nothing. With the real client it is one extra upstream call per render, plus the one in metadata, unless the call is a deduplicated `fetch`. T-016 asked for the h1 lookup in `ListingPage`, and T-016's page spec added the second lookup. Each task was right on its own, but together they duplicate the lookup.
Fix:
- Delete `ListingPage.tsx` lines 22-27 and render `{title}` as the h1. `categorySlug` then only feeds `listProducts`.
- The category page already guarantees the category exists and passes `category.name`.
Ref: T-014, T-016

### R-06 — [minor][seam][80] src/app/products/page.tsx:13 · src/app/product-category/[slug]/page.tsx:17
Problem: the same Thai 404 page gets different document titles depending on why it was reached (reproduced from the server):
- `/product-category/nope/` → `ไม่พบหน้าที่ต้องการ | 1577shop`
- `/products/?page=abc` → `สินค้าทั้งหมด | 1577shop`
- `/products/?page=4` → `สินค้าทั้งหมด (หน้า 4) | 1577shop`
- `/product-category/coming-soon/?page=2` → `coming-soon (หน้า 2) | 1577shop`

The cause is `parsePageParam(...) ?? 1`, which T-014 specified, while T-016 falls back to the 404 heading.
Fix: in both `generateMetadata` functions, when `parsePageParam(sp.page)` is `null`, return `{ title: pageTitle(strings.notFoundHeading, 1) }`. Pages past the end (`?page=4`) keep the listing title, because detecting them would need a data call in metadata. Record that as accepted.
Ref: AC-020, AC-029 / T-014, T-016

### R-07 — [minor][ux][80] src/components/catalogue/ListingPage.tsx:34-43
Problem: if the whole catalogue is empty, `/products/` shows the empty state with category wording: `หมวดหมู่นี้ยังไม่มีสินค้า…` ("this category has no products yet"). Design 3 step 4 applies the empty branch to both routes, but UX S-02 and AC-022 only define copy for a category. The mock can never trigger this case, but staging can.
Fix:
- Add `emptyCatalogueMessage` to `src/config/strings.ts`, with wording from ux or the owner.
- In `ListingPage`, pass `categorySlug ? strings.emptyMessage : strings.emptyCatalogueMessage`.

This is a copy decision for the human.
Ref: AC-022 / T-017

### R-08 — [minor][convention][85] src/components/catalogue/ProductGridSkeleton.tsx:7,14-16 · src/components/shell/Header.tsx:14 · src/components/shell/Footer.tsx:9,55
Problem: two places bypass the token set or the width rule the rest of the code uses.
- The skeleton uses the raw Tailwind palette `bg-gray-200` and a plain `rounded`. Every other surface uses the `@theme` tokens, and `--color-border` is the same `#E5E7EB`. The card-shaped block should use `--radius-card` like the real card.
- Header and Footer use `max-w-7xl`, while ListingPage, EmptyState, error.tsx and the skeleton use `max-w-[1280px]`. They are the same width written two ways.

Fix:
- In the skeleton, replace `bg-gray-200` with `bg-border` and the image block's `rounded` with `rounded-card`.
- In Header and Footer, replace `max-w-7xl` with `max-w-[1280px]`.
Ref: T-019, T-011, T-013

### R-09 — [minor][repo][95] tsconfig.json:30 (`"incremental": true`)
Problem: `pnpm typecheck` writes `tsconfig.tsbuildinfo` to the repo root. The file is untracked and not ignored, so it shows in `git status` and will eventually be committed by accident.
Fix: add `*.tsbuildinfo` to `.gitignore`. A human must make this edit, because `.gitignore` is "do not touch" for every task in this feature.
Ref: T-001

### R-10 — [minor][convention][85] long tail
Problem and fix, one per location:
- `src/components/catalogue/ProductCard.tsx:17`: `image?.alt || product.name` re-does the empty-alt fallback that `mapProduct` already guarantees (mappers.ts:105). Use `image?.alt ?? product.name`, so the mapper stays the single owner of that rule.
- `e2e/shell-bar.spec.ts:13`: the helper `hidden` selects slides with `aria-hidden="false"`, which are the visible ones. Rename it to `shown`.
- `docs/.../02-design.md:183`: says `line-clamp-2` on card names. UX-006 forbids clamping, and the code correctly follows UX-006. Correct the design row so P-02 does not copy it.
Ref: T-014, T-012, T-022

## Low-confidence notes
- [60] e2e/network.spec.ts:11-12. `waitUntil: "load"` plus a fixed 1 s wait replaces `networkidle`. Confirmed that 8 RSC prefetches to `/product/sample-00N/?_rsc=…` are still pending in Chromium 5 s after load, while `curl` with the same headers gets a 404 in about 1 ms. The pending state is client-side, and `networkidle` would indeed hang. The host guard stays active until teardown, so AC-002 is still enforced for everything requested in that window. Switch back to `networkidle` once P-02 serves `/product/*`.
- [55] src/app/error.tsx:26-27. The root error boundary shows catalogue-specific copy (`โหลดสินค้าไม่สำเร็จ`) for any route's error. This is correct for P-01, where only listings can fail. P-02 should decide whether to add a segment-level `error.tsx`.

## Developer points — rulings
- **Red UX-001 test**: test defect, see R-01.
- **Red AC-021 test**: test defect, see R-02. The suspected cause (`loading.tsx` from d528034) is consistent with the evidence: two tags appear only under segments with a loading boundary, and only after hydration.
- **`money.ts` `MINOR_PER_MAJOR = 10 ** 2` with `Math.floor`**: integer-safe and within the money rule. `amount` is checked to be a safe non-negative integer, and IEEE division is correctly rounded. The quotient is below 2^47, so its ulp is at most 2^-6, smaller than the 0.01 gap to the next integer, and `Math.floor` is exact. This was confirmed against BigInt on 4,029,664 values, including the top 2 million safe integers. T-005 asked for "integer division and remainder", and this is that. The grep forbade a float conversion of minor units into a major-unit number, and none happens: the remainder is printed as digits, never through `toFixed`. Not filed.
- **`playwright.config.ts` `port: 3100` instead of `url`**: acceptable. A `port` probe waits for the TCP listener and does not depend on the `/` redirect. Not filed.
- **`click({ force: true })` on `aria-disabled` icons**: acceptable. Playwright treats `aria-disabled="true"` as not enabled. `force` skips only the actionability wait and still sends a real pointer click at the element, so "nothing happens" is still exercised. Enter and Space are also pressed without force. Not filed.
- **Footer legal links as plain `<a>`**: acceptable and documented in a comment (Footer.tsx:46). With `trailingSlash: true`, `/privacy/information` 308-redirects to the 404 page, as AC-021 expects. Not filed.
- **`bg-gray-200` in the skeleton**: minor convention drift, folded into R-08.
- **`aria-controls="mobile-menu"` while the panel is not rendered**: not filed. A missing IDREF while `aria-expanded="false"` is the common disclosure pattern, and axe exempts it.
- **Design `line-clamp-2` vs UX-006**: the code is right, and the design doc row is stale (R-10).
- **network.spec `load` + 1 s**: verified, see the low-confidence note.
- **Duplicate `getCategoryBySlug`**: confirmed, plus a third call in `generateMetadata`, see R-05.
- **Empty state on `/products/` with category wording**: confirmed as a copy gap, see R-07.

## Checked and clean
- **AC walk**: AC-001 to AC-030 and UX-001 to UX-015 are each implemented in the diff. Each has a test that targets it, apart from the weak cases in R-01 and R-03. No scope creep. No file outside the tasks' "files touched", except the generated `next-env.d.ts` (standard Next output) and `.agent/state.md` (orchestrator state).
- **Security (OWASP Top 10:2025)**:
  - The only inputs, `?page` and `[slug]`, are validated (`/^[1-9]\d*$/`, safe-integer check, arrays rejected) or matched against known categories before use. `basePath` is built only after the slug resolves to a category.
  - No endpoints and no auth surface in this part.
  - No secrets: only `WOOCOMMERCE_BASE_URL` is read, in `src/lib/woocommerce/index.ts`. No client component imports `lib/woocommerce`, and there is no `NEXT_PUBLIC_` anywhere.
  - `error.tsx` never renders `error`.
  - The server log for `mock-malformed` reads `Error [MappingError]: product 9001: prices` with no record payload (AC-026 verified live).
  - Footer `target="_blank"` links carry `rel="noopener noreferrer"`.
- **Supply chain (A03)**: every dependency is pinned exactly and matches the T-001 allow-list with nothing extra. `pnpm-lock.yaml` is committed, and `pnpm audit --prod` reports no known vulnerabilities.
- **Exceptional conditions (A10)**:
  - `WooError` and `MappingError` propagate to the boundary as design 1 rules: no swallowed catch and no fail-open default.
  - The mapper throws on every malformed field, and messages name only the id and the field path.
- **Money (finance profile, sections 1 and 5)**:
  - Amounts are integer minor units, validated by the regex and `Number.isSafeInteger` with `parseInt(…, 10)`. No float, `toFixed` or `parseFloat`.
  - `getPriceDisplay` does only the one comparison AC-005 allows, and the storefront computes no price.
  - The `"THB"` literal in `money.ts` is required by AC-004 (owner-approved), so the profile's literal-currency check does not apply.
  - No money movement, so the idempotency, ledger and webhook checks are not applicable (requirements 6 #3).
- **Correctness**:
  - `parsePageParam` and `buildPageList` behave as specified.
  - Out-of-range and empty-page rules match design 3 step 4.
  - `mock-slow` ignores `page` but still 404s on `?page=2`.
  - The retry guard (`isPending` plus `aria-disabled`) prevents double requests.
  - `MobileMenu` restores `body` overflow on close and on unmount.
  - Focus returns to the logo after the bar closes and to the hamburger after the menu closes.
  - No N+1 and no loops awaiting I/O.
- **Fresh checkout**: `tsc --noEmit` on a `git archive HEAD` export with no `.next/` exits 0, so the `.next/types` imports in `next-env.d.ts` do not break AC-001 or the checkpoint.
- **Unit tests**: money, pricing, pagination, mappers, the mock client and token contrast all assert concrete values and would fail on wrong code.

## Not reviewed
- The full Playwright suite was not run in this pass. The two red tests were reproduced with standalone Playwright scripts against the existing build, and the other specs were read, not executed.
- AC-030 canary run (`secrets.spec.ts` skips without the canary env, and the app was not rebuilt with it).
- The production build itself was not re-run. The `.next` used is from 16:39, newer than the last commit (16:38).
- Visual likeness to the live site and to the screenshots in `docs/ux/screens/`. That is the ux audit's scope (07-ux-audit.md).
- `scripts/generate-mock-images.mjs` determinism and the 31 generated SVGs (DoD of T-004, not re-run).
- The contents of `pnpm-lock.yaml` beyond `pnpm audit`, and maintainer or release-date facts per dependency (T-001 DoD; needs a network lookup the reviewer did not make).
