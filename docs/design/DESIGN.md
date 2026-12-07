# DESIGN.md — match-live-site

Direction: "Match 1577shop.co.th" (`docs/design/directions.md`), approved 2026-12-01 with OQ-1..OQ-8 at their defaults (`.agent/project.md` → Decisions made). This file is the rulebook for ux, developer and the UX audit. Where it differs from the live site, the difference is listed in section 8 and is deliberate. Specification only; token file is `src/app/globals.css`.

Values are the same at 360 px and desktop unless a "360 / desktop" pair is given. Desktop starts at Tailwind `lg` (1024 px).

## 1. Principles

1. **The photo carries the page.** Cards have no border, no fill, no radius, no shadow. Hierarchy comes from image, centred title, red price.
2. **Sale price is red and always sits beside the struck regular price.** Never one without the other when both exist.
3. **One primary action per screen.** Product page: navy "หยิบใส่ตะกร้า" is primary; sky "ซื้อเลย" is secondary in weight but equal in size.
4. **Look like live, pass AA like us.** Where the live site fails (1.8:1 buy-now, 15 px hit areas, no focus ring), keep the look and fix the target, text colour or focus (section 6).
5. **Mobile first at 360.** Space is generous (15 px gutter, 30 px row gap); no density tricks.

## 2. Tokens

### 2.1 Colour (`@theme`, `src/app/globals.css`)

| Token | Value | Action | Use |
|---|---|---|---|
| `--color-navy` | `#001e45` | change (was `#0b1f45`) | body text, headings, announcement bar fill, primary button fill, focus ring |
| `--color-sale` | `#c61010` | change (was `#c0281e`) | sale price only |
| `--color-sky` | `#74cee2` | change (was `#87cde0`) | buy-now fill, count badge fill, link hover |
| `--color-page` | `#f8fafc` | change (was `#f8f9fb`) | `body` background |
| `--color-border` | `#e6e8eb` | change (was `#e5e7eb`) | dividers, wishlist circle outline, accordion rules |
| `--color-muted` | `#666666` | change (was `#595f6b`) | struck regular price, breadcrumb separators, secondary text |
| `--color-body` | `#444444` | add | footer text and links, copyright |
| `--color-link` | `#001633` | add | text on sky, card-title links, footer link hover target |
| `--color-sky-soft` | `#f1f5f9` | add | reserved (coupon badge); do not use until a coupon feature exists |
| white | `#ffffff` | Tailwind `white` | image backing, text on navy, wishlist circle fill |

No other colours. Status or error states reuse `--color-sale` plus an icon and text; never colour alone.

Contrast (AA, computed): navy on page 15.8:1; white on navy 16.5:1; sale on page 5.76:1, on white 6.03:1; muted `#666` on page 5.49:1; body `#444` on page 9.3:1; link `#001633` on sky 10.0:1; navy ring on page far above 3:1.

### 2.2 Fonts and loading (`src/app/layout.tsx`)

| Variable | Family | Weights | Use |
|---|---|---|---|
| `--font-body` | IBM Plex Sans Thai Looped | 400, 600 (real 600, OQ-5) | body, prices, buttons, breadcrumb, inputs, header text |
| `--font-head` | Noto Sans Thai | variable (400-700) | h1-h6, nav links, card titles, product title, filter headings |
| `--font-footer` | Prompt | 600 | footer column headings and the "คำอธิบาย" accordion title only |

Loading: `next/font/google` (OQ-7), `subsets: ["thai","latin"]`, `display: "swap"`, each with `variable:` set to the names above; put all three `.variable` classes on `<html>`. Prompt loads weight `["600"]` only. IBM Plex loads `["400","600"]`. Remove `Noto_Sans_Thai_Looped`. Fallback if the VPS build cannot reach Google: `next/font/local` with the same three variables and woff2 files from directions.md; no CSS change needed.

`@theme` font tokens: `--font-sans: var(--font-body), ui-sans-serif, system-ui, sans-serif;` (keep name, change source), add `--font-head: var(--font-head-loaded), ...`. To avoid a self-referencing variable, name the next/font variables `--font-body-loaded`, `--font-head-loaded`, `--font-footer-loaded` and map `--font-sans`, `--font-head`, `--font-footer` in `@theme` to them. Utilities: `font-sans` (default on body), `font-head`, `font-footer`.

