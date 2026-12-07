# Outline: landing-page-redesign

Reference: `docs/example/landingPage.html` (saved copy of the live 1577shop.co.th home page, Glozin + Elementor). Structure read from it on 2026-12-02; section order top to bottom:
announcement bar (rotating: free delivery in 1 day / 11.11 sale / coupon ฿150 / coupon ฿300) > header + nav (logo, 6 menu items, search, login, wishlist, cart) > banner carousel > promo product carousel (13 sale sets) > promo banner "1577 Sales ลดสูงสุดถึง 75%" > product carousel > coupon block "เก็บโค้ดส่วนลดที่นี่" (3 coupons) > best sellers carousel > brand marquee (9 brands) > 5 brand carousels (Trylagina, Minus 20, Trylagina Hya, Trylagina Bright, Collakenko, L'aura) > "เลือกช้อปผ่านหมวดหมู่" (3 tiles) > latest articles carousel (6 posts) > FAQ accordion (4) > why-us icon boxes (4) > footer (contact, certifications, 2 link columns, subscribe form, copyright). Also present but outside the page flow: login/register modal, mini-cart drawer, search panel, cookie banner.

## 1. Goal and out of scope
Goal: the home page `/` (and the shared shell around every page) looks and is arranged like the reference, in Thai, on the headless storefront, keeping everything the previous `landing-page` feature already guarantees (no overflow at 360/1280, 44 px hit areas below `lg`, per-section loading/error/empty states, same-origin assets, CLS < 0.1, reduced motion, four-state UI, `docs/design/DESIGN.md` tokens only).
Out of scope for the whole feature (stay inert or absent until their own features; see section 4 for the ones that need an owner answer):
- real login / register / social login, wishlist, mini-cart drawer, live search results, coupon collecting, newsletter subscription with consent, real cookie consent storage, real blog (WordPress posts), live WooCommerce data (mock only).
- Changes to listing, category and product pages beyond what the shared shell forces.

## 2. Parts, in build order
| part | slug | delivers (something a user can use on its own) | screens (rough) | depends on |
|------|------|------------------------------------------------|-----------------|------------|
| P-01 | landing-page-redesign/p01-shell-hero | New announcement bar, header and desktop nav, mobile menu, footer shell on every page; home first screen: banner carousel in the reference arrangement | shell on all pages + home top | — |
| P-02 | landing-page-redesign/p02-product-sections | Sale-set carousel, "1577 Sales" promo banner, best sellers, brand marquee and per-brand carousels with the existing loading / error / empty states | home middle | P-01 |
| P-03 | landing-page-redesign/p03-categories-content | Category tiles ("เลือกช้อปผ่านหมวดหมู่"), coupon block (display only, per Q-03), articles teaser (per Q-04) | home lower | P-01 |
| P-04 | landing-page-redesign/p04-info-footer | FAQ, why-us, contact, footer columns and certifications, cookie notice (per Q-06) with the settled shipping/payment wording | home bottom + footer | P-01 |

P-02 to P-04 are independent of one another and may be built in any order after P-01. Each is expected to fit about 30 ACs; the shell part is the largest because it touches every page and its existing e2e tests.

## 3. Shared decisions every part must keep
| decision | chosen | why it must be decided now |
|---|---|---|
| Visual tokens | reference look is mapped onto the existing `@theme` tokens in `src/app/globals.css`; new tokens only through the design lane (`docs/design/DESIGN.md` change), never raw hex in components | `src/app/style-rules.test.ts` enforces it; two parts adding different tokens for the same reference colour would diverge |
| Home page composition | `src/app/page.tsx` stays a server component with one `Suspense` per data section; content in `src/config/home.ts` (+ `strings.ts` for Thai UI copy) | P-02..P-04 all add sections to the same page file |
| Carousel | one shared carousel component family (`src/components/home/ProductCarousel.tsx`, `BannerCarousel.tsx`, `CarouselControls.tsx`, `carouselLayout.ts`) with Swiper; no new library | brand carousels and the articles teaser must not fork it |
| Brand sections | brand = a config entry (title, product source), not a WooCommerce category; the mock catalogue supplies products by a config list of product ids (as `BEST_SELLER_IDS` does) until staging exists | the reference groups by brand, the catalogue groups by category |
| Inert controls | search, login, wishlist, cart icons and the cart/search/login panels stay inert links or buttons with the existing "not available yet" treatment of `IconButton.tsx` | shell part and every later part must agree on what a click does |
| Section states | every data section keeps skeleton / error (`SectionError`) / render-nothing-when-empty, one failing section never blanks the page | landing-page AC-022..AC-026 must not regress |
| Images | downloaded once from `cdn.1577shop.co.th/wp-content/uploads/` into `public/home/` and committed; none fetched at runtime or in tests; each at most 300 KB | previous feature rule (AC-027, AC-030); keeps the "no call to the live site" constraint |
| Shipping and payment wording | one source: a single exported config block in `src/config/` used by announcement bar, why-us, FAQ and footer; see Q-01 | the wording appears in four places in four parts; it is exactly the old F-01 conflict |

## 4. Deferred on purpose, and open questions with defaults
Questions are numbered here; each part's own spec repeats the ones it needs in its section 6.
| # | question | default if unanswered | impact if wrong |
|---|---|---|---|
| Q-01 (old F-01) | **Shipping and payment wording.** The reference says "จัดส่งฟรีใน 1 วัน" (bar), "ส่งฟรีทั่วไทยทั่วประเทศ / ส่งฟรีทุกคำสั่งซื้อ ไม่มีค่าจัดส่ง" (why-us), "จัดส่งไปต่างประเทศ คิดค่าขนส่งตามจริง" and 1-2 / 3-5 / 7-15 day delivery (FAQ), "ผ่อนชำระสูงสุด 10 เดือน", credit card and bank transfer (FAQ, why-us), cash on delivery nationwide. The storefront has no checkout, card, instalment or overseas shipping yet (payments are mocked) | Keep only claims the owner already runs today: free shipping **within Thailand** ("ส่งฟรีทุกคำสั่งซื้อภายในประเทศไทย"), cash on delivery, delivery times, overseas at actual cost on request. **Drop "ใน 1 วัน" from the bar** (conflicts with 1-2 / 3-5 days). Keep the instalment and card/transfer claims **only if the owner confirms them in writing at GATE 1 of P-04**; otherwise they are omitted. All from the single config block of section 3 | A false free-shipping or instalment claim is a legal and customer-trust risk (finance profile); wording that is too cautious loses the reference's selling points |
| Q-02 | Brand carousels: how many brands, which products | Same six brands as the reference as config entries; products picked from the mock catalogue by id; brands with no mock product render nothing (empty rule) | Wrong brand list means rework of config only |
| Q-03 | Coupon block ("เก็บโค้ดส่วนลดที่นี่"): the finance profile forbids the storefront computing or applying coupons itself | Render the three coupon cards as display only: amount, minimum spend, expiry and the "เก็บ" button inert with the unavailable treatment; no collecting until a coupon feature exists; amounts and the date come from config, flagged as placeholder until the owner confirms | If the owner wants working collect, that is a separate feature that needs the cart |
| Q-04 | Articles teaser ("บทความล่าสุด") needs a blog source that does not exist | Left out of P-03; the "บทความ / รีวิวผลิตภัณฑ์" menu item stays omitted as in storefront-shell-catalogue | Including it needs a post type and a mock data source (about 8 ACs more) |
| Q-05 | Footer subscribe form and "ผ่านการรับรองโดย" certification logos | Subscribe form stays out (project decision 2026-12-01: no newsletter without consent recording). Certification logos are included only if the owner supplies the files; otherwise omitted | Missing logos make the footer differ from the reference |
| Q-06 | Cookie notice | Static, dismissible-for-the-session notice linking to a privacy page placeholder; it stores nothing and enables no tracking; real consent is a separate feature (`.agent/regulations.md`) | Showing a banner that records no choice may mislead; omitting it departs from the reference |
| Q-07 | Sticky header | Header and bar stay non-sticky (DESIGN.md s8 decision, owner approved); the reference's sticky behaviour is not copied unless the owner reverses it | A sticky header changes the 44 px / first-screen budgets of every page |

Everything not listed (login/register modal, mini-cart, live search) is deferred to its own feature.

## 5. Changes
- 2026-12-02 — P-01 grew to 46 ACs after the 100%-match ruling (budget 30): proposal, only if the owner wants shorter gates, split into P-01a (bar, header, drawer, sticky, footer shell: AC-001..007, 024, 030..039, 045..047) and P-01b (banners: AC-008..020, 022, 023, 040..044); Q-07 (sticky) of section 4 is answered by the ruling
- 2026-12-03 — Q-03 answered by the owner: the coupon block is three cards like the reference (คูปองลูกค้าเก่า ฿300 / คูปองลูกค้าใหม่ ฿150 / คูปอง 1577shop ฿99, amounts and expiry from config as placeholders) **plus a rules modal** opened from the card (the reference's per-coupon rule lists, Thai copy from the reference); the "เก็บ" button stays inert with the unavailable treatment — no collecting until a coupon/cart feature exists. Owner also ruled the coupon block stays in P-03 in outline order (not pulled forward)
- 2026-12-03 — **P-01 shipped** at GATE 3 (owner visual check passed; no fix list; optional tech-lead-review declined). Deferred from P-01's speed-mode BUILD: the e2e specs asserting the pre-redesign UI (`e2e/shell-bar.spec.ts`, `shell-header`, `shell-menu`, `home*`, `design-shell`, `home-carousels`) are red against the new shell and remain unamended — amend them in a later part of this feature or a dedicated fast-lane task, and never change `src` to satisfy them (recorded in `.agent/project.md` → "Stale e2e specs")
