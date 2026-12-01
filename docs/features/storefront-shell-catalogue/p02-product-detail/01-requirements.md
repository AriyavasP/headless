# Requirements: product detail page (P-02)

## 1. Context and scope
- Problem solved: product cards from P-01 link to `/product/{slug}/`, which shows the 404 page. A visitor needs to open a product and see its images, price, descriptions and details, on the same mocked WooCommerce-shaped data.
- In scope:
  - `/product/{slug}/`: breadcrumb, image gallery, title, price (sale rule of P-01), short description with "show more", SKU, categories, brand (plain text), out-of-stock label, disabled add-to-cart and buy-now, full description section
  - loading, error, 404 states inside the P-01 shell
  - richer mock data for these cases
- **Out of scope** (this part): add-to-cart and buy-now behaviour (buttons are shown disabled), quantity selector, mini-cart, coupon card, wishlist heart, image lightbox/zoom, prev/next product arrows, sticky add-to-cart bar, related products, reviews, tabs (only one content panel exists), variable/grouped products, brand pages (brand is plain text), search, sanitising product HTML (owner decision: trusted content), newsletter form (removed from the whole feature), the F-08 empty-catalogue wording (deferred), real WooCommerce connection.
- Part of: `docs/features/storefront-shell-catalogue/00-outline.md`, part P-02. Outline section 3 applies as written; the shell, money formatter, sale rule, page-state conventions and strings of P-01 are reused.