### 2.3 Type scale

Thai text: line-height at least 1.5 everywhere; **no letter-spacing on Thai** (OQ-4); Latin and digits inside Thai strings take no tracking either.

| Step | Size / line-height | Weight, family | Use | 360 / desktop |
|---|---|---|---|---|
| `xs` | 13 / 1.6 | 400 body | announcement bar, mobile badges | same |
| `sm` | 14 / 1.6 | 400 body | breadcrumb (listing), footer links, inputs, results count | same |
| `base` | 15 / 1.714 | 400 body | body, nav, card price, buttons (600) | same |
| `card-title` | 15 / 1.5 | 600 head | card title, 2-line clamp, centred | same |
| `md` | 16 / 1.6 | 600 head, footer 600 Prompt | filter and footer headings | same |
| `price-lg` | 24 / 1.4 (360), 26 / 1.4 (desktop) | 600 body | product-page sale price | 24 / 26 |
| `price-old-lg` | 18 / 1.4 | 400 body | product-page struck price | same |
| `title` | 26 / 1.4 | 600 head | h1 product title and page titles | same |

Body: `font-size: 15px; line-height: 1.714` (change from 16 / 1.6). Headings: `line-height: 1.4` stays (live uses 1.21, which clips Thai tone marks and fails our 1.5 rule; see section 8). `text-[28px]` (two uses today) becomes `title` 26. Add as CSS custom properties or Tailwind `text-*` tokens: `--text-xs: 13px`, `--text-sm: 14px`, `--text-base: 15px`, `--text-md: 16px`, `--text-title: 26px`, `--text-price: 24px` (override to 26px at `lg`).

### 2.4 Space, shape, layers

- Spacing steps in use: 5, 10, 15, 20, 30, 40 px (Tailwind 1, 2.5, 3.75 -> write as `[5px]`-style or add `--spacing-*` only if repeated three times). Page-header top padding 60 px (360) / 80 px (desktop), bottom 10 px.
- Container: full viewport width (owner ruling 2026-12-03 — no centred max-width column) with `px-[15px]` (360) / `px-[30px]` (desktop) side padding. Defined once as the `container-page` utility; do not repeat the literal.
- Radii: `--radius-pill: 9999px` keep (all buttons, count badge, wishlist circle). `--radius-card` **remove** (cards have none). Add `--radius-media: 5px` (product gallery main image). Listing images and thumbnails: 0.
- Banner radius: `--radius-banner: 12px` for banner boxes and their images only; other media keep `rounded-media` 5 px.
- Divider `#EBEBEB` is drawn with the `border` token `#e6e8eb`, accepted: 5 levels apart per channel (D-4).
- Elevation: none anywhere, except the sticky header (`5px 0 30px rgba(0,0,0,.08)` once it is fixed, owner ruling 2026-12-07) and mobile card heart button `shadow: 5px 0 30px rgba(0,0,0,.08)` (when built) and mobile header search. No other shadow.
- Z-layers: skip link 50; mobile menu drawer 40; header 30 (sticky, fixed once scrolled past); announcement bar 0 (scrolls away). Add nothing else without a token here.
- Motion: only opacity/transform ≤200 ms; the global `prefers-reduced-motion` rule stays.

## 3. Components

**Announcement bar** (`AnnouncementBar`): height 42 px, `bg-navy`, text white 13 px centred, slides keep prev/next arrows left and right and a close at far right. Arrow and close hit area 44 x 44 below `lg`, 24 x 24 min from `lg`; icons stay 16 px. Keeps `.on-navy` white focus ring.

