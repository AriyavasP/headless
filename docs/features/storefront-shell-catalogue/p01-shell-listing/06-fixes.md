# 06 — Fix batch 1: storefront-shell-catalogue/p01-shell-listing

Chosen by the human at GATE 2 on 2026-12-01: F-01..F-06, F-09..F-14.
Not in this batch: F-07 (accepted, see R-06: out-of-range `?page` keeps the listing title) and F-08 (deferred until the owner supplies wording).

The full problem statement and the reviewer's proposed fix for each finding are in `05-review.md` (R-ids) and `07-ux-audit.md` (U-ids), in the same folder. Read those sections; this file lists scope and the acceptance each fix must meet.

Rules for the batch
- Only the files named below. No new dependency. No token value changes in `globals.css`.
- After the batch, all of these must pass: `pnpm typecheck`, `pnpm build`, `pnpm test`, `pnpm exec playwright test` (desktop and mobile). The two red tests (F-01, F-02) must be green, and nothing that is green now may go red.
- Killing pnpm leaves the child `next-server` running. Stop any server you start by PID and leave port 3100 free.
- One commit per finding or one commit for the batch, using Conventional Commits. Do not commit `tsconfig.tsbuildinfo`, `.agent/state.md`, or the qa or review reports.

---

## F-01 — review R-01, qa BUG-01 — `e2e/listing-cards.spec.ts:45`
Problem: the UX-001 test counts every `main a` and expects 12. Page 1 has 16, because the pagination links sit inside `main` as designed. The test is wrong; the product is right.
Fix: replace the global count with a per-card check, so 12 card items each contain exactly one link (R-01 gives the code). Keep the accessible-name assertions.
Must satisfy: UX-001, AC-015.

## F-02 — review R-02, qa BUG-02 — `e2e/states-notfound.spec.ts:42`
Problem: the AC-021 test demands exactly one `meta[name="robots"]`. Routes with a `loading.tsx` get a second, identical `noindex` tag added on the client. Two identical `noindex` tags are harmless.
Fix: assert that at least one `noindex` robots tag is attached, and that no robots tag lacks `noindex` (R-02 gives the code).
Must satisfy: AC-021.

## F-03 — review R-03 — `e2e/shell-footer.spec.ts:2,20` and `e2e/clean-start.spec.ts:6`
Problem: two assertions cannot fail when the code is wrong.
Fix:
- In `shell-footer.spec.ts`, drop the `legalLinks` import and hard-code the three AC-013 label and href pairs.
- In `clean-start.spec.ts`, match `สินค้าตัวอย่าง 1` not followed by a digit.
Must satisfy: AC-013, AC-001.

## F-04 — review R-04 — `src/components/shell/MobileMenu.tsx:28-41`
Problem: if the viewport crosses 1024 px while the menu is open, the menu stays logically open, the wrapper is hidden, and body scroll stays locked.
Fix: while the menu is open, listen to `matchMedia("(min-width: 1024px)")` and close the menu when it matches. Remove the listener in cleanup.
Must satisfy: UX-008, AC-009, AC-010. Add an e2e case: open the menu at 360 px, resize to 1280 px, and check that the body is scrollable and `aria-expanded` is not `"true"`.

## F-05 — review R-05 — `src/app/product-category/[slug]/page.tsx:16,22-23` and `src/components/catalogue/ListingPage.tsx:22-27`
Problem: a category request looks the category up three times.
Fix: `ListingPage` stops looking the category up and renders its `title` prop as the h1. `categorySlug` then only feeds `listProducts`. The category page keeps its lookup for `notFound()` and passes `category.name`. If a third call remains in `generateMetadata`, deduplicate it with React `cache()` around `getCategoryBySlug`. That is a built-in API, not a new dependency.
Must satisfy: AC-019, and AC-021 (an unknown slug is still a 404). The category specs must still pass.

## F-06 — review R-06 — `src/app/products/page.tsx:13` and `src/app/product-category/[slug]/page.tsx:17`
Problem: when `?page` is invalid, the 404 page's title differs by route.
Fix: in both `generateMetadata` functions, when `parsePageParam(sp.page)` is `null`, return `pageTitle(strings.notFoundHeading, 1)`. Out-of-range pages keep the listing title; that is F-07, accepted.
Must satisfy: AC-020, AC-029. Add e2e assertions on the title for `/products/?page=abc` and `/product-category/skincare/?page=0`.

## F-09 — review R-08 — `src/components/catalogue/ProductGridSkeleton.tsx:7,14-16`, `src/components/shell/Header.tsx:14`, `src/components/shell/Footer.tsx:9,55`
Fix:
- In the skeleton, replace `bg-gray-200` with `bg-border`, and give the image block `rounded-card` instead of `rounded`.
- In Header and Footer, replace `max-w-7xl` with `max-w-[1280px]`.
Must satisfy: AC-023, AC-028. The responsive specs must stay green.

## F-10 — review R-09 — `.gitignore`
The human approved this edit for this batch only. Add `*.tsbuildinfo` to `.gitignore`. Do not change anything else in `.gitignore`.
Must satisfy: after `pnpm typecheck`, `git status --short` does not list `tsconfig.tsbuildinfo`.

## F-11 — review R-10 — `src/components/catalogue/ProductCard.tsx:17`, `e2e/shell-bar.spec.ts:13`, `docs/features/storefront-shell-catalogue/p01-shell-listing/02-design.md:183`
Fix:
- In `ProductCard.tsx`, change `image?.alt || product.name` to `image?.alt ?? product.name`. This must be consistent with F-13, which also edits this line.
- In `shell-bar.spec.ts`, rename the helper `hidden` to `shown`.
- In `02-design.md:183`, replace `line-clamp-2` on card names with "names wrap fully, no clamp (UX-006)". Change only that row.
Must satisfy: UX-006, AC-027.

## F-12 — ux U-01 — `src/app/error.tsx:21-37`
Problem: after a failed retry, focus falls to `<body>`.
Fix: when the pending state ends (`isPending` goes from true to false), move focus back to the retry button with a ref and an effect.
Must satisfy: UX-012, AC-025, AC-026. Extend `e2e/states-error.spec.ts` so that after a failed retry, `document.activeElement` is the retry button.

## F-13 — ux U-02 — `src/components/catalogue/ProductCard.tsx:15-19`
Problem: the image alt repeats the product name inside the same link, so screen readers read the name twice.
Fix: use `alt=""` when the image alt equals the product name or is missing. Keep `image.alt` when it differs from the name.
- The placeholder image (product without images) also gets `alt=""`.
- Update every test that asserted the placeholder's `alt` equals the name, or that each card image has a non-empty alt: AC-027 in `e2e/listing-cards.spec.ts`, and the per-card alt loop in the AC-001/AC-015 test.
- Those tests must now assert the link's accessible name contains the name exactly once.
Must satisfy: UX-001, plus AC-027 and AC-015 as amended on 2026-12-01. Read their current text in `01-requirements.md`; the change is logged in `02-design.md` section 9. AC-003's mapper behaviour is unchanged; only the rendered card changes.

## F-14 — ux U-04 — `src/components/shell/Footer.tsx:16-21`
Problem: the phone and email links look like plain text and are only 26 px tall.
Fix: give both links `text-navy underline inline-flex min-h-11 items-center`, matching the legal links.
Must satisfy: the UX section 7 target size (44 px below 1024). Add a mobile e2e assertion that both links are at least 44 px tall.
