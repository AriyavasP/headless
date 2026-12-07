# rea-storefront

หน้าร้านแบบ headless ของ [1577shop.co.th](https://1577shop.co.th) ร้านสินค้าสุขภาพและความงาม ใช้แทนหน้าบ้านเดิมที่เป็นธีม WordPress ส่วน WooCommerce ยังเป็นระบบหลังบ้านสำหรับสินค้า ราคา คูปอง คำสั่งซื้อ ลูกค้า และใบกำกับภาษี

## สถานะ

อยู่ระหว่างพัฒนา หน้าเว็บ (Next.js) อ่านข้อมูลผ่าน backend ภาษา Go ใน [backend/](backend/README.md) เสมอ ถ้า backend ไม่ได้ตั้ง `WOOCOMMERCE_BASE_URL` จะตอบด้วยข้อมูลจำลอง (mock) ยังไม่ได้ต่อระบบชำระเงิน ตะกร้า และ login

## เทคโนโลยีที่ใช้

- Next.js 16 (App Router, server rendering), React 19, TypeScript (strict)
- Tailwind CSS 4, Swiper
- Vitest (unit test), Playwright (end-to-end test)
- Backend: Go 1.24 (standard library, `go-redis`, `pgx`), Redis, PostgreSQL

## เริ่มต้นใช้งาน

ต้องมี Node.js 24 ขึ้นไป และ npm และ Go 1.24 ขึ้นไป (Docker ใช้เมื่อต้องการ Redis หรือ Postgres)

ต้องรัน 2 โปรเซส ใช้ 2 terminal:

```bash
# terminal 1: backend (พอร์ต 8080) ไม่ต้องตั้งค่าอะไร จะใช้ข้อมูลจำลอง
npm run backend

# terminal 2: หน้าเว็บ (พอร์ต 3000)
npm install
npm run dev
```

จากนั้นเปิด <http://localhost:3000>

### เลือกแหล่งข้อมูลของ backend

backend อ่านค่าจากไฟล์ `.env` (ที่ root หรือใน `backend/`) เหมือน Next.js และค่าจาก environment variable จริงจะชนะไฟล์เสมอ

```bash
cp .env.example .env     # แก้ค่าใน .env แทนการพิมพ์ยาวๆ ทุกครั้ง
```

หรือใส่ค่าชั่วคราวหน้าคำสั่ง:

```bash
npm run backend                                                   # ข้อมูลจำลอง
WOOCOMMERCE_BASE_URL=http://localhost:8081 npm run backend        # WordPress ในเครื่อง (../wordpress)
WOOCOMMERCE_BASE_URL=https://www.1577shop.co.th npm run backend   # production (อ่านอย่างเดียว)
```

### เปิด Redis และ Postgres (ไม่บังคับ)

```bash
docker compose up -d redis postgres
```

แล้วเปิดบรรทัด `REDIS_URL` และ `DATABASE_URL` ใน `.env` (ใน `.env.example` ปิดไว้ด้วย `#`) แล้วรัน `npm run backend` ใหม่

- Redis ใช้เป็น cache กลาง ถ้าไม่ได้ตั้งหรือ Redis ล่ม backend จะใช้ cache ในหน่วยความจำต่อ
- Postgres ถ้าตั้งค่าแล้วต้องเชื่อมต่อได้ ไม่งั้น backend จะไม่เริ่ม และจะรัน migration ให้อัตโนมัติ
- ตรวจสถานะได้ที่ <http://localhost:8080/readyz>

หน้าเว็บเรียก backend ที่ `http://localhost:8080` เป็นค่าเริ่มต้น เปลี่ยนได้ด้วย `BACKEND_URL` ใน `.env.local` ดูตัวแปรทั้งหมดใน [.env.example](.env.example) ค่าเหล่านี้ใช้ฝั่งเซิร์ฟเวอร์เท่านั้น ห้ามส่งไปถึงเบราว์เซอร์ และห้าม commit

## คำสั่ง

| คำสั่ง | หน้าที่ |
|---|---|
| `npm run backend` | รัน backend (Go) ที่พอร์ต 8080 |
| `npm run dev` | เปิดเซิร์ฟเวอร์สำหรับพัฒนา |
| `npm run build` | build สำหรับ production |
| `npm start` | รันจาก build ของ production |
| `npm run typecheck` | ตรวจ type ด้วย `tsc` (ไม่มี linter แยก) |
| `npm test` | รัน unit test ด้วย Vitest |
| `npx vitest run <path>` | รันไฟล์ test ไฟล์เดียว |
| `npm run e2e` | รัน test ด้วย Playwright (ดูด้านล่าง) |

### End-to-end test

- ติดตั้งเบราว์เซอร์ครั้งแรกด้วย `npx playwright install chromium`
- `playwright.config.ts` เปิด backend (`go run`) และเซิร์ฟเวอร์ Next.js ให้เอง จึงต้องมี Go ในเครื่อง ถ้าเปิดไว้แล้วจะใช้ตัวที่เปิดอยู่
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
src/lib/woocommerce/  ตัวเรียก backend ตัวแปลงข้อมูล type และข้อมูลจำลองที่ใช้ในเทสต์
backend/              บริการ Go (cmd/server, internal/...) ดู backend/README.md
docker-compose.yml    Redis และ Postgres สำหรับพัฒนา
e2e/, tests/          test ของ Playwright และ QA
scripts/              สคริปต์ดึงและสร้างรูปภาพ
docs/                 design system สเปกฟีเจอร์ และบันทึก
```

## ข้อตกลงในการพัฒนา

- UI เป็นภาษาไทย ออกแบบสำหรับมือถือก่อน ความกว้างขั้นต่ำ 360 px
- การจัด style ให้ยึดตาม [docs/design/DESIGN.md](docs/design/DESIGN.md) ใช้ theme token ใน `src/app/globals.css` ไม่ใช้ค่าสีตรงๆ
- Next.js เวอร์ชันนี้ต่างจากรุ่นเก่า ควรอ่านคู่มือใน `node_modules/next/dist/docs/` ก่อนเขียนโค้ด (ดู [AGENTS.md](AGENTS.md))