**Header** (`Header`, owner ruling 2026-12-07, copies the live site): white (`#fff`) with a 1 px bottom border `--color-border` while in flow under the announcement bar. After the user scrolls past it the bar becomes `position: fixed` at the top of the viewport, white, border removed, shadow `5px 0 30px rgba(0,0,0,.08)`, slides in over 0.35 s ease-in-out (off with `prefers-reduced-motion`), and stays fixed on the way down and up; back at the top it returns to the in-flow state. A wrapper keeps the 64 / 70 px height so nothing jumps. Height 64 px (360) / 70 px (desktop). 360: burger left, logo centred (110 px wide), account and cart right, wishlist hidden. Desktop: logo left, nav centre (15 px / 600 head), then search, account, wishlist, cart. Icons are 40 px visual; hit area 44 x 44 below `lg` via padding (use `IconButton`), 40 from `lg`. Count badge: 18 px circle, `bg-sky`, text `--color-link` 10 px / 500. Logo: text wordmark until the owner puts a file in `public/` (OQ-6); the `Logo` component takes the swap.

**Nav link** (`NavLink`): 15 px / 600 head, `text-navy`, hover `text-sky` is **not allowed on text** (sky on page is 1.7:1); hover = underline 2 px navy. Min height 24 px from `lg`, 44 px in the mobile menu.

**Product card** (`ProductCard`): no background, border, radius or shadow. Image square on white, radius 0, `object-cover`/`contain` as today. Below: title centred, `card-title`, 2-line clamp with line-height 1.5 so tone marks are not cut (reserve 2 lines of height so rows align); price block centred, 10 px below title. Column padding 7.5 px (360) / 15 px (desktop); row gap 30 px. Grid 2 columns at 360, 4 from `lg`. Whole card is one link; focus ring on the link, 2 px navy, offset 2 px. Mobile pill and heart on cards are inert and deferred (OQ-8); do not build.

**Price** (`PriceView`): sale `font-body 600`, `text-sale`, 15 px (card) / 24-26 (detail). Regular: 400, `text-muted`, `line-through`, 15 px (card) / 18 (detail), 5 px gap (`gap-[5px]`) between them, centred on cards, left on detail. Screen readers: keep visually hidden "ราคาปกติ" / "ราคาลดเหลือ" text; strike is never the only cue. Format `฿1,290` (no decimals unless non-zero), `tabular-nums` not needed.

**Button** (all): pill (`rounded-pill`), height 50 px (`min-h-[50px]`), padding 16.5/20, 15 px / 600 body, centred label, no shadow, no border except noted. States: hover = opacity 0.9 (no new colour); disabled = opacity 0.5 plus `aria-disabled`; focus = global ring (white ring on navy bars only). Variants:
- Primary: `bg-navy text-white`.
- Buy-now: `bg-sky text-link` (`#001633`, 10:1, OQ-1). Never white text.
- Wishlist round: 50 x 50, 1 px `border-border`, white fill, heart icon `text-navy`; inert until a wishlist feature.
- Pagination item (OQ-3): numbered, pill 44 x 44 (360) / 40 x 40 (desktop, hit area 40 ≥ 24); current = navy fill white text with `aria-current="page"`; others transparent, navy text, 1 px `border-border`; prev/next are pills labelled in Thai; keep real `<a href>` URLs.
Product page: primary 510 wide + wishlist 50 side by side on desktop; buy-now 570 below. 360: both full width (330), stacked, 10 px gap.

**Product page** (`ProductDetail`, `ProductGallery`, `ProductActions`): gallery 600 x 600 desktop with `rounded-media`, full-bleed 360 x 360 at 360 (radius 0 at 360). Title `title` 26/600 head; price block `price-lg` + `price-old-lg`; short description 3-line clamp with "แสดงเพิ่ม" (`sm`, underline; hit area 44 high below `lg`, 24 from `lg`, via padding not visible size). Meta rows (SKU / หมวดหมู่ / แบรนด์): label 600, value 400, `base`. Accordion "คำอธิบาย": Prompt 600 16 px, divider lines `border-border`, plus/minus icon, full row is the button (min 44 high), `aria-expanded`. Coupon chip: out of scope.

**Breadcrumb**: 14 px, centred on listing, left on product; separator `text-muted`; links `text-navy`, current page `text-muted`; row min height 44 below `lg`.

**Footer** (`Footer`): no border, `bg-page`. Four columns from `lg` (ช่องทางการติดต่อ / บริการลูกค้า / 1577 Infinite / ติดตามโปรโมชั่นพิเศษ), single column stacked at 360 with 30 px between groups. Headings Prompt 600 16 px `text-navy`; links 14 px `text-body`, hover underline; link line box min 24 px from `lg`, 44 below (padding, not size). Bottom copyright row 14 px `text-body` with top divider `border-border`. No newsletter form. Payment logos deferred.

