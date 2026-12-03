feature: landing-page-redesign/p01-shell-hero
phase: BUILD (complete — all tasks done or waived)
gate: awaiting-pm
outline: docs/features/landing-page-redesign/00-outline.md
part: P-01
base: 69ce0fa5e86f19c996e53e5a44bcfa88e8d13771
current_task: - (BUILD finished 2026-12-03 at 8d62619; owner visual check next, then ship/extras decision)
checkpoint: npm run typecheck && npm run build   (pnpm not installed; package-lock.json in use — 03-tasks.md says pnpm, translate: npx vitest run / npx playwright test)
branch: feat/landing-page (from main, which merged feat/match-live-site)
note: BUILD COMPLETE 2026-12-03 under the owner's speed-mode ruling (see below) — 11 commits 91745c3..8d62619, final full check green (npm test, qa unit config, typecheck+build). Next: owner eyeballs the UI on localhost:3000, then decides ship / fix list / whether to amend the now-stale e2e specs. OWNER RULING 2026-12-03 — speed mode for the rest of P-01: implement per 03-tasks "Exact change" only; NO e2e authoring or Playwright runs (owner verifies UI visually); DoD per task = targeted vitest + npm run typecheck && npm run build. T-013/T-014/T-015 (new e2e specs) SKIPPED; T-016 done (2 edits); T-017 reduced to unit+build green. Consequence accepted by owner: existing e2e specs asserting old UI (shell-bar, shell-header, shell-menu, home*, design-shell, home-carousels) are STALE/RED until amended later. VERIFY reduced to owner visual check (+ optional review). Uncommitted on purpose: pnpm-lock deletion + package-lock.json, .agent/*, old feature's 05/07 artifacts, .claude/, docs/example/. OWNER RULING 2026-12-03 (coupon request): coupon block stays in P-03 per outline order (not pulled forward); scope amended — 3 reference cards + rules modal, เก็บ inert; recorded in outline section 5. P-01 gate still awaiting owner visual check.

## Task board
| id | status | note |
|----|--------|------|
| T-001 | implemented | 91745c3 (docs commit incl. 00-outline, 01, 02, 02b s10, 03-tasks); calibrated values section 10 present; checkpoint green under npm at resume |
| T-002 | implemented | dbe8087; --radius-banner + --breakpoint-nav in globals.css, DESIGN.md updated, tokens.test.ts extended; checkpoint green at resume |
| T-003 | implemented | 971ca90; six menu items incl. บทความ / รีวิวผลิตภัณฑ์, Header keyed by label; checkpoint green at resume |
| T-004 | implemented | 32ceac4; strings +4 keys & 2 fns, policy.ts new, 2 test files new; vitest 4 passed; checkpoint green |
| T-005 | implemented | dcb6de7; useAutoplayPause + useReducedMotion + shouldAutoplayRun, 4 icons (chevrons 7x11); vitest 30 passed; checkpoint green. Note: BannerCarousel inline reduced-motion (server true) vs new hook (false) — T-012 replaces |
| T-006 | implemented | 33cef32; announcements.ts (3 msgs + BAR), AnnouncementBar rebuilt (Autoplay module, useAutoplayPause, pause/play, msg-3 link, px-5 shipped — UX-015 not browser-verified per owner waiver), announcements.test.ts new; DoD run by orchestrator: vitest 11 passed, typecheck+build green. Old shell-bar e2e specs now stale/red (owner accepted). Process fix: subagents now implement-only (no Bash) — orchestrator runs all DoD |
| T-007 | implemented | 19251f8; drawer overlay z-40 + backdrop opacity-50 + panel w-[min(320px,85vw)] (s10 width "not readable" → provisional stays), title band, Tab wrap, 75rem crossing, slide-in via starting: variant; NavLink markCurrent + 1px underline hover (calibrated s10 row 4); DoD by orchestrator: style-rules + typecheck + build green; e2e skipped per ruling |
| T-008 | implemented | 1dd956b; header sticky top-0 z-30 bg-page, nav: variant throughout, centred 3-col grid (nav:h-[70px]), gaps 30/5px, markCurrent first-per-href; IconButton hideBelowLg→hideBelowNav (no other callers); DoD green; logo wrapped in div (Logo takes no className) |
| T-009 | implemented | 55a9f00; footer bg-white, columns pt-[65px] pb-6 md:pt-20 md:pb-[55px] (768-1023 not readable → md step per s10 row 7), bottom row pt-[15px] pb-[30px] md:pt-[17px] md:pb-8, border-t kept; DoD green |
| T-010 | implemented | f50cb29; banners = 7 in reference order (hero-1,2, banner-1,3,4, hero-3, banner-5), alts by position, manifest sources all verified matching (no GAP); home.test/home-images.test updated; DoD green |
| T-011 | implemented | 4ef2a1d; HeroCards.tsx deleted (by orchestrator — subagent has no delete), HeroCard type + heroCards export removed, page.tsx first block = BannerCarousel, comment per AC-028; grep clean except gone-file assertion; DoD green |
| T-012 | implemented | e0fbea2 (amended); carousel rebuilt: loop+Autoplay(3000/800), overlay arrows 10px offset never-disabled, dots 5px+19px ring current, pause btn, pill ช้อปเลย bottom-25px, zoom 1.05/0.5s hover-only+motion-safe, duplicate-slide a11y, counter announce manual-only; s10 values: arrow size not-readable→44/40px provisional, offset 10px confirmed; 1 test red on vitest trailing-slash quirk → assertion fixed to /products/? (known quirk), suite green; ShopCard real path src/components/home/ |
| T-013 | skipped | owner ruling 2026-12-03 — no new e2e authoring |
| T-014 | skipped | owner ruling 2026-12-03 — no new e2e authoring |
| T-015 | skipped | owner ruling 2026-12-03 — no new e2e authoring |
| T-016 | implemented | 8d62619; qa.home-page title drops hero (body had no hero assertion), qa.home.spec clicks first banner pill by exact name ช้อปเลย แบนเนอร์โปรโมชั่น 1577shop 1 (duplicates aria-hidden → unique); final full check green: npm test exit 0, qa unit config exit 0, typecheck+build OK |
| T-017 | done (reduced) | full regression waived by owner; final check = whole vitest suite + qa unit + typecheck + build — all green at 8d62619 |

