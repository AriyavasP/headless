# Direction: Match 1577shop.co.th

Decided by the owner ("make the UI match the real website properly"). One direction only. Values below were read from the live site's public pages, its stylesheets (`themes/glozin/.../base.min.css`, `themes/1577shop/.../theme.min.css`, inline Customizer CSS) and from computed styles in a headless browser at 360x800 and 1280x800 on `/products/` and one product page (SKU TGN0003), captured 2026-12-01. No API endpoints were requested. Raw downloads are in the session scratch area, not in the repo.

## Derived from the product (one line each)
- **Who and how often.** Thai shoppers, mostly on a phone, occasional visits: guidance and generous space, not density.
- **Content.** Product photography on white and big promo price numbers; the image carries the page.
- **Numbers.** Sale price in red against a struck-through regular price, always shown together.
- **Language.** Thai: the live site uses designed-Thai fonts (below), body line-height 1.714 (25.71px at 15px), headings 1.21 with tight negative tracking on Thai.

## Type: what the live site really uses

| Role | Live family and weight | Where |
|---|---|---|
| Body, prices, buttons, breadcrumb, header icons text | **IBM Plex Sans Thai Looped** 400 (Customizer `body{font-family}`); 600 is requested for prices and buttons but only the 400 file is loaded, so the browser fakes the bold | `body` |
| Headings, nav links, card titles, product title, filter headings | **Noto Sans Thai** 400 and 600 (`--gz-heading-font`, heading weight 600) | `h1`-`h6`, `.primary-navigation`, `li.product h2 a`, `h1.product_title` |
| Footer column headings, product-tab titles (Elementor) | **Prompt** 600 | footer widgets, "คำอธิบาย" |
| Loaded but not seen on these pages | K2D, Anuphan (Elementor Google-fonts CSS), Instrument Sans (declared, no Thai, never wins) | -- |

Font files (all woff2, same-origin on the live site): `/wp-content/fonts/ibm-plex-sans-thai-looped/tss_AoJJRAhL3BTrK3r2xxbFhvKfyBB6l7hHT30L9AGKoWGo.woff2` (Thai), `...L9BWKoQ.woff2` (Latin); `/wp-content/fonts/noto-sans-thai/iJWQBXeUZi_OHPqn4wq6hQ2_hbJ1xyN9wd43SofNWcdfKI2hX2g.woff2` (Thai), `...NWcdfPI2h.woff2` (Latin); Prompt under `/wp-content/uploads/elementor/google-fonts/fonts/prompt-*.woff2`. These are Google Fonts files re-hosted by WordPress.

**How to load here, no new dependency:** `next/font/google` already works in this repo (it self-hosts at build) and its catalogue contains all three: `IBM_Plex_Sans_Thai_Looped` (weights 100-700, subsets thai, latin), `Noto_Sans_Thai` (variable, thai, latin) and `Prompt` (100-900, thai, latin). Declare IBM Plex at 400 and 600 (real 600, better than the live fake bold), Noto Sans Thai variable, Prompt 600 only if the footer headings are kept in Prompt. Expose them as `--font-body`, `--font-head`, `--font-footer` on `<html>` and map in `@theme`. This replaces today's single `Noto_Sans_Thai_Looped`. Self-hosting the downloaded woff2 files with `next/font/local` is the fallback and also needs no dependency.

Size scale (live): 13 (announcement bar, mobile product badge) / 14 (breadcrumb on listing, footer links, input) / 15 (body, nav, card title, card price, button) / 16 (footer headings, filter headings) / 24 (mobile product price) / 26 (product title; desktop product price). Body line-height 25.71px; card title 18.15px (1.21); product title 31.46px (1.21) with letter-spacing -0.034em (-0.884px). Thai tracking: the live heading rule applies -0.034em to Thai too. Project rule says no letter-spacing on Thai, so this is flagged as OQ-4.

## Colour: live value against today's token

Live source of truth is the `:root` block of `theme.min.css` plus the Customizer overrides. The body renders `#f8fafc` and not the declared `--gz-body-bg:#f0f6ff`.