**Input / search**: 14 px, height 44 min (360) / 40 (desktop), pill radius, 1 px `border-border`; focus = global ring. Error text `text-sale` with an icon and message; never colour only.

**Empty state, error, 404, skeleton**: same tokens, centred, `title` for the heading, one pill primary button. Skeleton blocks `bg-border` square (no radius) mirroring the card; no shimmer when reduced motion is set.

## 4. Layout

- Container and gutters per 2.4. Sections stack with 30 px (360) / 40 px (desktop) vertical rhythm.
- Order: announcement bar → header → page header (breadcrumb) → content → footer. The header is sticky (owner ruling 2026-12-07, replacing the 2026-12-02 ruling that it scrolls away); the bar scrolls away.
- Listing: 2 columns at 360 (gutter 7.5 + 7.5), 3 columns 768-1023, 4 from `lg`. Filter button / sort row is out of scope (OQ-8); leave the space out, do not add placeholders.
- Product: single column at 360; from `lg` two columns, gallery left 600, info right, 30 px gap, info max ~570.
- Breakpoints: Tailwind defaults; only `sm` 640, `md` 768, `lg` 1024 are used, plus `nav` 1200 px (`--breakpoint-nav`), where the header and drawer switch. Check 360, 768, 1024 and 1280.
- Page must not scroll horizontally at 320 px.

## 5. Content

- Labels: Thai, sentence form, no trailing colon on buttons. Button copy: "หยิบใส่ตะกร้า", "ซื้อเลย". Copy lives in `src/config/strings.ts`; no literals in components.
- Money: `฿` prefix, thousands comma, no space (`฿1,290`). Dates: Buddhist year is not used; follow existing formatter.
- Status words, one per state: in stock "มีสินค้า", out "สินค้าหมด", sale shown by price pair only, loading "กำลังโหลด", error "เกิดข้อผิดพลาด". Do not invent synonyms.
- Results line: "คุณดูแล้ว N จาก M ผลลัพธ์" is kept only if pagination copy is adapted; with numbered pagination use "แสดง N จาก M รายการ".
- Titles never truncate with an ellipsis on the product page; on cards the 2-line clamp is allowed and the full title is in the link `title`/accessible name.

## 6. Rules for ux, developer and the audit

1. **Hit area (OQ-2).** Visual size stays as live. Interactive targets are at least 44 x 44 CSS px below `lg` and at least 24 x 24 from `lg`. Reach it with padding or a pseudo-element on the control; do not inflate icons. Applies to header icons, burger, bar arrows and close, nav links in the drawer, "แสดงเพิ่ม", footer links, breadcrumb links, pagination, accordion rows.
2. **Contrast.** Text 4.5:1, large text and non-text 3:1. Fixed pairings: navy/white/page, sale on white or page, muted on page, body on page, link `#001633` on sky. Sky as text colour is forbidden. White on sky is forbidden.
3. **Focus.** Global `:focus-visible` 2 px navy, offset 2 px, stays; white on navy bar. Never `outline: none` without a replacement.
4. **Thai.** No letter-spacing, line-height at least 1.5 on any Thai text (including 2-line clamps), `lang="th"` stays on `<html>`.
5. **Tokens only.** No hex, no `rounded-*` other than `rounded-pill` / `rounded-media`, no `shadow-*`, no new font in components. If a value is missing, ask for a token here first.
6. **No new chrome.** No border, fill or shadow added to cards, header, footer. A grey 1 px border on every box is the default this product rejects.
7. **Inert features** (wishlist, cart count, search) render but do nothing and carry `aria-disabled` or are links to real pages; never a dead button that looks active without saying so.
8. **Tests.** `src/app/tokens.test.ts` reads `--color-navy|sale|muted|page|sky` as `#rrggbb` from `globals.css`; keep that shape. Add assertions: white on navy, link on sky, body on page, sale on page after the values change. Visual checks at 360 and 1280 against `docs/design/samples/match-*.png`.

## 7. Token change list for `src/app/globals.css`