## landing-page findings board
| id | severity | source | where | what | suggested fix | decision |
|----|----------|--------|-------|------|---------------|----------|
| F-01 | major | ux U-01 + review R-04 | src/config/home.ts:47,52,61-62 | why-us "ส่งฟรีทั่วไทยทั่วประเทศ / ส่งฟรีทุกคำสั่งซื้อ ไม่มีค่าจัดส่ง" contradicts FAQ "overseas at actual cost"; FAQ 2 promises card/transfer/10-month instalments that do not exist yet | owner wording, e.g. "ส่งฟรีทั่วประเทศไทย / ส่งฟรีทุกคำสั่งซื้อในประเทศ"; confirm or trim FAQ 2; update WHY_US in e2e/home-info.spec.ts | wont-fix |
| F-02 | minor | review R-02 + ux U-03 | src/components/home/BannerCarousel.tsx:93-95,123 | banner counter uses activeIndex/banners.length: at 768+ ends at "2 จาก 4" with ถัดไป disabled | snapIndex+1 / snapGrid.length like ProductCarousel.tsx:91; e2e check "2 จาก 2" at 1280 | wont-fix |
| F-03 | minor | review R-01 | src/components/home/BannerCarousel.tsx:100 | banner inset focus ring: top/bottom 2 px bands drawn on the image, 3:1 not guaranteed (UX-010); banner ring untested | py-1 on slide link + ring assertion in banner UX-010 test (or owner amends UX-010 to inset) | wont-fix |
| F-04 | minor | review R-03 (+ ux low-conf) | src/config/home.ts:13-28; ShopCard.tsx:19 | banner alts "แบนเนอร์โปรโมชั่น 1577shop 1,3,4,5" and hero labels "โปรโมชั่นแนะนำ 1-3" say nothing; HomeImage.alt dead on hero/tiles | alts = promo text in each banner; hero labels = brand/campaign shown; alt only on Banner; update e2e labels | wont-fix |
| F-05 | minor | ux U-02 (+ review low-conf) | src/components/home/ContactSection.tsx:11-32 + footer | contact data shown twice under two identical h2 "ช่องทางการติดต่อ" | rename home heading (e.g. "ติดต่อเรา", AC-003 text changes) or hide footer contact column on / | wont-fix |
| F-06 | minor | review R-05 | src/components/home/ContactSection.tsx:19 | tel:02-000-0000 vs footer tel:020000000 | phoneHref() in footer.ts used by both; update AC-021 tests | wont-fix |
| F-07 | minor | review R-06 | BannerCarousel.tsx:14-80, ProductCarousel.tsx:16-72, SectionError.tsx:20 | ~45 lines duplicated across carousels, already drifted | extract swiperFocus.ts + OUTLINE_PILL_CLASS | wont-fix |
| F-08 | minor | review R-07 | src/components/home/ProductCarousel.tsx:14 | full Product objects (description HTML) serialised to the client for 31 cards — bloats once real Woo data lands | render cards on server / pass a Pick<> | wont-fix |
| F-09 | minor | review R-08 | BannerCarousel.tsx:14; SectionError.tsx:7 | Thai region name outside strings.ts; unused default headingId | strings.bannerRegion; headingId required | wont-fix |

