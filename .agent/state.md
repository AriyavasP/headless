feature: apply-live-design
phase: SHIP
gate: open
outline: -
part: -
base: c81d3de55711588130b44c3565321d53ba6ac6d3
current_task: -
checkpoint: pnpm typecheck && pnpm build
branch: feat/match-live-site
note: GATE 3 approved 2026-12-02 ('commit แล้วทำต่อเลย'): retro R1-R5 written, AGENTS.md committed, feature artifacts committed on feat/match-live-site. Next: owner picks next feature (listing tools vs landing page) and merge.

## Task board
| id | status | note |
|----|--------|------|
| T-001 | implemented | 8bd0114; checkpoint green; 32 webp (1.54 MB, square 1040/1080) from cdn.1577shop.co.th/wp-content/uploads — allow-list = 1577shop.co.th + cdn.1577shop.co.th, broader than AC-023 literal (flag for VERIFY); no-.svg assertion deferred to T-002 |
| T-002 | implemented | 8bc3ff4; checkpoint green; full e2e 121/0/3 skipped; 33 SVGs deleted, placeholder at public/mock/placeholder.svg; build warns (lightningcss) about existing h1..h6 selector |
| T-003 | implemented | f2deffc; checkpoint green; full e2e 121/0/3; also edited e2e/shell-header.spec.ts (outside files list): waits for Swiper class swiper-backface-hidden before innerHTML snapshot — flag for review; h1..h6 font rule left to T-004 |
| T-004 | implemented | 437171e; checkpoint green; full e2e 123/0/3; Google reachable at build. CARRY: T-008 add Prompt assertion on real footer headings (AC-002); T-009 add Noto assertion on card titles; T-016 fix RichText (h1-h6 descendant selector) class (CSS warning) |
| T-005 | implemented | 47ca4e4; checkpoint green; resultsLine + 3 footer headings; countLine kept for T-010 |
| T-006 | implemented | f06fc0d; checkpoint green; full e2e 125/0/3; bar 44 (360) / 42 (lg), 13 px |
| T-007 | implemented | e99057d; checkpoint green; full e2e 129/0/3; own choices: lg:gap-10, icons ml-auto, Logo text-[22px] font-bold (arbitrary size — flag for review). CARRY: T-008 MobileMenu passes `font-medium text-navy` to NavLink, which now has font-semibold base — clean up |
| T-008 | implemented | 55d4a69; checkpoint green; full e2e 132/0/3; Prompt asserted on real footer headings; footer h2 uses `font-footer!` because globals.css h1..h6 rule (T-004) is unlayered and beats utilities — GAP -> AMEND 1 |
| T-022 | implemented | 437d691; checkpoint green; full e2e 133/0/3; AMEND A-01: body + h1..h6 in @layer base, font-footer! removed |
| T-009 | implemented | 74bc0e6; checkpoint green; full e2e 140/0/3; edited e2e/responsive.spec.ts UX-005 outside files list (price bottoms -> price tops, per AC-014) — flag for review; arbitrary values px-[7.5px], text-[18px], min-h-[45px] — flag. CARRY: T-010 assert AC-014 row gap 30 px and column gap 0 |
| T-010 | implemented | ca9f5ac; checkpoint green; full e2e 150/0/3; grid gap-y 30 / gap-x 0 (T-009 carry closed); countLine removed |
| T-011 | implemented | 315a36d; checkpoint green; full e2e 152/0/3; 330 px row fit checked only with 3 pages (mock has 3) |
| T-012 | implemented | ef6b97b; checkpoint green; full e2e 157/0/3; not-found.tsx unchanged (wraps EmptyState) |
| T-013 | implemented | b49cdc8; checkpoint green; agent report was empty ("Placeholder") — DoD re-verified by orchestrator: full e2e 159/0/3 (includes design-states + states-loading); files: ProductGridSkeleton.tsx, design-states.spec.ts |
| T-014 | implemented | 369e032; checkpoint green; full e2e 163/2/3 — 2 FAILED: e2e/product-states.spec.ts:64 UX-007 skeleton gallery vs gallery box (32 px at 360, 8 px at 1280) because ProductDetailSkeleton (T-017) still uses old grid. Returned BLOCKED GAP: scope. Also edited e2e/product-actions.spec.ts (outside list, 1216->1200). Weakened P-02 UX-012 assertion to outer==16 && inner<=18 — CARRY: T-016 sets inner headings 15 px, must restore inner < outer |
| T-015 | implemented | b4e9151; checkpoint green; full e2e 165/2/3 (only the 2 accepted skeleton failures); buttons stacked 50 px, buy-now text-link, no wishlist |
| T-016 | implemented | 466d55c; checkpoint green; full e2e 170/2/3 (only the 2 accepted); inner headings 15 px; P-02 UX-012 restored to inner < outer; Breadcrumb.tsx unchanged (already matched). Build warning (h1-h6 descendant selector) NOT from src — Tailwind scans docs/*.md literal; flag for review (fix: @source not docs, or reword) |
| T-017 | implemented | 7bdc093; checkpoint green; full e2e 174/0/3 — the 2 accepted failures cleared; product-states UX-013 now selects div[class*='h-[50px]'] (Tailwind class string selector, same smell as P-02 R-02) — flag for review |
| T-018 | implemented | 09e9d8d; checkpoint green; full e2e 177/0/3 (3 skips = e2e/secrets.spec.ts canaries); --radius-card removed; style-rules.test.ts 8; AC-006 forced source fixes in 5 files outside list (Footer, ProductDetail, PriceView, IconButton, RichText: leading-[1.4]/leading-normal) — flag for review; detail sale+struck price line-height untested (sample-001 single price) |
| T-019 | implemented | 49ffbce; checkpoint green; full e2e 184/0/3; fixes: Logo min-h-11 (outside list), ProductCard `focus-visible:-outline-offset-2!` (! because :focus-visible is unlayered — same class as A-01, flag for review); developer used git stash once (no stash left, tree intact) — plugin note |
| T-020 | implemented | 13b6911; checkpoint green; full e2e 193/0/3 (x2); no source fix; UX-009 height check allows 2 px (Thai glyphs exceed 1.4 heading line-height by ~1.6 px, nothing clipped) — deviation from literal UX-009, flag at GATE 2; fallback-font result may differ on Linux CI |
| T-021 | implemented | no commit (no spec needed changes); all gates green at 13b6911: vitest 107, full e2e 193/0/3, qa 8 + qa.p02 7, vitest.qa 5 |

## Findings board
| id | severity | source | where | decision |
|----|----------|--------|-------|----------|
| F-01 | major | review R-01 + ux U-01 + qa BUG-01 | src/components/catalogue/Pagination.tsx:10 · e2e/design-listing.spec.ts:221-223 — page 2 at 360 wraps ถัดไป onto a 2nd row (351 px needed, 330 available); the row-width test cannot fail — hide arrow icons below lg (or smaller padding/gap), assert one row | fix |
| F-02 | major | review R-02 | T-009 e2e/responsive.spec.ts, T-014 e2e/product-actions.spec.ts, T-018 Footer/ProductDetail/PriceView/IconButton/RichText, T-019 Logo/ProductCard — edited outside files-touched, each AC-justified — record amendment A-02 in 03-tasks.md (no code) | fix (record A-02 only, orchestrator) |
| F-03 | minor | review R-08 (+ owner's dev error) | src/app/globals.css:1 — Tailwind scans docs/, .agent/, tests; broke pnpm dev once; shipped CSS holds AC-005-forbidden .max-w-7xl, .sm:flex-1, .outline-none — add `@source not` lines | fix |
| F-04 | minor | review R-04 | scripts/fetch-mock-photos.mjs:33 — fetch follows redirects (allow-list bypass), no timeout — redirect:"error", AbortSignal.timeout(15000) | fix |
| F-05 | minor | review R-03 | photos.json, photos.test.ts:8, fetch-mock-photos.mjs:22 — all photos from cdn.1577shop.co.th; AC-023 names only 1577shop.co.th — owner ruling (accept CDN host and amend AC-023, or re-source) | fix (ruling: CDN host accepted, AC-023 amended; no code) |
| F-06 | minor | ux U-02 | src/components/shell/Header.tsx:17-19 — logo at x=80 vs content edge x=40 at 1280 (empty MobileMenu wrapper + lg:gap-10) — hide the wrapper from lg | fix |
| F-07 | minor | ux U-03 | src/components/catalogue/ProductCard.tsx:23-26 — ~40 px gap above price on one-line titles (8 of 12 cards); live keeps price under title — bottom-align title or mt-auto | fix |
| F-08 | minor | ux U-04 | src/components/product/CollapsibleHtml.tsx:13 — sample-005 at 360: fifth line's tone marks peek under the ellipsis — overflow-hidden at the amended height | fix |
| F-09 | minor | review R-05 | src/app/globals.css:63-71 · ProductCard.tsx:13 — :focus-visible unlayered forces `!`; inset ring departs DESIGN s3 offset 2 px — move into @layer base, record ring choice | fix |
| F-10 | minor | review R-06 | src/components/catalogue/PriceView.tsx:14,18,20 · ProductDetail.tsx:34 — size="detail" styles only the sale branch; classes applied twice | wont-fix (later cleanup) |
| F-11 | minor | review R-07 | src/app/globals.css:25-32 · Footer.tsx:8 · ProductDetail.tsx:91 · RichText.tsx:9-11 — type tokens conflict with AC-006; leading-[1.4] patched 3x; price line-height tokens always overridden | wont-fix (later cleanup) |
| F-12 | minor | review R-09 | .agent/project.md:52 — Styling line still prescribes rounded-card / max-w-[1280px] — update to container-page / rounded-media (orchestrator edit) | fix (orchestrator edit of project.md) |
| F-13 | minor | review R-10 | e2e/design-hit-focus.spec.ts:121-122 — looks for "แสดงเพิ่ม", label is "ดูเพิ่มเติม"; check never runs | fix |
| F-14 | minor | review R-11 | tests — AC-006 detail sale+struck price untested (passes today), AC-028 container unasserted, AC-002 Prompt probe stale comment | wont-fix (later cleanup) |
| F-15 | minor | review R-12 | ProductGallery.tsx:28,59,97 · ProductDetailSkeleton.tsx:15 — -mx-[15px]/px-[19px] hard-code container padding 4x; photoUrl exported but unused | wont-fix (later cleanup) |
| F-17 | minor | owner at GATE 2 | src/components/shell/Logo.tsx — replace text wordmark with the live logo image (downloaded once from the owner's CDN) | fix |
| F-16 | minor | T-020 deviation (review note 65) | e2e/design-quality.spec.ts UX-009 — 2 px height allowance (Thai glyphs ~1.6 px over the 1.4 heading line-height, nothing clipped) — owner ruling: accept and amend UX-009 wording, or raise heading line-height via design lane | fix (ruling: 2 px accepted, UX-009 amended; no code) |

Low-confidence notes (not rows): review 05-review.md 2 more (class-string selector [55], deleted navy-on-sky test [60]); ux 07-ux-audit.md 5; qa requirement gaps in 04-test-report.md (AC-017 has no one-row clause; AC-004/AC-023 test names lack AC ids).

## Retro proposals
> Approved at apply-live-design GATE 3 (2026-12-02) and written into .agent/project.md.

R1 → Project conventions — REPLACE, in the "Styling:" line, the sentence "Element defaults (`body`, headings) live in `@layer base` so utilities can override them" with:
Element-level CSS in `globals.css` (`body`, headings, `:focus-visible`) lives in `@layer base` — unlayered rules beat Tailwind v4 utilities; never work around that with `!`
why: amendment A-01 (T-008 needed `font-footer!`) and review R-05 (`focus-visible:-outline-offset-2!`).

R2 → Project conventions — ADD:
- Tailwind sources: `globals.css` excludes `docs/`, `.agent/`, `e2e/`, `tests/` and `*.test.*` with `@source not`; keep any new non-app folder out the same way — class-like text there lands in the shipped CSS or breaks `pnpm dev`
why: the owner's `pnpm dev` failed with "Parsing CSS source code failed"; review R-08 found AC-005-forbidden classes in the shipped CSS.

R3 → Project conventions — APPEND to the "test:" line:
; every assertion must be able to fail — check "one row" by equal tops, never by a width the container caps; no check inside an `if` that can skip it; select by role, text or `data-testid`, never by a Tailwind class string
why: review R-01 (row-width check could not fail), R-10 (show-more check never ran), review note on `div[class*='h-[50px]']`.

R4 → Constraints — REPLACE the "Stop any server you start by the `next-server` PID…" line with:
- Stop any server you start by its `next-server` PID (killing pnpm leaves `next-server` on 3100 and Playwright's `reuseExistingServer` then tests a stale build); port 3000 is the owner's own `pnpm dev` — never stop it; `next dev` rewrites `next-env.d.ts`, restore it with `git checkout -- next-env.d.ts` before committing
why: dev runs rewrote `next-env.d.ts` twice in this feature; the owner's dev server on 3000 was found during T-013.

R5 → UI / UX — ADD:
- Thai glyphs overflow the 1.4 heading line-height by about 2 px (P-02 T-009, apply-live-design T-020 / UX-009): text-overflow checks allow 2 px; never set Thai line-height below 1.4
why: the same 2 px overflow forced a dropped check in P-02 and an amended UX-009 here.

Plugin recommendations (not project.md; for the human to pass on):
- developer: T-013 report came back as the single word "Placeholder" again; from T-014 on the prompt line "Your final message is your report … never a placeholder" stopped it.
- developer / qa: T-019 used `git stash` (no loss); agent files should forbid it.
- tech-lead-plan: a task that changes a component's size or grid must own (or be ordered right before) the skeleton that mirrors it — T-014 vs T-017 broke the suite and caused amendment stop 2; "files touched" should list the existing specs that measure the changed value (review R-02: 9 out-of-list edits).
- tech-lead-plan / sa: in Tailwind v4 projects, plan element CSS in `@layer base` from the start (A-01).
- guard-bash.sh: blocks recursive deletion of `.next`, so qa could not do a cold build; allow it for `.next` or document moving `.next` aside. The same guard also blocked the orchestrator writing this retro text into state.md because the text quoted that command.
- pipeline: `/security-review` still has no fallback for a repo with no remote.

## Previous feature (done)
storefront-shell-catalogue P-01 + P-02 shipped 2026-12-01 and merged into main (5991bac). Boards below are its history.

## P-02 task board (history)
| id | status | note |
|----|--------|------|
| T-001 | implemented | f22637b; checkpoint green; richtext.ts uses relative import (vitest has no @ alias) — later src/lib tests must too; listing e2e run before the import fix only |
| T-002 | implemented | 893a936; checkpoint green; agent report was empty ("placeholder") — DoD re-verified by orchestrator: client.test 21 passed, pnpm test 90 passed, no P-01 assertion removed, getProductBySlug matches DoD |
| T-003 | implemented | 66b091c; checkpoint green; agent report was empty ("placeholder") — DoD re-verified by orchestrator: regen leaves public/mock clean, 3 SVGs non-empty with <svg, pnpm test 90 passed |
| T-004 | implemented | 51f86fd; checkpoint green; e2e product-detail 17 passed, full e2e 79/1 (known states-notfound sample-001 until T-010); DoD quoted wc test fails on macOS padding only (count is 1) — plan defect; added [&_table]:[overflow-wrap:normal] beyond task so UX-012 table scrolls — flag for review; design s1 wide-content row stale vs task container rule |
| T-005 | implemented | b1d8a12; checkpoint green; gallery spec 12 passed, full e2e 91/1 (known T-010 case); handoff test proven to fail without the fix; own choices: speed=0, aria-hidden on off slides, data-testid gallery-box, plain `rounded` on thumbs (no token) — flag for review |
| T-006 | implemented | 1ab6729; checkpoint green; description spec 4 passed (desktop project only; UX-008 sets 360px viewport inside test); stale next-server on 3100 found and killed by PID before its run; full e2e not run |
| T-007 | implemented | dd19caf; checkpoint green; actions spec 6 passed (re-run by orchestrator on committed file; agent saw an outside on-disk change to the spec mid-task, tree clean after commit); full e2e 101/3 skipped/1 (known T-010); AC-005 uses click force + networkidle; focus ring checked via computed outline only — flag for review |
| T-008 | implemented | 7d6b9e4; checkpoint green; states + detail specs 23 passed (desktop only listed — mobile project coverage unchecked); full e2e not run |
| T-009 | implemented | 0d05e24; checkpoint green; 2 specs 9 passed; no src defect found; AC-024 h1 height check dropped (Thai glyph overflow 2px), width check kept |
| T-010 | implemented | 43453d5; checkpoint green; full e2e 116 passed / 3 skipped / 2 FAILED, both P-02 specs, deterministic: product-description.spec.ts:11 AC-013 (visible and full height both 0) and product-actions.spec.ts:78 UX-011 (y() null). Both passed at T-006/T-007; first full run after T-008 (loading.tsx) — left for VERIFY/TRIAGE. All product specs run on desktop project only (mobile matches *.mobile.spec.ts, playwright.config.ts:25) |

## P-02 findings board (history)
| id | severity | source | where | decision |
|----|----------|--------|-------|----------|
| F-01 | major | review R-01 + qa (UX-011 red) | e2e/product-description.spec.ts:13,34-36 · e2e/product-actions.spec.ts:69,82,85 — specs read the hidden streamed copy before loading.tsx reveal; full suite red, 23/30 fail under load — fix: wait for visible h1 (getByRole heading level 1) after each goto, drop page.locator("h1") | fix |
| F-02 | minor | qa BUG-02 | src/components/product/ProductGallery.tsx:28,59 — gallery is role="group", AC-008 says region — fix: role="region" keeping its name | fix |
| F-03 | minor | qa BUG-01 | src/app/product/[slug]/loading.tsx + page.tsx — unknown slug returns HTTP 200 (soft 404, noindex present) — already accepted by P-01 ruling "HTTP status may be 200" | wont-fix |
| F-04 | minor | qa note | tests/qa.spec.ts:10 — P-01 qa test expects noindex on /product/sample-001/, now a real page — fix: use /product/nope/ | fix |
| F-05 | minor | ux U-01 | src/components/product/CollapsibleHtml.tsx:13 — collapsed text ends in a half-clipped line (max-h-[6.4em] vs paragraph gaps) — fix: line-clamp-4 or fade | fix |
| F-06 | minor | ux U-02 | src/components/product/ProductDetail.tsx:58-75 — details label and link ~9 px apart vertically at 360 — fix: items-baseline | fix |
| F-07 | minor | ux U-03 | src/components/product/RichText.tsx:20-24 — whole description is the scroll container/tab stop, 02b says table only — suggested fix (wrap each table) conflicts with GATE 1 decision + design s1 "no rewriting the HTML" | wont-fix |
| F-08 | minor | ux U-04 | src/components/product/Breadcrumb.tsx:23 — breadcrumb links 20 px high at 1366, under 02b s7's 24 px — fix: lg:min-h-6 | fix |
| F-09 | minor | review R-02 | e2e/product-actions.spec.ts UX-011 (no DOM-order check) · AC-023 check keyed to a Tailwind class string — see 05-review.md R-02 | fix |
| F-10 | minor | review R-03 | 02-design.md:14 stale "Wide content" row · e2e/product-quality.spec.ts:11 false networkidle comment | fix |

## P-02 retro (history)
> Approved at P-02 GATE 3 (2026-12-01) and written verbatim into .agent/project.md.

R1 → Common commands — REPLACE the "# e2e:" line with:
# e2e:                 pnpm exec playwright test      (desktop 1280x800 runs every spec; mobile 360x800 runs only *.mobile.spec.ts — set a 360 viewport inside a desktop spec for phone checks; webServer builds and serves on port 3100)
# qa e2e:              pnpm build && pnpm exec next start -p 3100, then pnpm exec playwright test -c tests/playwright.qa.config.ts (and -c tests/playwright.qa.p02.config.ts) — these configs have no webServer
why: T-006/T-008/T-010 found product specs never ran on the mobile project; the fix batch hit ECONNREFUSED on both qa configs.

R2 → Project conventions — REPLACE the "test:" line with:
  - test: e2e assertions are scoped to the element under test (per card / per region, never a global count such as `main a`) and hard-code the AC's values instead of importing the config being checked; a route with `loading.tsx` streams its content hidden first, so after `goto` wait for the visible h1 (`gotoProduct` in `e2e/fixtures.ts`, or `getByRole("heading", { level: 1 })`) before measuring, never `page.locator("h1")`; after adding elements to a shared region or a `loading.tsx`, run the full e2e suite, not only the task's spec
why: review R-01 (major) — two specs went red after T-008 added loading.tsx and failed 23/30 under load.

R3 → Project conventions — REPLACE the "Folder layout:" line with:
- Folder layout: `src/app` routes; `src/components/shell` (header, bar, menu, footer), `src/components/catalogue` (listing, card, price, pagination, states) and `src/components/product` (product page; `RichText.tsx` is the only `dangerouslySetInnerHTML` in the repo — product HTML goes through it and nowhere else); `src/lib/woocommerce` (client seam → `mappers.ts` → `types.ts`, mock in `mock/`); `src/lib/richtext.ts`; `src/config` (all Thai UI copy lives in `strings.ts`, plus menu, site, footer, announcements)
why: P-02 design section 6 asked for it; the trusted-HTML decision depends on there being one raw-HTML seam.

R4 → Project conventions — ADD:
- Unit-test imports: `vitest.config.ts` has no `@` alias, so `src/lib` modules imported by Vitest tests use relative imports
why: T-001 committed a broken `@/config/site` import and had to amend.

R5 → UI / UX — REPLACE the "Command to render or screenshot pages" line with:
- Target sizes: links and buttons at least 44 px high below `lg` and at least 24 px from `lg` up; render pages with `pnpm build` + `pnpm exec next start -p <free port>` and Playwright, stopping `next-server` by PID
why: ux U-04 (breadcrumb links 20 px at 1366); the old line still says "planned — not run yet".

Plugin recommendations (not project.md; for the human to pass on):
- harness: 2 more developer hand-backs (T-002, T-003) arrived as the single word "placeholder"; verified by hand. Asking for "a full written report" in the prompt stopped it for T-004..T-010.
- tech-lead-plan: a task that adds `loading.tsx` (or any streaming boundary) must run every spec of that route in its DoD — T-008 ran two of seven and missed R-01. DoD count checks must not quote `wc -l` (macOS pads it). Check the Playwright project `testMatch` before assigning viewport ACs.
- qa: CLOSE ran `git stash` once (popped at once, no loss) — the agent file should forbid stash.
- guard-bash.sh: still blocks read-only greps whose text contains the dot-env string (hit again in the security fallback).
- pipeline: `/security-review` still has no fallback for a repo with no remote.

<!--
Owned by the orchestrator (main session) only - subagents must not write here.
Keeps two writers from clobbering each other and keeps status in one place, not synced with 03-tasks.md.

feature:  <slug> - matches docs/features/<slug>/ (a part of a large feature: <feature>/p0n-<name>)
phase:    SPEC | UX | PLAN | BUILD | VERIFY | TRIAGE | FIX | SHIP
gate:     open = keep working | awaiting-pm = stopped for human approval (outline gate, GATE 1-3, or an amendment)
outline:  docs/features/<feature>/00-outline.md when the work was split into parts, else -
part:     P-0n currently in progress, else -
base:     commit recorded when BUILD starts - VERIFY reviews the diff from here
status:   todo | in-progress | implemented | verified | blocked | done
          (no per-task review status: review and qa run once over the whole feature, in VERIFY)
decision: pending | fix | wont-fix - set by the human at TRIAGE (GATE 2), never by an agent
-->