| Token (`@theme`) | Today | Live value | Action | Used for |
|---|---|---|---|---|
| `--color-navy` | `#0b1f45` | `#001e45` | change | body text, announcement bar, primary button fill, headings |
| `--color-sale` | `#c0281e` | `#c61010` | change | sale price (`--gz-color-price-sale`) |
| `--color-sky` | `#87cde0` | `#74cee2` | change | buy-now button, cart/wishlist count badge, link hover (`--gz-color-primary`) |
| `--color-page` | `#f8f9fb` | `#f8fafc` | change (tiny) | page background (`--gz-color-light-grey`) |
| `--color-border` | `#e5e7eb` | `#e6e8eb` | change (tiny) | wishlist round button border, dividers (`--gz-border-color`) |
| `--color-muted` | `#595f6b` | `#666666` (struck regular price), `#444444` (footer text, `--gz-color-grey`) | change, and add `--color-body: #444444` | struck price, footer links and copyright |
| `--color-link` | none | `#001633` | add | card title links, footer links, text on sky (`--gz-link-color`, `--gz-text-color-on-primary`) |
| `--color-sky-soft` | none | `#f1f5f9` | add | coupon discount badge on the product page |
| header background | `bg-white` + `border-b border-border` | transparent over the page, no visible border or shadow (`0 1px 3px transparent`) | change component | header |

Contrast (WCAG 2.2 AA, computed): navy `#001e45` on page `#f8fafc` 15.8:1; white on navy 16.5:1; sale `#c61010` on page 5.76:1 and on white 6.03:1 (passes); struck `#666` on page 5.49:1 (passes); footer `#444` on page 9.3:1; `#001633` on sky `#74cee2` 10.0:1.