Low-confidence notes (not rows): review 05-review.md 6, ux 07-ux-audit.md 7. qa 04-test-report.md: 32/32 PASS, 0 bugs; requirement gaps 3 (AC-022..026 not browser-verified; no AC for non-GET / huge query; server HTML hero href "/products" without slash, browser lands on /products/). shell-bar.spec.ts:25 flake not reproduced by qa (2 full + 9 repeats green).
Security: /security-review not run (repo has no remote, skill needs origin/HEAD); fallback: pnpm audit "No known vulnerabilities", gitleaks/semgrep not installed, targeted diff grep clean (only fetch is the dev-only image script with https allow-list, redirect:"error", 15 s timeout). Guard blocked a grep containing the dot-env string again (plugin note).

## landing-page task board (history)
| id | status | note |
|----|--------|------|
| T-001 | implemented | 3b2b49a; checkpoint green; BEST_SELLER_IDS [107,102,112,101,120,105,116,109,125,103]; client.test 24 passed |
| T-002 | implemented | 733a592; checkpoint green; agent report was empty ("placeholder") — DoD re-verified by orchestrator: loadSection.test 5 passed, pnpm test 115 passed, vitest include *.test.tsx + @ alias |
| T-003 | implemented | b45a995; checkpoint green; 11 webp (841 KB, max 125 KB): 3 hero, 5 banner, 3 tile; home-images.test 4 passed. hero-3 = 1-1-web-4 (design named no 3rd hero; taken from banner candidates). Banners MIXED aspect: banner-2 2560x850, rest square — tell T-007 (one fixed slide box, no height jump) and flag for VERIFY |
| T-004 | implemented | b9608df; checkpoint green; home.test 6, pnpm test 125. Live copy read once. GATE 3 owner checks in src/config/home.ts: FAQ claims (COD nationwide; card at door Bangkok only; COD/transfer/card/instalments 10 months; international shipping at actual cost; delivery 1-2 / 3-5 / 7-15 days) + why-us (free delivery every order nationwide — sits beside "abroad charged at cost"; safe every step; 100% genuine). Hero labels/alts are generic own wording ("โปรโมชั่นแนะนำ 1-3", "แบนเนอร์โปรโมชั่น 1577shop 1-5") — live has alt="" and no labels; flag for VERIFY/GATE 3. Contact shows footer placeholder data (example.com) |
| T-005 | implemented | 59a92db; checkpoint green; SectionError.test 3, pnpm test 128; Plus/Minus/Alert icons. Vitest renderToStaticMarkup drops trailing slash (next/link outside Next) — test matches /products/? ; built-page slash untested — check in VERIFY. SectionError spacing own choice (UX gives no numbers) |
| T-006 | implemented | 42cf9f7; checkpoint green; 11 new tests, pnpm test 139; own browser check (temp page deleted) passed UX-003..006/013 values. Own choices for review: hidden role=status counter lives in ProductCarousel (CarouselControls props carry no position) — T-007 needs its own; longSwipesRatio 0.2 (UX-005 150 px swipe); inline width var(--slide-width) because Swiper CSS is unlayered; arrows round 1 px border-border; focus slideTo only on :focus-visible |
| T-007 | implemented | 0726599 committed to spec; checkpoint green; BannerCarousel.test 3, pnpm test 142. GAP: design — 1 per view full width: square banners 1200x1200 at 1280 (viewport 800), 330x330 at 360; banner-2 (2560x850) 1200x398 inside a 1208 px box (~810 px empty). Also: Tab does not reveal off-screen banner slides (UX s5 Carousel rule covers both carousels) — fold into the amendment |
| T-008 | implemented | 604546d; checkpoint green; agent report was empty ("placeholder") — DoD re-verified by orchestrator: HeroCategory.test 6 passed, pnpm test 151; code read: ShopCard/HeroCards/CategoryTiles match files list |
| T-009 | implemented | 6beab46; checkpoint green; InfoBlocks.test 5, pnpm test 156; own choices: tel: keeps hyphens (Footer strips them — inconsistent, flag), why-us h3, contact links text-link underline min-h-11/min-h-6 |
| T-010 | implemented | daaeea6; checkpoint green; ProductSections.test 12, pnpm test 168; headingIds best-sellers-heading / category-<slug>-heading passed to carousel and SectionError (avoids duplicate section-error-heading) |
| T-011 | implemented | 80825cb; checkpoint green; home.spec 8, full e2e 203/0/3, qa 8 + qa.p02 7, pnpm test 168; redirect removed. Own choices: page top padding 15 px at 360 (30 px put hero end at 910 > UX-001 900); AC-004 check = product link visible. Note: footer also has an h2 "ช่องทางการติดต่อ" — page has two h2 with that text (flag for UX audit) |
| T-012 | implemented | ba9a0b1; checkpoint green; home-layout 17 + network 3 = 20 passed; break check proven (AC-007). Banner ring inset (UX-010 "outside") asserted only for hero/tiles — flag for VERIFY |
| T-013 | implemented | 3234240; checkpoint green; home-carousels 26 passed; full e2e 247/0/3; break check proven (AC-032). Deviations: banner squareness asserted on img (link has padding); .swiper class locator (Swiper own class); fixed 400 ms waits in some tests (flake risk, flag) |
| T-014 | implemented | bdd6e66; checkpoint green; home-info 9 + home-quality 4; pnpm test 168; full e2e final 260/0/3 but e2e/shell-bar.spec.ts:25 (announcement bar loop, click vs Swiper transition race) failed 2 of 5 full runs — pre-existing flake, flag for VERIFY; break check proven (FAQ plus icon) |
| T-015 | implemented | 909add0; checkpoint green; AMEND A-01 (haiku): banner-2 removed, count 4, square asserted; pnpm test 143 |
| T-016 | implemented | d16985b; checkpoint green; BannerCarousel.test 5, pnpm test 145; browser: 1/2/3/3 per view at 360/768/1024/1280 (box 315/354/291/370), end states + Tab reveal OK at 1280. Flag for review: ring is inset on the link padding (UX-010 says outside the card); isFullyShown duplicated from ProductCarousel; Enter/Space and 360 next/prev not browser-tested |

