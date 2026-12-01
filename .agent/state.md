feature: apply-live-design
phase: PLAN
gate: awaiting-pm
outline: -
part: -
base: -
current_task: -
checkpoint: pnpm typecheck && pnpm build
branch: feat/match-live-site
note: GATE 1 awaiting owner (2026-12-01). 01 (30 ACs, over word budget), 02, 02b (10 UX), 03 (21 tasks, T-001..T-021 sequential; 1 mechanical T-012, 1 high T-020, rest low). Defaults to confirm: req s6 OQ 1-6; ux's inert buttons at full opacity; results line wording. On approval: write rulings to project.md Decisions, record base, BUILD from T-001 then VERIFY. T-001 reads live public HTML + downloads photos; T-004 needs Google Fonts at build. Uncommitted: docs/design/, docs/features/apply-live-design/, .agent/*.

## Task board
| id | status | note |
|----|--------|------|
| T-001 | todo | |
| T-002 | todo | |
| T-003 | todo | |
| T-004 | todo | |
| T-005 | todo | |
| T-006 | todo | |
| T-007 | todo | |
| T-008 | todo | |
| T-009 | todo | |
| T-010 | todo | |
| T-011 | todo | |
| T-012 | todo | |
| T-013 | todo | |
| T-014 | todo | |
| T-015 | todo | |
| T-016 | todo | |
| T-017 | todo | |
| T-018 | todo | |
| T-019 | todo | |
| T-020 | todo | |
| T-021 | todo | |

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
