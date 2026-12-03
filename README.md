# rea-storefront

หน้าร้านแบบ headless ของ [1577shop.co.th](https://1577shop.co.th) ร้านสินค้าสุขภาพและความงาม ใช้แทนหน้าบ้านเดิมที่เป็นธีม WordPress ส่วน WooCommerce ยังเป็นระบบหลังบ้านสำหรับสินค้า ราคา คูปอง คำสั่งซื้อ ลูกค้า และใบกำกับภาษี

## สถานะ

อยู่ระหว่างพัฒนา ตอนนี้แอปใช้**ข้อมูลจำลอง (mock) เท่านั้น** ยังไม่ได้เขียนตัวเชื่อมต่อ WooCommerce จริง และยังไม่ได้ต่อระบบชำระเงิน

## เทคโนโลยีที่ใช้

- Next.js 16 (App Router, server rendering), React 19, TypeScript (strict)
- Tailwind CSS 4, Swiper
- Vitest (unit test), Playwright (end-to-end test)

## เริ่มต้นใช้งาน

ต้องมี Node.js 24 ขึ้นไป และ npm

```bash
npm install
npm run dev
```

จากนั้นเปิด <http://localhost:3000>

ไม่ต้องตั้งค่า environment variable ใดๆ ให้ปล่อย `WOOCOMMERCE_BASE_URL` ว่างไว้ ถ้าตั้งค่า แอปจะ error เพราะยังไม่มีตัวเชื่อมต่อจริง

ไฟล์ [.env.example](.env.example) แสดงตัวแปรที่เตรียมไว้สำหรับเชื่อมต่อ WooCommerce ค่าเหล่านี้ใช้ฝั่งเซิร์ฟเวอร์เท่านั้น ห้ามส่งไปถึงเบราว์เซอร์ และห้าม commit

## คำสั่ง

| คำสั่ง | หน้าที่ |
|---|---|
| `npm run dev` | เปิดเซิร์ฟเวอร์สำหรับพัฒนา |
| `npm run build` | build สำหรับ production |
| `npm start` | รันจาก build ของ production |
| `npm run typecheck` | ตรวจ type ด้วย `tsc` (ไม่มี linter แยก) |
| `npm test` | รัน unit test ด้วย Vitest |
| `npx vitest run <path>` | รันไฟล์ test ไฟล์เดียว |
| `npm run e2e` | รัน test ด้วย Playwright (ดูด้านล่าง) |

### End-to-end test

- ติดตั้งเบราว์เซอร์ครั้งแรกด้วย `npx playwright install chromium`
- `playwright.config.ts` ยังเปิดเซิร์ฟเวอร์ด้วย `pnpm` จึงต้องมี `pnpm` ในเครื่อง หรือรัน `npm run build && npx next start -p 3100` ในอีก terminal ก่อน แล้ว Playwright จะใช้เซิร์ฟเวอร์นั้น
- บาง spec ยังตรวจ header และหน้าแรกแบบเก่า จึงยังไม่ผ่าน ได้แก่ `shell-bar*`, `shell-header`, `shell-menu*`, `home*`, `design-shell` และ `home-carousels`

## หน้าเว็บ

| Path | หน้า |
|---|---|
| `/` | หน้าแรก |
| `/products/` | สินค้าทั้งหมด |
| `/product-category/[slug]/` | สินค้าตามหมวดหมู่ |
| `/product/[slug]/` | รายละเอียดสินค้า |

## โครงสร้างโปรเจกต์

```
src/app/              route และ style ส่วนกลาง
src/components/       UI component
src/config/           ข้อความภาษาไทย เมนู เนื้อหาหน้าแรกและ footer
src/lib/woocommerce/  ตัวดึงข้อมูล ตัวแปลงข้อมูล type และข้อมูลจำลอง
e2e/, tests/          test ของ Playwright และ QA
scripts/              สคริปต์ดึงและสร้างรูปภาพ
docs/                 design system สเปกฟีเจอร์ และบันทึก
```

## ข้อตกลงในการพัฒนา

- UI เป็นภาษาไทย ออกแบบสำหรับมือถือก่อน ความกว้างขั้นต่ำ 360 px
- การจัด style ให้ยึดตาม [docs/design/DESIGN.md](docs/design/DESIGN.md) ใช้ theme token ใน `src/app/globals.css` ไม่ใช้ค่าสีตรงๆ
- Next.js เวอร์ชันนี้ต่างจากรุ่นเก่า ควรอ่านคู่มือใน `node_modules/next/dist/docs/` ก่อนเขียนโค้ด (ดู [AGENTS.md](AGENTS.md))