**Test data the ACs rely on (mock catalogue; positions are P-01's, product `sample-<nnn>` has position nnn).**
| product | purpose |
|---|---|
| `sample-001` | not on sale, ฿1,790.00; 1 image; SKU `MOCK-001`; category บำรุงผิว; brand `แบรนด์ตัวอย่าง`; short description under 200 characters containing a `<strong>` element; description HTML with a heading `วิธีใช้`, a list of 3 items and a paragraph |
| `sample-002` | on sale: regular ฿1,290.00, sale ฿990.00 |
| `sample-003` | product name of 120 characters |
| `sample-004` | no images, no brand, empty short description, empty description |
| `sample-005` | 4 images; short description over 200 plain-text characters; description HTML containing a table 8 columns wide of unbreakable text and an image declared 1200 px wide |
| `sample-006` | out of stock |
Mock-only slugs (reachable by URL): `mock-slow` (responds after about 1.5 s), `mock-error` (the data source fails), `mock-malformed` (returns a record missing its prices). All other products have a brand, a short description under 200 characters and a one-paragraph description.

## 2. Users and permissions
| role | can | cannot |
|---|---|---|
| Visitor (anonymous, the only role) | open every product page; use the gallery, the breadcrumb, category links and "show more" | add to cart, buy, wishlist (controls are shown disabled or omitted) |

All routes are public, so the "no permission" state is not applicable.

## 3. User stories

### US-01 — See a product and its price
As a visitor I want to open a product and see its name, price and details so that I can decide whether I want it.

| AC ID | Given | When | Then |
|-------|-------|------|------|
| AC-001 | the product `sample-002` | `/product/sample-002/` is opened | inside the shell: one `<h1>` with the product name; `฿990.00` in the sale colour and `฿1,290.00` struck through (computed `text-decoration-line: line-through`); document title `สินค้าตัวอย่าง 2 | 1577shop` |
| AC-002 | the product `sample-001` | `/product/sample-001/` is opened | `฿1,790.00` appears once and no struck-through price is shown |
| AC-003 | the product `sample-001` | `/product/sample-001/` is opened | a navigation landmark named เส้นทางนำทาง lists in order: หน้าแรก (link to `/`), บำรุงผิว (link to `/product-category/skincare/`), then the product name as plain text with `aria-current="page"` (not a link) |
| AC-004 | the product `sample-001` | `/product/sample-001/` is opened | the details show รหัสสินค้า `MOCK-001`; หมวดหมู่ with บำรุงผิว as a link to `/product-category/skincare/`; แบรนด์ with `แบรนด์ตัวอย่าง` as text that is not a link |
| AC-005 | the product `sample-001` (in stock) | `/product/sample-001/` is opened and the visitor activates หยิบใส่ตะกร้า or ซื้อเลย | both controls are present with `aria-disabled="true"`; activating them changes neither the URL nor the visible content and sends no request; the text สินค้าหมด is not on the page; no heart/wishlist control, coupon card or quantity input is present in the product area |
| AC-006 | the out-of-stock product `sample-006` | `/product/sample-006/` is opened | the label สินค้าหมด is shown near the price, the price is still shown, and หยิบใส่ตะกร้า and ซื้อเลย are present with `aria-disabled="true"` |
| AC-007 | `/products/` page 1 | the visitor activates the card of `sample-002` | the URL is `/product/sample-002/` and the page shows that product's `<h1>` inside the shell (the 404 page is not shown) |

### US-02 — Look at the product images
As a visitor I want to flip through the product's images so that I can see it from several sides.

| AC ID | Given | When | Then |
|-------|-------|------|------|
| AC-008 | `sample-005` with 4 images | `/product/sample-005/` is opened | a region named แกลเลอรีภาพสินค้า shows image 1 as the visible image; 4 thumbnail buttons named `ภาพที่ 1 จาก 4` … `ภาพที่ 4 จาก 4` are shown, the first with `aria-current="true"`; the control ภาพก่อนหน้า is disabled and ภาพถัดไป is enabled |
| AC-009 | the gallery of `sample-005` showing image 1 | the visitor activates ภาพถัดไป | image 2 is the visible image and image 1 is not; thumbnail 2 has `aria-current="true"` and thumbnail 1 does not; ภาพก่อนหน้า is now enabled |
| AC-010 | the gallery of `sample-005` showing image 1 | the visitor activates the thumbnail `ภาพที่ 4 จาก 4` | image 4 is the visible image; thumbnail 4 has `aria-current="true"`; ภาพถัดไป is disabled |
| AC-011 | `sample-001` with exactly 1 image | `/product/sample-001/` is opened | the image is shown; there are no thumbnail buttons and no ภาพก่อนหน้า / ภาพถัดไป controls |

### US-03 — Read about the product
As a visitor I want the short description, with a way to read all of it, and the full description so that I understand what the product is and how to use it.

| AC ID | Given | When | Then |
|-------|-------|------|------|
| AC-012 | `sample-001`, short description of 200 plain-text characters or fewer | `/product/sample-001/` is opened | the short description is shown in full, its `<strong>` markup is rendered as a `strong` element (no literal `<strong>` text on the page), and there is no ดูเพิ่มเติม control |
| AC-013 | `sample-005`, short description of more than 200 plain-text characters | `/product/sample-005/` is opened | the short description is collapsed: its visible height is less than its full content height; a button ดูเพิ่มเติม with `aria-expanded="false"` is shown |
| AC-014 | the collapsed short description of `sample-005` | the visitor activates ดูเพิ่มเติม | the whole text is visible (visible height equals full content height); the button is now named ดูน้อยลง with `aria-expanded="true"` |
| AC-015 | the expanded short description of `sample-005` | the visitor activates ดูน้อยลง | the text is collapsed again and the button is named ดูเพิ่มเติม with `aria-expanded="false"` |
| AC-016 | `sample-001` with description HTML | `/product/sample-001/` is opened | a heading รายละเอียดสินค้า is shown, and below it the description is rendered as markup: a heading `วิธีใช้`, a list with exactly 3 items and the paragraph; no literal HTML tags appear as text |

## 4. Error / edge cases
| AC ID | situation | expected behaviour | HTTP/UI |
|-------|-----------|--------------------|---------|
| AC-017 | `/product/nope/`, `/product/SAMPLE-001/` (slug match is exact, case-sensitive) | the P-01 Thai 404 page inside the shell, with Next's `<meta name="robots" content="noindex">` and a link to `/products/` | 404 page UI |
| AC-018 | `/product/mock-slow/` while the data source is still responding | the shell plus a product-shaped skeleton (container `aria-busy="true"`) is visible before the data arrives; when it arrives the skeleton is replaced by the product and none remains | loading state UI |
| AC-019 | `/product/mock-error/` (data source fails) | inside the shell: the Thai error message and a button ลองอีกครั้ง; no stack trace, no internal error text, no partial product | error state UI |
| AC-020 | the error state of AC-019 is shown | the visitor activates ลองอีกครั้ง | a new request for the page is sent to the server; because the source still fails, the error state is shown again and the button works again |
| AC-021 | `/product/mock-malformed/` (record missing its prices) | the same error state as AC-019; the server log has a line with the product id and the field name; the page shows no part of the record | error state UI |
| AC-022 | `sample-004` has no images | `/product/sample-004/` is opened | a placeholder image of the same size as a product image is shown with `alt=""`; no thumbnail buttons and no ภาพก่อนหน้า / ภาพถัดไป controls | UI |
| AC-023 | `sample-004` has no brand, no short description and no description | `/product/sample-004/` is opened | no แบรนด์ row, no short-description block and no รายละเอียดสินค้า heading are on the page; the name, price, SKU, category and disabled buttons are shown | UI |

Not applicable and why: the visitor saves nothing (no failed-save case); data is read-only, so a product changing while a page is open shows on the next request; "empty" is a missing product, which is the 404 of AC-017; no permission (all routes public).

## 5. Non-functional
| AC ID | type | measurable criterion |
|-------|------|----------------------|
| AC-024 | responsive | at viewport 360 x 800, `/product/sample-003/` (120-character name) has `document.documentElement.scrollWidth` at most 360 and the name is fully visible inside the page width |
| AC-025 | responsive | at viewport 360 x 800, `/product/sample-005/` (wide table and 1200 px image in the description) has `document.documentElement.scrollWidth` at most 360; the description's own content may scroll sideways inside its container |
| AC-026 | network | with Playwright's host guard on, opening `/product/sample-005/` sends every request (document, scripts, fonts, images) to the app's own host and none to any other host |
| AC-027 | accessibility | `/product/sample-001/` and `/product/sample-005/` each contain exactly one `<h1>`, and every control in the gallery, the "show more" control and the two action buttons has a non-empty Thai accessible name |

## 6. Assumptions and open questions
| # | question | default if unanswered | impact if wrong |
|---|----------|----------------------|-----------------|
| 1 | Short descriptions longer than how many plain-text characters get "show more"? | 200 characters (HTML tags stripped), one constant in configuration; collapsed height is about 4 lines | owner wants another threshold: one-line config change |
| 2 | Is a "description tab" needed when only one panel exists? | No tab widget: a section headed รายละเอียดสินค้า; tabs return when reviews or other panels are built | small layout change later |
| 3 | Which category is shown in the breadcrumb when a product has several? | the first category Woo returns; all categories are listed as links in the details | breadcrumb path differs from the live site |
| 4 | Is the product description HTML rendered unsanitised? | Yes, decided by the owner (trusted content, no sanitiser library, project.md "Decisions made"); recorded in the threat model | a non-owner editor could add script: stored XSS; needs a sanitiser decision |
| 5 | Finance-profile rows (repeat, provider event, concurrency, limits, rounding, correction, period, permission, audit, failure) | not applicable: this part moves no money and writes nothing; it only displays prices Woo returns through P-01's `formatMoney` and sale rule | none |
| 6 | `/product/` mock-only slugs `mock-slow`, `mock-error`, `mock-malformed` are reachable by URL | accepted, same as P-01: they exist only in the mock source, which staging replaces | harmless on a mock deployment |