**Conflict 1, buy-now button.** Live is white text on sky `#74cee2` = **1.8:1**, fails 4.5:1. Keep the live fill, use text `#001633` (10.0:1, which is also the theme's own `--gz-text-color-on-primary`). Today's code already uses dark text on sky, so keep that. See OQ-1.

Decorative border `#e6e8eb` on `#f8fafc` is 1.17:1; it is a divider and the wishlist-circle outline, not the only cue for a control (the heart icon is). Acceptable.

## Space and shape (live)

| Thing | Live | Today | Action |
|---|---|---|---|
| Container | 1200 + 30 px padding each side (1260 box) on desktop; 15 px gutter on mobile | `max-w-[1280px]` | change to 1260 box, 30 / 15 px padding |
| Card | **no border, no background, no radius, no shadow**; image on white, text centred below; column padding 15 px (7.5 px on mobile), 30 px row gap | white card, 1 px border, `rounded-card` 16 px | change: remove chrome (largest single change) |
| Card image | square, radius 0 on listing (the 16 px Customizer value is scoped to Elementor home carousels); product gallery image radius 5 px | square | keep square, gallery 5 px |
| Buttons | pill, radius 30 px, height 50 px, padding 16.5/20, 15 px / 600 | pill, `min-h-12` (48 px) | change to 50 px; pill token stays |
| Load-more button | navy pill 180x51, padding 17/30, 15 px / 600 | numbered pagination | difference of behaviour (OQ-3) |
| Wishlist round button | 50x50, 1 px `#e6e8eb` border, radius 30 | none | add (inert, like the header icons) |
| Mobile card action | navy pill ~103x60 plus 46 px white circular heart with `5px 0 30px rgba(0,0,0,.08)` shadow | none | add (inert) |
| Count badge | 18 px circle, `#74cee2`, text `#001633` 10 px / 500 | similar | change colours |
| Coupon chip (product page) | white box, 1 px `#e6e8eb`, radius ~10, badge `#f1f5f9` r 4, button navy | none | out of scope unless the coupon feature exists |
| Elevation | none on cards or header; one soft shadow on the mobile heart and the mobile header search | -- | none else |
| Spacing | 5 / 10 / 15 / 20 / 30 / 40 px steps; page-header padding top 80 px desktop, 60 px mobile, bottom 10 px | Tailwind default | add steps by use |

## Layout skeleton (live, both sizes)

```
Announcement bar 42px, navy #001e45, text 13px white, centred, arrows left/right, close at far right
Header desktop 70px, transparent:  [logo 110px]   [หน้าแรก  สินค้าทั้งหมด  ผลิตภัณฑ์บำรุงผิว ...]   [search][account][wishlist 0][cart 0]
Header mobile 64px:                [burger]            [logo centred 110px]            [account][cart 0]
Listing:  breadcrumb centred 14px  >  (mobile: Filter button + sort)  >  grid 4 col desktop / 2 col mobile
          card = image 1:1 / title Noto 600 15px centred, 2 lines / ฿sale red 600 + ฿regular grey struck 400
          mobile card also: [หยิบใส่ตะกร้า pill][heart]
          foot of list: "คุณดูแล้ว 16 จาก 106 ผลลัพธ์" + progress rule + [โหลดเพิ่ม]
Product desktop:  breadcrumb row 76px with prev / grid / next arrows
          [gallery 600x600 r5] [title 26/600  price 26 red + 18 grey struck  coupon chip  short description 3 lines + "แสดงเพิ่ม"
                                [หยิบใส่ตะกร้า 510x50 navy][heart 50]  [ซื้อเลย 570x50 sky]  SKU / หมวดหมู่ / แบรนด์]
          accordion "คำอธิบาย" (+), then footer (4 columns: ช่องทางการติดต่อ / บริการลูกค้า / 1577 Infinite / ติดตามโปรโมชั่นพิเศษ)
Product mobile:   gallery full-bleed 360x360, title 26px, price 24px, buttons full width 330x50 stacked
```

## Rendered samples

Capture sizes 360x800 and 1280x800 (page clipped to the first 1800 px). Our build: `pnpm build` + `next start -p 3217`, mock data (placeholder tiles, so product photos differ by design). Server stopped by PID afterwards.

| | 360 | 1280 |
|---|---|---|
| Live listing `/products/` | `docs/design/samples/live-list-360.png` | `docs/design/samples/live-list-1280.png` |
| Ours listing | `docs/design/samples/ours-list-360.png` | `docs/design/samples/ours-list-1280.png` |
| Live product (TGN0003) | `docs/design/samples/live-prod-360.png` | `docs/design/samples/live-prod-1280.png` |
| Ours product (`/product/sample-001/`) | `docs/design/samples/ours-prod-360.png` | `docs/design/samples/ours-prod-1280.png` |
| Matched look, listing (real live titles, prices and photos) | `docs/design/samples/match-list-360.png` | `docs/design/samples/match-list-1280.png` |
| Matched look, product | `docs/design/samples/match-product-360.png` | `docs/design/samples/match-product-1280.png` |

Sources of the matched samples: `docs/design/samples/match-list.html`, `docs/design/samples/match-product.html` (standalone; they hotlink the live fonts and photos, so they need network and, opened from `file://`, may fall back to system fonts because the font host sends no CORS header; the PNGs were captured with the fonts loaded). The matched samples are judged from their screenshots: the mobile listing is nearly indistinguishable from live; the desktop listing differs from live only by the filter sidebar and sort row, which the repo does not have.

## Top visual differences, most noticeable first

1. **Card chrome.** Ours: white boxed card, 1 px grey border, 16 px radius, left-aligned title. Live: borderless, background-less, centred title and price. This is on every listing screen.
2. **Typography.** Ours: one font (Noto Sans Thai Looped) at one family for everything and bold. Live: IBM Plex Sans Thai Looped body, Noto Sans Thai 600 for titles/nav, 15 px base with 25.7 px line-height, product title 26 px. Titles on live are heavier and larger on mobile (card title 15/600 against ours 14/400).
3. **Price block.** Ours: sale and regular prices small, crammed on one line with no gap and in a 14 px navy bold. Live: sale 15/600 red `#c61010`, struck regular 15/400 grey with a 5 px gap, centred; on product page 26/600 red and 18/400 grey.
4. **Header and bar.** Ours: wordmark text "1577shop", white header with bottom border, 36 px bar, navy small text. Live: the real logo image (110 px wide), transparent header with no line, 42 px bar with 13 px text, mobile header with burger left, centred logo and only account and cart on the right; wishlist is shown on desktop only.
5. **Product page structure.** Ours: image 450 px with 24 px radius on the left, text on a plain page, label-value list in grey. Live: 600 px gallery, 26 px title, big red price, coupon chip, 3-line short description with "แสดงเพิ่ม", a navy pill with a round heart beside it, a sky pill below, SKU/categories/brand rows in bold labels, an "คำอธิบาย" accordion row with divider lines, footer with four columns.
6. **Page background and tint.** `#f8f9fb` to `#f8fafc` and navy `#0b1f45` to `#001e45`: barely visible; sale red `#c0281e` to `#c61010` slightly stronger.
7. **Listing behaviour.** Live has a left filter sidebar (desktop) or a "Filter" button (mobile), a sort control, and "load more" with a progress line; ours has numbered pagination. Different feature, not a style gap.
8. **Footer.** Live footer: four column widgets (Prompt 600 headings), no border, bottom copyright row with payment logos; ours: single address block, white with border. The newsletter form was dropped by the owner and stays out.

## Open questions, each with a recommended default

- **OQ-1 Buy-now contrast.** Live white-on-sky is 1.8:1. Default: sky `#74cee2` fill with `#001633` text (10:1). Ask the owner to accept the dark text.
- **OQ-2 Touch targets.** Live header icons are 40x40, the nav links 25 px high, "แสดงเพิ่ม" 15 px high, the footer links ~17 px high. Rule is 44 px below `lg` and 24 px from `lg`. Default: keep the live visual size but make the hit area 44x44 on mobile via padding on icons and the show-more link, and give footer links and nav links a 24 px minimum height on desktop. Looks the same, passes.
- **OQ-3 Pagination.** Live uses "load more" plus a progress line; the repo has numbered pagination as accepted work. Default: keep numbered pagination (crawlable URLs, already built), restyle it to match the live pill look; "load more" is a feature change for the owner to approve.
- **OQ-4 Letter-spacing on Thai headings.** Live titles use -0.034em. Project rule (Thai, no tracking) and readability say no. Default: no letter-spacing on Thai; accept a very slightly wider title than live.
- **OQ-5 Real 600 weight.** Live fakes the 600 of IBM Plex Sans Thai Looped from the 400 file. Default: load the real 600 (a tiny visual change, slightly cleaner).
- **OQ-6 Logo.** Live logo is a webp image at `cdn.1577shop.co.th/wp-content/uploads/2026/08/150.webp` (110 px wide, 8 KB). Default: owner supplies the file (ideally SVG) into `public/`; until then keep the text wordmark. Not downloaded into `src/`.
- **OQ-7 Fonts via next/font/google.** It fetches from Google at build time, which is allowed (no dependency) but the build needs outbound network. Default: use it; if the VPS build cannot reach Google, use `next/font/local` with the woff2 files above.
- **OQ-8 Out-of-scope live elements.** Filter sidebar, sort, coupon chip, mini-cart drawer, cookie banner, payment-logo strip, wishlist and quick-add buttons on cards. Default: build only inert or visual parts that exist in an accepted feature; add the rest when their feature is planned.

## Not changed by this direction
Colours or fonts for states we have and the live pages lack (error, loading skeleton, 404): use the same tokens. Focus ring stays navy 2 px (the live site has no visible focus style; we keep ours for AA 2.4.7 and 2.4.11).

## Recommendation
Single direction already chosen: implement as written, resolving OQ-1 and OQ-2 with the defaults above. Next step is a SYSTEM-mode pass producing `docs/design/DESIGN.md`, then developer tasks for the token changes in `src/app/globals.css`, the font swap in `src/app/layout.tsx`, `ProductCard`, `PriceView`, `Header`, `Footer`, `AnnouncementBar`, `ProductDetail`, `ProductActions`.