```
@theme {
  --color-navy: #001e45;        /* change */
  --color-sale: #c61010;        /* change */
  --color-sky: #74cee2;         /* change */
  --color-page: #f8fafc;        /* change */
  --color-border: #e6e8eb;      /* change */
  --color-muted: #666666;       /* change */
  --color-body: #444444;        /* add */
  --color-link: #001633;        /* add */
  --color-sky-soft: #f1f5f9;    /* add, unused for now */
  --radius-pill: 9999px;        /* keep */
  --radius-media: 5px;          /* add */
  /* --radius-card: 16px;          remove */
  --font-sans: var(--font-body-loaded), ui-sans-serif, system-ui, sans-serif;   /* change */
  --font-head: var(--font-head-loaded), ui-sans-serif, system-ui, sans-serif;   /* add */
  --font-footer: var(--font-footer-loaded), ui-sans-serif, system-ui, sans-serif; /* add */
}
body { font-size: 15px; line-height: 1.714; }   /* change */
h1..h6 { font-family: var(--font-head); font-weight: 600; line-height: 1.4; }  /* keep line-height, add family and weight */
```
Focus and reduced-motion blocks: keep. Type tokens (`--text-*`) per 2.3, added.

## 8. Decisions the direction did not settle

- **Heading line-height 1.4**, not the live 1.21 (Thai rule ≥ 1.5 is for body; headings of 1.4 already exist and tone marks clear at 1.4 in Noto Sans Thai; card titles use 1.5 because they clamp). Developer: verify no clipping at 360 in the screenshot.
- **Hover is underline/opacity**, never a sky text colour (live uses sky hover, which is 1.7:1).
- **Body 15 px** replaces 16 px (live), accepted because line-height 1.714 and a real Thai face compensate; floor for any text is 13 px.
- **Prompt is limited** to footer headings and the accordion title, so only one weight (600) of a third family is shipped.
- **Tablet (768-1023)** is not on the live site's documented captures; 3-column grid is our choice.
- **Pagination results copy** differs from live because load-more is not built (OQ-3).
- **Status words** in section 5 are defaults; the owner may edit `strings.ts`.
- **Page-header padding** (60/80) applies to the breadcrumb band only, not to every page.

## 9. Not this

- White boxed cards with a grey 1 px border and 16 px radius: rejected, live has none; removing them is the largest single change.
- One font for everything or a heavy bold Noto Looped: three families with roles are the live look.
- White text on sky: 1.8:1; use `#001633`.
- Sky or any light colour used as text or hover text.
- Letter-spacing -0.034em on Thai headings: reduces legibility; rejected (OQ-4).
- Centred hero, three equal feature cards, purple-blue gradient, glass blur, shadows on every card: none exist on live and none are added.
- Load-more, filter sidebar, sort, coupon chip, mini-cart, cookie banner, payment strip, card quick-add: not built until their own features (OQ-8).
- Repeating `1280px`, hex values or radius literals in components.

## 10. References

- **1577shop.co.th** (live site, listing `/products/`, product TGN0003): the reference for every value above; screenshots in `docs/design/samples/live-*.png` and the matched look in `match-*.png`.
- **WCAG 2.2 AA** (1.4.3, 1.4.11, 2.4.7, 2.4.11, 2.5.8): contrast, focus and hit-area rules.
- **GOV.UK Design System, error messages**: error text with icon, not colour only (inputs).
- **Google Fonts: IBM Plex Sans Thai Looped, Noto Sans Thai, Prompt**: the three faces, loaded via `next/font`.

## 11. Files a later build feature touches

`src/app/globals.css`, `src/app/layout.tsx`, `src/app/tokens.test.ts`, `src/components/catalogue/{ProductCard,PriceView,Pagination,EmptyState,ListingPage,ProductGridSkeleton}.tsx`, `src/components/product/{ProductDetail,ProductGallery,ProductActions,Breadcrumb,CollapsibleHtml,ProductDetailSkeleton}.tsx`, `src/components/shell/{AnnouncementBar,Header,IconButton,Logo,MobileMenu,NavLink,Footer}.tsx`, `src/config/strings.ts` (new copy), and `public/` only when the owner supplies a logo.