## landing-page-redesign P-01 retro
> Approved by the owner 2026-12-03 and written into .agent/project.md.

R1 → Common commands + Stack + Constraints + UI/UX — REPLACE all operative pnpm commands with npm equivalents (`npm run dev/build/typecheck`, `npm test`, `npx vitest run`, `npx playwright test`); Package manager line now "npm (pnpm removed 2026-12-02; package-lock.json)".
why: pnpm is not installed on the owner's machine; every command copied from the file failed as written and the whole P-01 BUILD ran translated commands (16 pnpm mentions found).
R2 → Project conventions (test reference line) — APPEND "`renderToStaticMarkup` outside Next drops next/link's trailing slash — assert `href="/products/?"`".
why: red test in this feature's T-012 AND the previous landing-page feature's T-005 — recurred because it never reached project.md.
R3 → Project conventions — ADD "Stale e2e specs" bullet (shell-bar/shell-header/shell-menu/home*/design-shell/home-carousels are red until amended; never change src to satisfy a stale spec).
why: the owner's speed-mode ruling left these specs stale; the next agent running e2e could "fix" src to match old tests.
Also recorded in Decisions made: the 2026-12-03 speed-mode ruling and the full-width layout ruling (chat rulings do not count until written here).
File: 151 lines / ~200 budget. Historical pnpm mentions in dated Decisions rows left as history on purpose.

Plugin recommendations (not project.md; for the human to pass on):
- pipeline: never pipe the checkpoint command through `tail`/`head` without preserving the exit code (PIPESTATUS) — a masked red checkpoint let T-012 commit with a failing test this feature.
- pipeline/developer: document an "implement-only dispatch" mode (subagent runs no Bash; the orchestrator runs all DoD) for environments where subagent tool approvals do not surface — proved 10-20x faster here (22-306 s per task vs 18-min stalls); tasks that delete files need an orchestrator fallback (T-011).
- Kimi port: the Model-per-call table (haiku/sonnet/opus) has no Kimi equivalent; subagent approvals may not surface in some clients until config permission rules are loaded (needs a real client restart, not /reload-by-chat).

## Previous feature (done): apply-live-design — boards below are its history
## apply-live-design task board (history)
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

## apply-live-design findings board (history)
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

## apply-live-design retro (history)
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
