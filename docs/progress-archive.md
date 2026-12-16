# Progress

อัปเดต 2026-12-07 | branch `feat/cart` (แตกจาก `main` @ `ab55d0a`) | commit ตะกร้าแล้ว (`1fd9fef`)

## เสร็จแล้ว: ตะกร้า (C1-C3 ใน `TASKS-cart-login.md`)
- C1 backend: `backend/internal/{api,woo,mock}/cart.go`
- C2 ข้อมูลและ cookie: `src/lib/woocommerce/cart-*.ts`, `src/app/cart/actions.ts`
- C3 UI: `src/app/cart/`, `src/components/cart/`, `src/components/shell/CartLink.tsx`, ปุ่มหยิบใส่ตะกร้าในการ์ดและหน้าสินค้า

## ผลตรวจ
- `go vet`, `go test ./...` ผ่าน | typecheck, build ผ่าน | Vitest 165/165
- e2e บนข้อมูลจำลอง: mobile 12/12, desktop 244 ผ่าน 3 ล้ม 3 ข้าม ทั้ง 3 ข้อผ่านเมื่อรันแยก
  (เทสต์ skeleton และ first screen ผลไม่คงที่ระหว่างรอบ น่าจะเกี่ยวกับ fetch cache ใน `.next/cache` ยังไม่ได้ยืนยัน)

## ยังไม่ได้ตรวจ
- เจ้าของจะทดสอบ UX เอง
- ยังไม่ได้ลองกับ WooCommerce จริง
- สินค้าแบบมีตัวเลือก (variable) ยังไม่รองรับ
- ตะกร้าหมดอายุ: รู้ได้ตอนแก้หรือลบรายการ (invalid key) เท่านั้น ไม่มีข้อความตอนเปิดหน้า

## L0 (บางส่วน)
- plugin PHP `wordpress-plugin/rea-auth/` เขียนโดย DeepSeek ตรวจโดย Claude แล้ว แต่ยังไม่ได้ `php -l` (เครื่องไม่มี PHP) และยังไม่ทดสอบกับ WordPress จริง
- ฝั่ง Go: `backend/internal/wpauth/` (interface, HTTP client, Mock, เทสต์ครอบคลุมทุก response) เขียนโดย DeepSeek `go vet`/`go test ./...` ผ่าน
- config มี `REA_AUTH_SECRET` แล้ว

## L1 (backend เสร็จ ยังไม่มี UI)
- `internal/session` (token สุ่ม เก็บเฉพาะ hash, หมดอายุ 30 วัน, PG + memory), migration `0002_sessions.sql`, state/PKCE ใช้ได้ครั้งเดียว, `SafeRedirect`
- `internal/authprov` (interface + provider จำลอง), `internal/linker` (กฎผูกบัญชีข้อ 1-4 บน memory), `internal/api/auth.go` (`/api/auth/providers`, `oauth/start`, `oauth/callback`, `me`, `logout` ใช้ header `Session-Token`)
- เขียนโดย DeepSeek `go vet`/`go test ./...` ผ่าน
- เปิดเฉพาะตอน `WOOCOMMERCE_BASE_URL` ว่าง (โหมด mock) บน WooCommerce จริงยังปิด จนกว่าจะมี identities แบบ PG (L3)
- ยังไม่ได้ทดสอบ: migration 0002 กับ Postgres จริง, `session.PG`, การต่อสายใน `main.go` (ไม่มีเทสต์)

## L2 (UI เขียนแล้ว e2e ยังไม่ผ่านครบ)
- `src/lib/auth/`, `src/app/login/`, `src/app/auth/callback/route.ts`, `src/app/account/`, `AccountLink` ใน header, `authStrings`, `e2e/login.spec.ts` (DeepSeek เขียน Claude แก้)
- typecheck และ Vitest 192 ผ่าน e2e login: 5 ผ่าน 1 ที่แก้แล้วแต่ยังไม่ได้รันซ้ำ (คาดว่าผ่าน)
- ฟอร์มอีเมล + รหัสผ่านและสมัครสมาชิกยังไม่ทำ (ต้องมี endpoint ฝั่ง backend ใน L4)
- `.env` มี `WOOCOMMERCE_BASE_URL` แล้ว: e2e ต้องรัน backend ด้วย `WOOCOMMERCE_BASE_URL=` (ว่าง) เพื่อให้เป็นโหมด mock และ login จำลองถึงจะเปิด

## L3 (โค้ดเสร็จ ยังไม่ได้ลองกับผู้ให้บริการจริง)
- `backend/internal/authprov/{google,line,facebook}.go` (DeepSeek เขียน) Google ตรวจ ID token เอง (RS256, JWKS, iss/aud/exp/nonce), LINE ตรวจผ่าน verify endpoint, Facebook ใช้ `/me` พร้อม `appsecret_proof` (Graph เริ่มต้น v26.0 ปรับด้วย `FACEBOOK_GRAPH_VERSION`) ทดสอบกับ server จำลองเท่านั้น
- ไว้ใจอีเมลเฉพาะ Google; LINE/Facebook ถ้าอีเมลตรงลูกค้าเดิมต้องใส่รหัสผ่านครั้งเดียว (`/api/auth/oauth/link`, หน้า `/login/link/`, token ชั่วคราวอยู่ใน cookie ไม่อยู่ใน URL, ใช้ได้ครั้งเดียว)
- `linker.NewPGIdentities` ใช้ตาราง `rea_identities`; redirect URI ที่ต้องลงทะเบียนกับผู้ให้บริการคือ `<PUBLIC_URL>/auth/callback/`
- เปิดบน WooCommerce จริงเมื่อมีครบ: `DATABASE_URL`, `BACKEND_API_KEY`, `REA_AUTH_SECRET`, `PUBLIC_URL` และคู่ key ของอย่างน้อยหนึ่งผู้ให้บริการ (ดู `.env.example`)
- ผล: `go vet`/`go test ./...` ผ่าน, typecheck ผ่าน, Vitest 198 ผ่าน
- ยังไม่ได้ทดสอบ: `linker.PG`, ผู้ให้บริการจริง, หน้า `/login/link/` (ไม่มี e2e), rate limit (L4)

## L4 (โค้ดเสร็จ e2e ยังไม่ได้รัน)
- backend: `POST /api/auth/login` และ `/register`, `internal/ratelimit` (ในหน่วยความจำ ต่อ instance), login ผิด 8 ครั้ง/15 นาทีต่อบัญชี และ 20 ครั้งต่อ IP, สมัคร 5 ครั้ง/ชม. ต่อ IP, ตอบ error เหมือนกันทั้งอีเมลไม่มีและรหัสผ่านผิด, key ของบัญชีเป็น sha256 ไม่เก็บอีเมลดิบ
- เว็บ: ฟอร์มอีเมลในหน้า `/login/`, หน้า `/register/`, ลิงก์ลืมรหัสผ่านไปหน้าเดิมของ WordPress (แสดงเมื่อตั้ง `WOOCOMMERCE_BASE_URL`), `e2e/login-password.spec.ts` (ยังไม่เคยรัน)
- IP จริงของผู้ใช้: Next อ่านจาก `cf-connecting-ip` แล้วส่ง `X-Client-IP` ให้ backend เชื่อถือได้เมื่อ origin รับทราฟฟิกจาก Cloudflare เท่านั้น
- ข้อจำกัด: rate limit อยู่ในหน่วยความจำ ถ้ารันหลาย instance ต้องย้ายไป Redis; mock `wpauth` ตั้งชื่อผู้ใช้ใหม่จากส่วนหน้า `@` ของอีเมล
- ผล: `go vet`/`go test -race ./...` ผ่าน (รอบ L4), typecheck ผ่าน, Vitest 206 ผ่าน

## L5 (ทบทวนแล้ว) ดู `docs/login-security-review.md`
- พบและแก้ 4 เรื่อง: login CSRF (ผูก state กับ cookie), เดารหัสผ่านผ่าน `/oauth/link` (ใส่ rate limit), ส่ง secret ผ่าน http (ปฏิเสธ), redirect ผิดโดเมนหลัง proxy (ใช้ `PUBLIC_URL`)
- **ห้ามเปิดจริงจนกว่าคนหรือโมเดลอื่นตรวจโค้ด login ซ้ำ**
- รอเจ้าของตัดสินใจ: LINE/Facebook สมัครใหม่ไม่ได้จนกว่าจะมีวิธียืนยันอีเมล

## ผล e2e ทั้งชุด (2026-12-07, โหมด mock, desktop)
- รอบแรก 255 ผ่าน 9 ล้ม 3 ข้าม แก้สเปกแล้ว 5 ข้อ (ไอคอนบัญชีเป็นลิงก์จริง 4 ข้อ, สเปก login ใช้ locator กำกวม 1 ข้อ) ตอนนี้ผ่านทั้งหมด รวม `login.spec.ts` และ `login-password.spec.ts`
- เหลือเทสต์ skeleton/loading ล้มไม่คงที่ (รอบแรก 4 ข้อ รอบต่อมา 3 และ 2 ข้อ ข้อที่ล้มเปลี่ยนทุกรอบ): `design-product` AC-028, `design-states` AC-024, `product-states` AC-018 และ UX-007 เป็นอาการเดียวกับที่บันทึกไว้ก่อน L0 น่าจะเกี่ยวกับ fetch cache ใน `.next/cache` ยังไม่ได้ยืนยันสาเหตุและยังไม่ได้เทียบกับ `main`
- ยังไม่ได้รัน mobile project ในรอบนี้

## ข้อมูลใน WooCommerce จริง (dev) ให้เหมือน mock (2026-12-07)
- สร้างสินค้า 30 ชิ้น หมวด 3 หมวด แบรนด์ 1 แบรนด์ รูปภาพ ราคา ลดราคา สินค้าหมด (sample-006) และอันดับขายดี เหมือน `backend/internal/mock/data` ตรวจเทียบผ่าน API แล้วตรงกัน (ต่างแค่ `sale_price` ที่ Woo ใส่ค่าเท่าราคาปกติเมื่อไม่ลดราคา และ ID)
- สินค้าสาธิตเดิม 6 ชิ้น (ID 19, 21, 22, 24, 25, 27) ถูกตั้งเป็นร่าง ไม่ได้ลบ ย้อนกลับได้ที่ WP Admin
- สคริปต์: `scripts/seed-woocommerce.php` (รันซ้ำได้ จับคู่ตาม slug)
- พบ 2 เรื่องในธีม `1577shop`: hook `rename_product_slug` (`inc/woocommerce/class-custom.php` บรรทัด 336) ลงทะเบียนซ้ำด้วยจำนวน argument ผิดจน fatal ตอนบันทึกสินค้าครั้งที่สองใน request เดียว และเปลี่ยน slug สินค้าใหม่เป็นสุ่ม สคริปต์เลี่ยงโดยถอด hook ชั่วคราว ธีมยังไม่ได้แก้
- แก้ backend: เขียนตะกร้าครั้งแรกโดยไม่มี token ต้องขอ token ก่อน (Woo ตอบ 401 ถ้าไม่มี nonce/token), เรียงสินค้าตามลำดับร้าน (`menu_order`) เป็นค่าเริ่มต้นเหมือน mock, ปฏิเสธคำตอบที่ไม่ใช่ JSON
- ทดสอบตะกร้ากับ Woo จริงผ่าน API: เพิ่ม, แก้จำนวน, ลบ, คูปองผิด, สินค้าหมด ใช้ได้ (ยังไม่ได้ทดสอบผ่านหน้าเว็บด้วยเบราว์เซอร์)

## Navbar ให้เหมือนต้นแบบ (live 1577shop.co.th) 2026-12-07
- วัดจากเว็บจริงด้วย Playwright: ที่บนสุดพื้นขาว #fff ขอบล่าง 1px #e6e8eb สูง 70 px (64 px บนมือถือ) อยู่ใต้แถบประกาศ; เมื่อเลื่อนพ้น header จะเป็น `position: fixed` ติดขอบบน พื้นขาว ไม่มีขอบ เงา `5px 0 30px rgba(0,0,0,.08)` เลื่อนลงมาจากด้านบน 0.35 วินาที และคงอยู่ทั้งตอนเลื่อนลงและขึ้น ถึงบนสุดแล้วกลับเป็นแบบปกติ
- ทำใน `src/components/shell/StickyHeader.tsx` (IntersectionObserver, ตัวห่อคงความสูงไม่ให้หน้ากระโดด, ปิดแอนิเมชันเมื่อผู้ใช้ตั้ง reduced motion) และคีย์เฟรมใน `globals.css`
- เจ้าของสั่งเปลี่ยนจากเดิมที่ spec กำหนดว่า header โปร่งใส ไม่มีขอบ ไม่ sticky: แก้ `docs/design/DESIGN.md`, `style-rules.test.ts` (ยกเว้นเงาเฉพาะ `StickyHeader.tsx`) และ `e2e/design-shell.spec.ts` AC-008
- ตรวจแล้ว: typecheck, Vitest 206 ผ่าน และดูภาพจริงที่ 1280 กับ 360 หลังเลื่อน **ยังไม่ได้รัน e2e** (ตามกติกา) สเปก e2e อื่นที่เช็ก header เช่น `shell-header` ไม่ได้ผูกกับสี/ตำแหน่ง แต่ยังไม่ยืนยัน

### Header เต็มความกว้างเหมือนต้นแบบ
- เดิม header ใช้ `container-home` (กว้างสุด 1470 px จัดกลาง) จอกว้างโลโก้กับไอคอนจึงห่างขอบ ต้นแบบไม่จำกัดความกว้าง: วัดจากเว็บจริงที่ 1280-2560 px โลโก้ห่างขอบซ้าย 30 px และไอคอนสุดท้ายห่างขอบขวา 30 px (15 px ใต้ 1200 px)
- แก้เป็น utility `container-header` ใน `globals.css` ตอนนี้ได้ 30/30 ที่ 1280, 1920, 2560 และ 15 px ที่ 360 ตรงกับต้นแบบ เพิ่มสเปก e2e ที่ 2560 (ยังไม่ได้รัน)

## e2e ทั้งชุดรอบ 2026-12-08 (desktop + mobile, โหมด mock, Chrome)
- ผล: 260 ผ่าน, 3 ข้าม, 5 ล้ม (รอบเดียว)
- ล้ม 2 ข้อ `design-shell` AC-008 (360 และ 1280): spec คาดค่า `box-shadow` เป๊ะ แต่ Tailwind เติม ring layer ว่างนำหน้า แก้ spec ให้เช็กเฉพาะ layer ที่เห็น รันซ้ำผ่าน 11/11
- ล้ม 3 ข้อ `design-states` AC-024, `product-states` UX-007, `states-loading` AC-023: ยืนยันสาเหตุแล้วว่าเกิดจาก cache ไม่ใช่ UI พัง สเปกหลายไฟล์ใช้หมวด `mock-slow` (หน่วง 1.5 วินาที) เหมือนกัน แต่ `src/lib/woocommerce/backend.ts` ใช้ `next: { revalidate: 60 }` และ backend cache 60 วินาที จึงมีแค่ request แรกที่ช้า ข้อที่รันทีหลังไม่เห็น skeleton `states-loading` รันเดี่ยวผ่านทั้ง 2 รอบ
- แก้แล้ว (เจ้าของเลือกทางแก้ ก): `mock-slow` ไม่ถูก cache ทั้งสองฝั่ง ฝั่ง Go ใช้ `Upstream.NoCache` (ตั้งใน `mock.NewUpstream`) ฝั่ง Next ใช้ `cache: "no-store"` ใน `backend.ts` เพิ่มเทสต์ Go `TestSlowCategoryIsNeverCached` ผล: `go test ./...` ผ่าน, Vitest 206 ผ่าน, e2e ทั้งชุด (desktop + mobile) 265 ผ่าน 3 ข้าม 0 ล้ม

## คูปองหน้าแรกดึงจาก WooCommerce (2026-12-08)
- plugin `rea-auth` เพิ่ม `GET /wp-json/rea/v1/coupons` (เปิดสาธารณะ ไม่ส่งรหัสคูปอง) คืนเฉพาะคูปอง publish ที่ไม่หมดอายุ ไม่ใช้ครบจำนวน และไม่ผูกอีเมล (นิยามเดียวกับ "global coupon" ของธีม) `php -l` ผ่าน (รันใน docker php:8.2)
- Go: `GET /api/coupons` (404 จาก WordPress = ไม่มีคูปอง), mock คืน 3 ใบที่หมดอายุอีก 30 วันเสมอ Next: `listCoupons()` ใน `WooClient`, `src/lib/woocommerce/coupons.ts` (ตรวจ shape, กรองหมดอายุซ้ำ, จัดรูปแบบไทย) `CouponSection` เป็น server component ซ่อนทั้งส่วนเมื่อไม่มีคูปองหรือเรียกไม่สำเร็จ ลบรายการคูปองที่ฝังในโค้ดแล้ว
- ทดสอบกับ WordPress dev จริง (localhost:8081): ติดตั้งและเปิดใช้ `rea-auth` แล้ว สร้างคูปองทดสอบ 4 ใบ ได้เฉพาะใบที่ถูกต้อง (ตัดใบหมดอายุกับใบผูกอีเมล) ผ่าน backend ได้ผลเดียวกัน แล้วลบคูปองทดสอบทิ้ง
- ยังไม่ได้ทำ: ติดตั้ง plugin บน production, ข้อสันนิษฐานว่าคูปอง "global" ทุกใบเป็นของที่ควรโชว์หน้าแรก (ถ้าไม่ใช่ ต้องมี flag หรือรายการรหัส), ปุ่มเก็บยังพาไปหน้าบัญชีของร้านจริง

- แก้ (2026-12-08): ปุ่มเพิ่มตะกร้าล้มตลอดเมื่อเบราว์เซอร์มี cookie `rea_cart` เก่า (เช่น จากช่วงใช้ mock) เพราะ WooCommerce ตอบ 401 กับ Cart-Token ที่อ่านไม่ได้ แล้ว backend แปลงเป็น 502 หน้าเว็บจึงไม่ล้าง cookie ตอนนี้ backend ตอบ 400 `invalid cart token` ซึ่งหน้าเว็บมีโค้ดล้าง cookie และลองใหม่อยู่แล้ว เพิ่มเทสต์ Go `TestCartUnreadableTokenIsReportedAsInvalidToken` ยืนยันกับ WordPress dev จริงแล้ว ยังไม่ได้ลองในเบราว์เซอร์

## ตะกร้าแบบ optimistic และเรื่องภาระ WordPress (2026-12-08)
- ทำแล้ว: กดเพิ่มสินค้าแล้วปุ่มเป็น "เพิ่มแล้ว" และเลขบน icon ตะกร้าเพิ่มทันที (`cartCountStore.ts`, `CartBadge.tsx`) เมื่อเซิร์ฟเวอร์ตอบ ใช้เลขจริงทับ ถ้าล้มจะลดเลขกลับและปุ่มขึ้น "ไม่สำเร็จ" ยังไม่ได้รัน e2e และยังไม่ได้ลองในเบราว์เซอร์
- ความเสี่ยงเรื่องผู้ใช้เยอะ: ตอนนี้ตะกร้าอยู่ใน WooCommerce session (WordPress) ทุกการเพิ่ม/แก้/ลบ และ **ทุกครั้งที่เปิดหน้า** (เพราะ `CartLink` ใน header เรียก `/cart`) เรียก WordPress หนึ่งครั้ง dev วัดได้ 0.3 ถึง 0.8 วินาทีต่อครั้ง
- แนวทางลดภาระ (ยังไม่ได้ทำ ต้องตัดสินใจ): เก็บตะกร้าเองใน Redis (รายการ id + จำนวน ผูกกับ cookie) แสดงยอดจากแคตตาล็อกที่แคชไว้แล้ว และไปใช้ WooCommerce เฉพาะตอนใส่คูปองกับตอน checkout (สร้างตะกร้า Woo จากรายการของเรา ตรวจราคา สต็อก คูปอง แล้วสั่งซื้อ) ข้อแลก: ยอดรวมบนหน้าตะกร้าเป็นประมาณการ ราคาจริงจากกฎของธีม (dynamic pricing, แถบส่งฟรี, bundle) จะรู้ตอน checkout และต้องทำเรื่องรวมตะกร้าเมื่อ login เอง ทางเลือกกลางที่เบากว่า: เก็บเฉพาะจำนวนสินค้า (badge) ใน cookie เพื่อเลิกเรียก WordPress ทุกหน้า

## ตะกร้าแบบ drawer เหมือนต้นแบบ (2026-12-08)
- `CartDrawer` (client, อยู่ใน `layout.tsx`) เลื่อนเข้าจากขวา มี overlay เฟด 300 ms (ปิดเมื่อตั้ง reduced motion), skeleton ระหว่างโหลด, แถวสินค้า (รูป ชื่อ ราคา ถังขยะ มี spinner ตอนลบ), ของแถมราคา 0 บาทแสดงเป็น "จำนวน: N" ไม่มีปุ่มลบ, แถบคูปองเลื่อนแนวนอนพร้อมปุ่ม "ใช้คูปอง", ส่วนลด (เขียว) และยอดรวมสุทธิ, ปุ่ม "ชำระเงิน" (ตอนนี้พาไปหน้า `/cart/` เพราะยังไม่มี checkout) รองรับ Esc, focus trap, คืน focus, ล็อกการเลื่อนหน้า
- เปิดได้ 2 ทาง: กด icon ตะกร้า (โหลดตะกร้าเอง; กด Cmd/Ctrl+คลิกหรือปิด JS ยังไปหน้า `/cart/`) และตอนกดเพิ่มสินค้า (เปิดทันทีด้วย skeleton แล้วเติมจากผลของ action ไม่เรียก WordPress ซ้ำ)
- คูปองในแถบมาจาก `/api/coupons` ตัวเดียวกับหน้าแรก ตอนนี้ plugin ส่ง `code` ด้วย (เพราะต้องใช้ใส่คูปอง และร้านจริงแสดงรหัสในหน้าเว็บให้ทุกคนอยู่แล้ว) ปุ่ม "ใช้คูปอง" เรียก `applyCoupon(code)` ถ้าไม่ผ่านเงื่อนไข (เช่นขั้นต่ำ) แสดงข้อความในลิ้นชัก
- ผลตรวจ: typecheck และ Vitest 209 ผ่าน, `php -l` ผ่าน, HTML ของ dialog render ถูกต้อง **ยังไม่ได้ดูในเบราว์เซอร์และยังไม่ได้รัน e2e** e2e ชุดตะกร้าเดิมน่าจะต้องปรับ เพราะการกดเพิ่มสินค้าจะเปิด drawer ที่คลุมหน้า
- ปรับ drawer ให้ใกล้ต้นแบบมือถือขึ้น: แถบ "🎉 ยินดีด้วย..." (แสดงเมื่อมีของแถม), รูปสินค้า contain 80x90, เส้นคั่นประ, ราคาปกติขีดฆ่า (เพิ่ม `regularPrice` ใน `CartItem` จาก `prices.regular_price`), คูปองที่ยอดไม่ถึงขั้นต่ำจางและกดไม่ได้, ส่วนลดสินค้า = ราคาปกติรวม (รวมของแถม) ลบยอดสุทธิ เหมือนต้นแบบ ยังไม่ได้ดูในเบราว์เซอร์
- ยังไม่มี: ปุ่มเพิ่ม/ลดจำนวนใน drawer (ต้นแบบมีแค่ลบ), แถบข้อความ "ยินดีด้วย..." (มาจากธีม), ราคาก่อนลดขีดฆ่า (ข้อมูลตะกร้าไม่มีราคาปกติ)

## drawer: แลกซื้อสินค้าพิเศษ และแก้ font/สี (2026-12-08)
- แก้: พื้นส่วนล่างใช้ `#f8fafc` (CSS จริงของ live ทับค่าธีมเดิม `#f5f5f5`); font ทั้ง drawer เป็น stack `Arial, Noto Sans Thai` (token `--font-cart`) เพราะ body stack ของ live คือ Instrument Sans, Arial ซึ่งไม่ได้โหลด ตัวเลขกับตัวละตินจึงเป็น Arial ส่วนไทยตกไป Noto; หัวข้อกับป้ายยอดใช้ Noto Sans Thai
- กฎของธีม (อ่านจาก `class-redeem.php`): สินค้าแลกซื้อคือสินค้าที่ publish ในหมวด slug `redeem`; แถบ marketing ใช้ยอดรวมหลังคูปอง เทียบเกณฑ์ 2000 บาท (`glozin_child_marketing_bar_min_amount`) ถึงเกณฑ์แล้วโชว์ "ยินดีด้วย..." และลิสต์แลกซื้อ ไม่ถึงโชว์แถบความคืบหน้า "ซื้ออีก ฿X เพื่อรับสิทธิ์แลกซื้อสุดพิเศษ!" แก้ที่ผมเคยใช้เงื่อนไข "มีของแถม" ซึ่งผิด
- ทำแล้ว: `MarketingBar` กับ `RedeemProducts` (เขียนโดย DeepSeek ผมตรวจและต่อเข้า drawer) carousel scroll-snap 1.2 ใบต่อหน้า ลูกศร จุด ปุ่ม "หยิบใส่ตะกร้า" ใช้ `addToCart` เดิม ค่าเกณฑ์อยู่ที่ `REDEEM_MIN_BAHT` ใน `src/config/home.ts` (ต้องให้ตรงกับของร้านจริง) ถ้าไม่มีหมวด `redeem` หรือดึงไม่ได้ จะไม่แสดงส่วนนี้
- dev WordPress: สร้างหมวด `redeem` กับสินค้าทดสอบ 2 ตัว (id 104, 108) ชื่อ "(แลกซื้อ) สินค้าทดสอบแลกซื้อ A/B" ลบได้เมื่อไม่ใช้ บั๊กธีม `rename_product_slug` ยังทำให้สร้างสินค้าตัวที่สองใน request เดียวกันล้ม

## loading skeleton และ UX หน้า landing กับ cart (2026-12-08, ให้ DeepSeek เขียน ผมตรวจและต่อ)
- landing: เดิมส่วนคูปองรอข้อมูลจาก WooCommerce โดยไม่มี Suspense ทำให้ทั้งหน้ารอคูปอง ตอนนี้ห่อด้วย `<Suspense fallback={<CouponSkeleton />}>` (`CouponSkeleton.tsx` ขนาดเท่าของจริง กันหน้ากระโดด) ส่วนสินค้าขายดี โปรโมชัน และแบรนด์มี skeleton อยู่แล้ว ข้อแลก: ถ้าไม่มีคูปองเลย skeleton จะหายไปและหน้าขยับขึ้นเล็กน้อย
- cart: `loading.tsx` เป็น skeleton โครงเดียวกับ `CartView` (แถวสินค้า คูปอง ยอดรวม) แทนข้อความล้วน `CartView`: แถวที่กำลังทำงานจางลงพร้อม spinner ในปุ่มที่กด (ลบ เพิ่ม ลด ใช้/ลบโค้ด), ปุ่มใช้โค้ดเปลี่ยนเป็น "กำลังใช้โค้ด...", ยอดรวมจางและมีข้อความสถานะสำหรับโปรแกรมอ่านหน้าจอ, ลบสินค้าแล้วโฟกัสไปที่หัวข้อ (ไม่หลุด), ใช้โค้ดสำเร็จโฟกัสอยู่ที่ช่องกรอก, ข้อความสถานะหายเองใน 4 วินาที ข้อความผิดพลาดมีปุ่มปิด ไม่ได้ทำ optimistic ที่หน้าตะกร้า
- ตรวจ: typecheck และ Vitest 214 ผ่าน e2e ยังไม่ได้รัน (เจ้าของรันเอง) เทสต์ที่ตรวจข้อความสถานะหลังกดปุ่มในหน้า `/cart/` อาจต้องดู เพราะข้อความหายเองใน 4 วินาที

## badge จาก cookie และปุ่มจำนวนใน drawer (2026-12-08)
- `CartLink` อ่านเลขจาก cookie `rea_cart_count` (httpOnly, เขียนคู่กับ `rea_cart`) แทนการเรียก WordPress ทุกหน้า เขียนใหม่ทุกครั้งที่ action ของตะกร้าสำเร็จและตอนเปิด drawer (`remember()` ใน `actions.ts`) ล้างพร้อม `clearCartToken` ข้อแลก: ถ้าตะกร้าหมดอายุหรือแก้จากที่อื่น เลขอาจค้างจนกว่าจะมี action หรือเปิด drawer; หน้า `/cart/` เขียน cookie ตอน render ไม่ได้
- drawer มีปุ่ม − จำนวน + (เรียก `updateCartItem`, ลดต่ำกว่า 1 ไม่ได้, ของแถมไม่มีปุ่ม) ข้อความ aria ใช้ `decreaseQuantity` และ `increaseQuantity`
- ตรวจ: typecheck และ Vitest 214 ผ่าน **ยังไม่ได้ดูในเบราว์เซอร์ ยังไม่ได้รัน e2e** (เทสต์ที่เช็กเลข badge จาก WordPress โดยตรงอาจต้องดู)

## ให้ตะกร้ารู้สึกเร็ว (2026-12-08, ยังไม่ทำ Redis)
- drawer เปลี่ยนจำนวนและลบสินค้า **ทันที** ด้วยค่าประมาณในเครื่อง (`optimistic.ts`: ปรับแถว จำนวนรวม ยอดรวม) แล้วค่อยใช้ผลจริงจากเซิร์ฟเวอร์ทับ ถ้าล้มจะคืนค่าเดิมพร้อมข้อความ
- กดจำนวนรัว ๆ ที่แถวเดียวถูกรวมเป็น 1 request (รอ 400 ms ใช้เลขสุดท้าย) และ request ทำทีละอัน (WooCommerce มี cart เดียวต่อ session) ระหว่างที่ยังมีคิว จะไม่เอาผลเซิร์ฟเวอร์เก่ามาทับค่าบนจอ
- เปิด drawer ครั้งที่สองเป็นต้นไปแสดงตะกร้าเดิมทันที (ไม่มี skeleton) แล้วรีเฟรชเงียบ ๆ ข้างหลัง และเริ่มโหลดตะกร้าล่วงหน้าเมื่อเมาส์/นิ้ว/โฟกัสถึง icon (ไม่เกินทุก 10 วินาที)
- ตรวจ: typecheck และ Vitest ผ่าน (เพิ่มเทสต์ `optimistic.test.ts`) **ยังไม่ได้ดูในเบราว์เซอร์ ยังไม่ได้รัน e2e** เทสต์ e2e ของ drawer ที่คาด spinner ตอนลบอาจต้องปรับ
- ยังไม่ได้ทำ: optimistic ตอนใช้คูปอง (ยอดลดคำนวณฝั่งเราไม่ได้ ใช้ spinner ที่ปุ่ม), หน้า `/cart/`

## optimistic ทั้ง drawer และหน้า /cart/ + cache คูปอง (2026-12-08)
- ตรรกะรวมอยู่ที่ `useCartEditor.ts` (ใช้ทั้ง `CartDrawer` และ `CartView`): ลบ/เปลี่ยนจำนวน/ใช้คูปอง/ถอดคูปอง เปลี่ยนบนจอทันที ผลจริงจากเซิร์ฟเวอร์ทับภายหลัง ล้มแล้วคืนค่าเดิมหรือใช้ cart ที่เซิร์ฟเวอร์ส่งมา หน้า /cart/ ไม่มี spinner ต่อแถวแล้ว (ยกเว้นปุ่มใช้โค้ดที่ไม่รู้จัก) และไม่เอา props ใหม่จากเซิร์ฟเวอร์มาทับระหว่างที่ยังมีคำสั่งค้าง
- คูปอง: `couponCache.ts` เก็บรายการไว้ 10 นาทีต่อแท็บ (memory + sessionStorage) ใช้ร่วมกัน เริ่มโหลดเมื่อเมาส์ถึง icon ตะกร้า ตะกร้าใช้ได้คูปองเดียว: กดใบใหม่จะเปลี่ยนแทนใบเดิม (`replaceCoupon` ถอดเก่าแล้วใช้ใหม่ใน request เดียว) ยอดลดที่เห็นทันทีเป็นค่าประมาณ (percent, fixed_cart, fixed_product ตามขั้นต่ำ) ซึ่งเซิร์ฟเวอร์ทับด้วยค่าจริงจากกฎธีม ถ้ารหัสไม่อยู่ในแคชหรือยอดไม่ถึงขั้นต่ำ จะรอเซิร์ฟเวอร์ตามเดิม (spinner)
- ข้อควรรู้: ยอดลดแบบ percent ไม่คำนวณใหม่ทันทีเมื่อแก้จำนวนหลังใช้คูปอง (รอผลจริงไม่กี่ร้อยมิลลิวินาที) และถ้าร้านเพิ่ม/ลบคูปองกลางทาง รายการอาจเก่าได้สูงสุด 10 นาที (เซิร์ฟเวอร์ยังตรวจจริงทุกครั้ง)
- ตรวจ: typecheck, Vitest 220 ผ่าน **ยังไม่ได้ดูในเบราว์เซอร์ ยังไม่ได้รัน e2e** e2e ของหน้า /cart/ ที่คาด spinner/ข้อความ "กำลังอัปเดต" ต้องปรับ

## แก้ bug: เอาของออกแล้วสินค้าแลกซื้อไม่หาย (2026-12-08)
- สาเหตุ: ธีมไม่ได้ลบสินค้าแลกซื้อออกจากตะกร้าเอง (ไม่มีโค้ดลบใน `class-redeem.php`) ของเรายิ่งไม่ได้ทำ ตะกร้าจึงค้างสินค้าแลกซื้อแม้ยอดต่ำกว่าเกณฑ์
- แก้: เกณฑ์ 2000 นับจากยอดตะกร้า **ไม่รวมสินค้าแลกซื้อ** (ต่างจากธีมที่นับรวม ซึ่งทำให้สินค้าแลกซื้อพยุงยอดตัวเอง) เมื่อแก้ไขใดๆ (ลบ/เปลี่ยนจำนวน/คูปอง) ทำให้ต่ำกว่าเกณฑ์ สินค้าแลกซื้อในตะกร้าหายจากจอทันทีและถูกลบจริงด้วย request ต่อท้าย (`pruneRedeem` ใน `useCartEditor.ts`, ทั้ง drawer และ /cart/) รายการ id สินค้าแลกซื้อมาจาก `redeemIds.ts` (แคช 10 นาที) แถบความคืบหน้าใน drawer ใช้ยอดแบบไม่รวมเช่นกัน
- ยังไม่ครอบคลุม: ตะกร้าที่ผิดกฎอยู่แล้วตั้งแต่ตอนโหลด (เช่นแก้จากอุปกรณ์อื่น) จะถูกลบเมื่อมีการแก้ไขครั้งถัดไป และ checkout ต้องตรวจกฎนี้ฝั่งเซิร์ฟเวอร์ซ้ำอีกชั้น (ยังไม่มี checkout) ยังไม่ได้ดูในเบราว์เซอร์

## เกณฑ์สิทธิ์แลกซื้อตั้งจาก WooCommerce (2026-12-08)
- plugin `rea-auth` เพิ่มช่อง "Redeem threshold (THB)" ที่ WooCommerce > Settings > General (option `rea_redeem_min_amount`, default 2000) และ `GET /wp-json/rea/v1/settings` (สาธารณะ คืน `{redeemMinAmount}`) ธีมเดิมอ่านค่าเดียวกันผ่าน filter `glozin_child_marketing_bar_min_amount` ร้านเก่ากับเว็บใหม่จึงตรงกัน
- Go: `GET /api/settings` ผ่าน cache ชั้นเดิม (memory + Redis ถ้าตั้ง `REDIS_URL`, สด 60 วินาที, มี stale fallback) ถ้าไม่มี plugin (404) คืน `{}` Next: `WooClient.getSettings()`, action `loadRedeemMinBaht` (ล้ม = ใช้ `REDEEM_MIN_BAHT` ใน `config/home.ts` เป็นค่าสำรอง), `redeemConfig.ts` เก็บ id สินค้าแลกซื้อ + เกณฑ์ 10 นาที โหลดเมื่อเปิด drawer / เมาส์ถึง icon / เปิดหน้า /cart/
- ทดสอบกับ WordPress dev จริง: ค่า default 2000, ตั้ง 2500 ผ่าน wp-cli แล้ว endpoint ตอบ 2500, ลบ option แล้วกลับ 2000 `php -l` ผ่าน, `go test ./...` ผ่าน (เพิ่ม 2 เทสต์), Vitest 221 ผ่าน
- ค่าที่เปลี่ยนถึงหน้าเว็บภายใน ~60 วินาที (cache ฝั่ง backend) บวกสูงสุด 10 นาทีสำหรับแท็บที่เปิดค้าง ยังไม่มี webhook ล้าง cache **ยังไม่ได้ลองกดตั้งค่าในหน้าแอดมิน WooCommerce และยังไม่ได้ดูในเบราว์เซอร์** ต้องติดตั้ง plugin เวอร์ชันนี้บน production (ทำทีหลังตามที่ตกลง) ระหว่างนั้นเว็บใช้ 2000
- ข้อสังเกต: Redis ของโปรเจกต์มีอยู่แล้ว (`rea-redis`) และ backend ใช้เป็น cache ร่วมอยู่แล้วเมื่อตั้ง `REDIS_URL`

## ส่งต่อให้ session ใหม่ (2026-12-08)
**สถานะ:** ตะกร้า (drawer + /cart/ แบบ optimistic), login, คูปองจาก WooCommerce, สินค้าแลกซื้อ และเกณฑ์สิทธิ์แลกซื้อที่ตั้งใน WooCommerce ทำเสร็จและ commit หมดแล้ว typecheck, Vitest 221, `go test ./...` ผ่าน plugin ชื่อ "API Gateway (GO)" โดย Mind Edge Innovation v1.1.0 (โฟลเดอร์ยังเป็น `rea-auth`, route `/wp-json/rea/v1/...` ห้ามเปลี่ยนโดยไม่แก้ Go/Next)

**กติกาที่เจ้าของสั่ง:**
- ให้ DeepSeek (`deepseek-v4.1-flash:cloud` ที่ `localhost:11434`) เป็นคนเขียนโค้ดหลัก ผู้ช่วยตรวจ แก้ และรันเทสต์ (งานรอบท้ายผมเขียนเองหลายส่วน เจ้าของเตือนแล้ว) ห้ามส่ง `.env`
- ไม่รัน e2e เอง รอเจ้าของสั่ง ปัจจุบันมี e2e ของ drawer และ /cart/ ที่น่าจะต้องปรับ (spinner, ข้อความ "กำลังอัปเดต") เจ้าของบอกว่าจะทำเอง
- แก้โค้ด Go ต้องรีสตาร์ท backend (`npm run backend`) ไม่โหลดซ้ำเอง ครั้งก่อนที่ค่าตั้งไม่เปลี่ยนเพราะ backend เป็นตัวเก่า ระวังอย่าใช้ `pkill` กว้างเกินไป
- ไม่ใช้ em dash ตอบเจ้าของเป็นภาษาไทย

**สภาพเครื่อง dev:** WordPress dev ที่ `localhost:8081` (wp-cli ใน container `wordpress-1577shop-wp-cli-1`), Redis `rea-redis`, Postgres `rea-postgres` รันอยู่ backend Go ที่ :8080 (ผมเปิดใหม่ด้วย `npm run backend` log ที่ `/tmp/backend8080.log` เจ้าของอาจย้ายไปรันในเทอร์มินัลตัวเอง) ไฟล์ plugin ที่ใช้งานบน dev คือสำเนาของ `wordpress-plugin/rea-auth/rea-auth.php` ต้อง copy ไป `../wordpress/wp-content/plugins/rea-auth/` เมื่อแก้

**งานถัดไป (เรียงตามความพร้อม):**
1. Checkout: ดูสเปกร่างใน `TASKS-checkout.md` ขั้น 1-4 เริ่มได้เลย (bacs/cod ก่อน) ขั้น Omise รอเจ้าของตัดสินใจข้อใน "ต้องตัดสินใจ"
2. ติดตั้ง plugin เวอร์ชันนี้บน production (เจ้าของบอกไว้ทีหลัง) ระหว่างนั้นเกณฑ์แลกซื้อใช้ 2000
3. webhook จาก plugin ไปล้าง cache ของ backend ให้ค่าตั้งขึ้นทันที (ตอนนี้รอได้ ~60 วินาที)
4. ตะกร้าเก็บใน Redis เอง: ยังไม่ทำ ต้องวัดด้วย load test (k6) ก่อน ดูหัวข้อ "ตะกร้าแบบ optimistic และเรื่องภาระ WordPress"
5. ให้คนหรือโมเดลอื่นตรวจโค้ด login ซ้ำก่อนเปิดจริง (`docs/login-security-review.md`)
6. กฎสินค้าแลกซื้อต้องตรวจซ้ำฝั่งเซิร์ฟเวอร์ตอน checkout

## UI ให้เหมือน live ทุกหน้า (เริ่ม 2026-12-08, ยังไม่ทำ backend จริง และยังไม่รัน e2e ตามที่เจ้าของสั่ง)
- รายการเทียบและสถานะอยู่ที่ `docs/ux/parity-audit.md` DeepSeek เขียนโค้ด ผมตรวจ/รันเทสต์ ตัวช่วยเรียก DeepSeek แก้ไฟล์ (ส่งไฟล์ + คำสั่ง ได้ไฟล์ใหม่กลับ) อยู่ที่ `~/.jcode/scratch/ds.py` (ไม่อยู่ใน repo ถ้าหายให้เขียนใหม่: POST `localhost:11434/api/chat`, model `deepseek-v4.1-flash:cloud`) สคริปต์จับภาพ `shot.mjs` ก็อยู่ที่เดียวกัน
- **เสร็จแล้ว:** header (ไอคอนรถเข็น, ไม่ขีดเส้นใต้เมนูปัจจุบัน), หน้าหมวด/สินค้าทั้งหมด (breadcrumb, ตัวกรองหมวด/แบรนด์ ซ้ายบนเดสก์ท็อป off-canvas บนมือถือ, sort 5 แบบ, สลับ grid/list, ชิปตัวกรอง, โหลดเพิ่ม 16 ชิ้น, ปุ่มหยิบใส่ตะกร้า/หัวใจบนการ์ด), หน้าสินค้า (ดูตาราง audit) ฝั่งข้อมูล: Go `GET /api/products?category=a,b&brand=x&orderby=popularity|date|price|price-desc|date-asc`, `GET /api/brands`, `WooClient.listBrands()`
- **ยังไม่ทำ (ตามลำดับที่เสนอ):** เทียบ `/cart/` และหน้า login/account กับ live, ตรวจมือถือ 360 px ทุกหน้า, dropdown "All Products" (best sellers/new/sale/featured) และช่วงราคาในตัวกรอง (ต้องเพิ่ม `on_sale`/`featured` ใน Go), หน้าเนื้อหา footer (contact, howtobuy, delivery, faq, customerservice, payment, warranty, terms-and-conditions, privacy/*, refund), ค้นหา, wishlist (`/wishlist`, ตอนนี้หัวใจเก็บใน localStorage key `rea.wishlist`), บทความ `/blogs`, checkout (ดู `TASKS-checkout.md`)
- ที่รู้แล้วว่าไม่ตรง live: ปุ่ม Filter/เรียงลำดับบนมือถือสูง 44px (live 30px) เพื่อให้กดง่าย, สินค้าหมวด `redeem` โผล่ในรายการบน dev (ควรซ่อนจากแคตตาล็อก), "เก็บคูปอง" เก็บแค่ใน localStorage (`rea.collectedCoupons`) ยังไม่ผูกบัญชี, "ซื้อเลย" ไปหน้า `/cart/` จนกว่าจะมี checkout, ปุ่มก่อนหน้า/ถัดไปของสินค้าอิงสินค้าในหมวดแรก (100 ชิ้น)
- ปุ่ม +/− จำนวนใน drawer เป็นของที่เจ้าของขอเอง (ต้นแบบมีแค่ลบ) เก็บไว้
- ตรวจ: typecheck, Vitest 231, `go test ./...` ผ่าน ดูภาพจริงที่ 1280 และ 390 แล้วสำหรับหน้าหมวดและหน้าสินค้า ยังไม่ได้รัน e2e (spec หน้าหมวด/สินค้าเดิมจะล้มเพราะโครงเปลี่ยน ต้องเขียนใหม่ตอนรัน e2e)

## กติกาการทดสอบ (เจ้าของสั่ง)
- **ไม่รัน e2e เองระหว่างพัฒนา** รันเฉพาะ typecheck, Vitest และ `go test` ส่วน e2e รันเมื่อเจ้าของสั่งเท่านั้น (ตอนสั่งให้รันทั้งชุด)

## ถัดไป
1. เจ้าของทดสอบตะกร้า
2. เจ้าของสั่งรัน e2e ทั้งชุด (ตั้ง `WOOCOMMERCE_BASE_URL=` ว่างตอนรัน backend)
3. ให้คนหรือโมเดลอื่นตรวจโค้ด login ซ้ำก่อนเปิดจริง ใน `TASKS-cart-login.md` (L0 = plugin WordPress `rea-auth`)

## วิธีทำงานรอบนี้
- Claude สั่ง DeepSeek ผ่าน Ollama API (`localhost:11434`, `deepseek-v4.1-flash:cloud`) ส่งเฉพาะไฟล์ที่เกี่ยว แล้ว Claude ตรวจ แก้ และรันเทสต์ (เจ้าของอนุญาตให้ส่งโค้ดไป ollama.com สำหรับงานนี้ ไม่ส่ง `.env`)
- e2e บนเครื่องนี้: Playwright ติดตั้ง Chromium บน macOS 13 ไม่ได้ ให้ใช้ `channel: "chrome"` ใน config ชั่วคราว และใช้พอร์ตอื่นถ้าเจ้าของเปิด dev server อยู่

## 2026-12-08 (ต่อ)
- เสร็จ: หน้า cart/login ตาม live, หน้าเนื้อหา footer (HTML จาก live ใน `src/content/pages/`), ค้นหา (`/products/?q=`), wishlist (`/wishlist/`, localStorage), บทความ (`/blogs/`, Go `/api/posts`), UI checkout (ยังไม่ต่อ backend)
- Go เพิ่ม: `search`, `include` ใน `/api/products`, `/api/posts`, `/api/posts/{slug}` (รีสตาร์ท backend หลังแก้)
- ค้าง: ต่อ checkout กับ Go/Woo (ดู `TASKS-checkout.md`), `/privacy/cookies-policy` (live ไม่มีเนื้อหา), `/register/` และ `/account/` เทียบ live, ตัวกรองราคาและ "All Products" dropdown, wishlist ผูกบัญชี, e2e ที่ต้องเขียนใหม่

## Checkout ต่อ backend: bacs/cod (2026-12-09)
- Go: `POST /api/checkout` (`backend/internal/api/checkout.go`) ตรวจ input ฝั่งเซิร์ฟเวอร์ (อีเมล, เบอร์ 9-10 หลัก, state ต้องเป็นรหัส `TH-xx`, รหัสไปรษณีย์ 5 หลัก, payment bacs/cod) แล้วส่งต่อ Store API `/checkout` ด้วย Cart-Token เดิม ตอบกลับเฉพาะ order_id/order_number/status/payment_method/order_key/payment_result
- กฎสินค้าแลกซื้อตรวจซ้ำฝั่งเซิร์ฟเวอร์: ยอดไม่รวมสินค้าแลกซื้อต้องถึงเกณฑ์จาก `/api/settings` ไม่ถึง = 422 `redeem_threshold_not_met` ไม่ส่งต่อ Woo สินค้าแลกซื้อดูจาก category slug `redeem` (Store API cart ของ WC เวอร์ชันนี้ไม่ส่ง categories ใน item จึงหา id จาก `/products?category=<id>`) ถ้าหาไม่ได้จะปฏิเสธ (fail closed)
- mock: `/checkout` ใน `backend/internal/mock/cart.go`
- Next: `checkout-backend.ts` (`placeOrderRequest`), server action `src/app/checkout/actions.ts` (`placeOrder`, เคลียร์ cookie ตะกร้าเมื่อสำเร็จ), หน้า `/checkout/success/?order=&pm=`, `CheckoutView` ต่อกับ action แล้ว (จังหวัดเป็น select 77 จังหวัด `src/config/thProvinces.ts` ค่าเป็นรหัส Woo เพราะ Woo ไม่รับชื่อจังหวัดเป็นข้อความ)
- ทดสอบกับ WordPress dev จริงผ่าน curl: สั่ง cod สำเร็จ (ออเดอร์ทดสอบ #109-112 อยู่ใน dev), ตะกร้ามีสินค้าแลกซื้อและยอดไม่ถึงเกณฑ์ (ตั้ง 5000 ชั่วคราว คืนเป็น 700 แล้ว) ได้ 422 และไม่เกิดออเดอร์ typecheck, Vitest 245, `go test ./...` ผ่าน
- ต้องรู้: บน dev ผมเปิด gateway `bacs` และ `cod` ใน WooCommerce ให้ (เดิมปิดอยู่ ตอบ `payment_method_disabled`) production ต้องเปิดเอง ค่าส่งยังไม่มี shipping zone ไทย (ตอนนี้ไม่มีค่าส่ง) **ยังไม่ได้ดูหน้า /checkout ในเบราว์เซอร์ ยังไม่รัน e2e** (ตามกติกา) ยังไม่มี Omise, อีเมลยืนยัน, ใบกำกับภาษี

## Checkout UI ตรวจในเบราว์เซอร์ (2026-12-09)
- ดู `/checkout/` ที่ 1280 และ 390 px, กรอกฟอร์มจริงในเบราว์เซอร์ (Chrome ผ่าน Playwright) แล้วสั่งซื้อ bacs ได้ถึงหน้า `/checkout/success/?order=113&pm=bacs` ตะกร้าถูกล้างหลังสั่ง ข้อความ error ตอนไม่กรอกขึ้นครบ
- ปุ่ม "ชำระเงิน" ใน drawer และ "ซื้อเลย" ในหน้าสินค้าไป `/checkout/` แล้ว (เดิมไป `/cart/`)
- ปรับหน้า success เป็นการ์ดกลางหน้า และใส่ลูกศรให้ select จังหวัด (DeepSeek) Vitest 245 ผ่าน
- ยังไม่ได้รัน e2e (ตามกติกา)

## หน้าสินค้าให้ตรง live: layout และ loading (2026-12-09)
- เทียบภาพ live (`/product/1577-shop-tgn-01/`) กับเว็บใหม่ที่ 1280 และ 390 px และเฟรมช่วงโหลด พบ: กล่องคูปองโหลดฝั่ง client ทำให้ปุ่ม/คำอธิบายกระโดดลง ~93px, skeleton ไม่ตรงโครงหน้าจริง (container, คอลัมน์, ไม่มีกล่องคูปอง) และไม่ซ่อน header บนมือถือเหมือนหน้าจริง, breadcrumb ไม่มีหมวด, ไอคอนขยายรูปมีวงกลมต่างจาก live
- แก้ (DeepSeek): คูปองโหลดฝั่งเซิร์ฟเวอร์ใน `ProductDetail` ส่งเป็น `initialCoupons` (อยู่ใน HTML แรก ไม่กระโดด), skeleton ใช้ geometry เดียวกับหน้าจริง + marker `data-product-page` + ปุ่มกลมมือถือ, breadcrumb "หน้าหลัก > หมวด > สินค้า", ไอคอนขยายรูปไม่มีวงกลม
- ตรวจ: typecheck, Vitest 245 ผ่าน ดูภาพเฟรมแรก/เฟรมหลังโหลดที่ 1280 แล้ว ยังไม่ได้รัน e2e (spec หน้าสินค้าอาจต้องปรับ breadcrumb)

## หน้ารายการสินค้า: sidebar ทับ header และ layout (2026-12-09)
- bug: header ติดบนจอ (fixed สูง 70px) แต่ sidebar ตัวกรอง sticky ที่ top 30px ทำให้ส่วนบนของตัวกรองถูก header บัง (live เป็น bug เดียวกัน) แก้เป็น `lg:top-[100px]` + `max-h calc(100dvh-130px)` + scroll ในตัว เพื่อให้กดตัวกรองได้ครบ
- layout: จอกว้างกว่า ~1500px เนื้อหาเดิมขยายเต็มจอ (การ์ดใหญ่เกิน) live จำกัดความกว้างที่ 1470px เพิ่ม `max-w-[1470px]` แล้ว วัดที่ 1280/1440/1920 ตรงกับ live (การ์ด 200/240/248px)
- เพิ่ม dropdown "All Products / Best Sellers / New Products / Sale Products / Hot Products" ใน sidebar ตาม live: Go `GET /api/products?group=` (sale=`on_sale`, featured=`featured`, best_sellers=popularity, new=date) พร้อมเทสต์ ฝั่ง Next ส่งผ่าน URL `?group=` และโหลดเพิ่ม (ทดสอบกับ WordPress dev: `?group=sale` ได้ 16 รายการ)
- ตรวจ: typecheck, Vitest 245, `go test ./...` ผ่าน วัด/ดูภาพบน production build (`next start`)
- **หมายเหตุ dev server:** `next dev` ที่เปิดค้างอยู่ไม่สร้าง CSS ใหม่ให้ class ที่เพิ่งเพิ่ม (ยังเป็น `top-[30px]` เก่า) ต้องรีสตาร์ท `npm run dev` ถึงจะเห็นผล
- ยังต่างจาก live เล็กน้อย: breadcrumb หน้า /products เขียน "สินค้าทั้งหมด" (live "สินค้า") ช่วงราคายังไม่มี ยังไม่ได้รัน e2e

## ส่งต่อ session ใหม่ (2026-12-09)
**สถานะ:** checkout bacs/cod ต่อ backend แล้ว (Go `POST /api/checkout`, กฎแลกซื้อตรวจฝั่งเซิร์ฟเวอร์, หน้า success), หน้าสินค้าและหน้ารายการแก้ให้ตรง live (skeleton, คูปอง SSR, sidebar ใต้ header, max-width 1470, dropdown group) commit หมดแล้ว typecheck, Vitest 245, `go test ./...` ผ่าน ไม่มี servers ของผมค้างอยู่ (8080/3200 ปิดแล้ว) `next dev` พอร์ต 3000 เป็นของเจ้าของ ต้องรีสตาร์ทเพื่อให้ CSS ใหม่ขึ้น
**กติกาเดิมยังใช้:** DeepSeek (ollama `deepseek-v4.1-flash:cloud`) เขียนโค้ดหลัก ผมตรวจและรันเทสต์ ไม่รัน e2e จนกว่าเจ้าของสั่ง ไม่ใช้ em dash ตอบไทย ตัวช่วย `~/.jcode/scratch/ds.py` (instruction ยาวให้เขียนไฟล์ด้วย write tool แล้ว `$(cat ...)` เพราะ shell gate บล็อก path ที่เป็นตัวแปร)
**งานถัดไป:**
1. แก้ breadcrumb `/products` เป็น "สินค้า", ดูหน้ารายการ/สินค้า/checkout บนมือถือ 390px, ช่วงราคาในตัวกรอง
2. `/register/` และ `/account/` เทียบ live
3. ค่าส่ง (shipping zone ไทย), Omise, ใบกำกับภาษี, อีเมลยืนยัน (รอเจ้าของตัดสินใจ)
4. เขียน e2e ใหม่ (drawer, /cart/, หมวด, สินค้า, checkout) แล้วรันเมื่อเจ้าของสั่ง
5. ติดตั้ง plugin ใหม่ + เปิด gateway bacs/cod บน production, webhook ล้าง cache, ตรวจโค้ด login ซ้ำ
**สภาพ dev:** gateway bacs/cod เปิดใน WordPress dev แล้ว, ออเดอร์ทดสอบ #109-113, เกณฑ์แลกซื้อ dev = 700

## ส่งต่อ session ใหม่ (2026-12-09 ช่วงบ่าย)
**สถานะ:** commit หมดแล้ว typecheck, Vitest 248, `go test ./...` ผ่าน ไม่มี server ของผมค้าง (8080 ปิด) `next dev` พอร์ต 3000 เป็นของเจ้าของ
**เสร็จรอบนี้:**
- breadcrumb `/products` เป็น "สินค้า", หน้ารายการ/สินค้า/checkout บนมือถือ 390px ตรวจแล้วไม่มีเลื่อนแนวนอน
- `/register/` และ `/account/` ปรับสไตล์ให้เข้าชุดกับ login (live: `/register` เป็นหน้าว่าง, `/account/` เป็น 404 จึงไม่มีต้นแบบ)
- ซ่อนสินค้าหมวด `redeem` จากรายการ/ค้นหา/best sellers (Go `excludeRedeem`, ส่ง category id ทุกหมวดยกเว้น redeem) เข้าด้วย `?category=redeem` และ `include` ยังใช้ได้
- wishlist และคูปองที่เก็บ ผูกบัญชี: Go `internal/wishlist`, `internal/collected`, migration `0003`, `0004`, API `/api/wishlist*` และ `/api/collected-coupons*` (Session-Token) ฝั่งเว็บซิงก์ที่ `src/components/wishlist/WishlistSync.tsx` (ซิงก์ตอนเปิดหน้า และหลังออกจากหน้า login/register/auth/account, ล็อกเอาต์แล้วล้างในเครื่อง, backend ล่มไม่ล้าง) **ต้องรีสตาร์ท backend เพื่อรัน migration**
- แก้บั๊กตะกร้า: Go ตัดสินค้าแลกซื้อออกเองเมื่อยอดที่เหลือต่ำกว่าเกณฑ์ ทุกครั้งที่ลบ/แก้จำนวน/ถอดคูปอง (`cartForward` + `redeemViolation`) ทดสอบกับ dev Woo จริงแล้ว
- หน้าสินค้า 3 มุมมองตาม live: ปกติ 4 คอลัมน์, `?view=grid` 3 คอลัมน์, `?view=list` (รูป ชื่อ ราคา คำอธิบาย ปุ่มตะกร้า+หัวใจ, `ProductListItem.tsx`)
- ตัวกรองตาม live: เอาช่วงราคาออกจาก UI (backend ยังรองรับ `min_price`/`max_price`), เส้นคั่น, dropdown group แบบกำหนดเองเปิดขึ้นด้านบน
**ค้าง/รอเจ้าของ:** ค่าส่ง (shipping zone ไทย), ใบกำกับภาษี, อีเมลยืนยัน, Omise และ e2e (เจ้าของสั่งให้ทำหลัง feature เสร็จ), ตรวจโค้ด login ซ้ำ, ขึ้น production (เปิด gateway bacs/cod, webhook ล้าง cache)
**ข้อสังเกต:** แบบ list ของ live แสดงไอคอน list ไอคอนเดียว ของเรายังแสดง grid+list (ถามเจ้าของว่าจะซ่อนไหม) ค่าเริ่มต้นหน้ารายการเป็น 4 คอลัมน์ตาม live
**กติกาเดิม:** Ollama (DeepSeek `deepseek-v4.1-flash:cloud`, ตัวช่วย `~/.jcode/scratch/ds.py`) เขียนโค้ดหลัก ผมตรวจ/แก้/รันเทสต์ ไม่รัน e2e จนกว่าเจ้าของสั่ง ตอบไทย ไม่ใช้ em dash ถ้าต้องเปิด backend ชั่วคราวให้ปิดหลังใช้ (เจ้าของขอ) `next dev` ตัวที่สองเปิดไม่ได้ ให้ใช้ตัวของเจ้าของที่พอร์ต 3000

## ส่งต่อ session ใหม่ (2026-12-09 ช่วงเย็น, ปรับ UI ตามต้นแบบ)
**สถานะ:** typecheck ผ่าน, Vitest ของ business-hours ผ่าน 2 ข้อ ยังไม่ได้เปิดดูในเบราว์เซอร์ ตัวเลขขนาดทั้งหมดประมาณจากภาพ เจ้าของตรวจผ่านภาพและบอกว่า "เรียบร้อย" แล้ว
**เสร็จรอบนี้:**
- `FilterSidebar.tsx` dropdown group ให้ตรงต้นแบบ: trigger สูง 44px px-4, ตอนเปิดมุมบนเหลี่ยมและมุมล่าง 22px ขอบ navy, ตอนปิดเป็น `rounded-pill`, ลูกศรไม่หมุน, ลิสต์ติดกับ trigger มุมบน 4px ไม่มีขอบล่าง, ตัวเลือก py-[7px] px-[21px] 15px, hover/selected `#f2f2f2`
- ลำดับ animation (กัน UI ไม่ต่อกัน): ตอนเปิด trigger เปลี่ยนมุม 300ms ก่อน แล้วกรอบลิสต์ fade (delay 200ms) แล้วตัวเลือก fade+เลื่อนขึ้น 8px 450ms เรียง **ล่างขึ้นบน** (`220ms + (ท้ายสุด-index)*60ms`) ใช้ `cubic-bezier(0.22,1,0.36,1)` ตอนปิดทุกอย่างหายพร้อมกันเร็ว แล้ว trigger ค่อยกลับ pill (delay 100ms)
- sidebar เดสก์ท็อปไม่ scroll (`lg:overflow-visible`, เอา `max-h` ออก) drawer มือถือยังเลื่อนได้ (ถ้าเจ้าของอยากเอาออกด้วยค่อยแก้)
- `ProductListItem.tsx` ให้ตรง live: รูป `lg:w-[30%]`, ชื่อ leading-[1.25], ราคา 18px, ชื่อถึงราคา `mt-[36px]`, คำอธิบายถึงปุ่ม `mt-[62px]` (เนื้อหาจัดกึ่งกลางแนวตั้ง) และ `CatalogToolbar.tsx` gap ระหว่างค่าเรียงกับลูกศร 20px
- สร้าง `src/components/business-hours/BusinessHours.tsx` (+ test) ใหม่ ยังไม่ถูกใช้ในหน้าไหน เพราะหา UI "วันและเวลาทำการ" เดิมในโปรเจกต์ไม่เจอ: grid คอลัมน์คงที่ (วัน, เปิด 130px, "ถึง" 24px, ปิด 130px), disable ช่องเวลาด้วยสี/opacity (ไม่ซ่อน element), ข้อความ error จองที่ไว้ตลอด, ปุ่ม "ใช้เวลาเดียวกันทั้งหมด" คัดลอกจากวันแรกที่ติ๊ก, มือถือเรียง 2 แถวมีป้ายเล็ก
**ค้าง:** ถามเจ้าของว่า UI business hours จริงอยู่ที่ไหน เพื่อย้ายไปใช้ component นี้ ยังไม่ได้ commit ไฟล์เหล่านี้ (`next-env.d.ts` เปลี่ยนเองจาก next ไม่ใช่งานเรา)
**กติกาเดิม:** ตอบไทย ไม่ใช้ em dash ไม่รัน e2e จนกว่าเจ้าของสั่ง

## UI ตรงต้นแบบ (live) วัดด้วย Playwright (2026-12-09 ช่วงเย็น)
**วิธี:** สคริปต์ใน `~/.jcode/scratch/cmp/` (`shot.mjs`, `card.mjs`, `foot.mjs`, `tb.mjs`, `mob.mjs`) เปิด live กับ `localhost:3200` แล้วเทียบ bounding box/สี/ขนาดตัวอักษรของแต่ละ element ที่ 1280 และ 390 px
**แก้แล้ว (ตัวเลขตรง live):**
- header: ไอคอนค้นหา/บัญชี/หัวใจ ใช้ glyph จาก live (`HeaderSearchIcon`, `HeaderUserIcon`, `HeaderHeartIcon`), สี `text-ink`, ปุ่ม 40px gap 5px, badge top 5px weight 500, header มือถือ grid 73px/1fr/85px สูง 63px, hamburger 22px
- announcement bar: สูง 42px ทุกขนาด, ลูกศร 30px (สี 50%), ปุ่มปิด 10px (glyph live)
- หน้ารายการสินค้า: มือถือ ปุ่ม Filter/เรียงลำดับ 31px (padding 7/11, funnel + chevron จาก live), แสดงไอคอนมุมมองเดียวบนมือถือ, ระยะบน 30px, การ์ด: title mt15 สูง 36 (lh 18), price mt11 สูง 25, ปุ่มตะกร้า 113x46 + หัวใจ 45 (glyph live)
- footer: line-height/ระยะ/สีตรง live ทั้ง 1280 และ 390 (สูง 754 ที่ 390), copyright สี body, strip ชำระเงินเต็มความกว้างบนมือถือ
- หน้าแรก: ปุ่ม "ช้อปเลย" บนการ์ดหมวด 47px ตัวหนา
- ตะกร้าว่าง `/cart/`: ทำตาม live (หัวข้อซ้าย, ลิงก์เลือกซื้อ, จุดคั่น, "สินค้ามาใหม่" 4 ชิ้นจาก Go `orderby=date` พร้อมป้าย Sale และปุ่มหยิบใส่ตะกร้า) `src/components/cart/EmptyCart.tsx` token `--color-sale-badge`
- แก้กฎ style ที่ค้างจากรอบก่อน (red-500 ใน BusinessHours, hex #f2f2f2 ใน FilterSidebar)
- OQ-2 (hit area >=44px ใต้ lg) รักษาด้วย `after:` overlay ที่ไอคอน header, ลิงก์ติดต่อและวงกลมโซเชียลใน footer โดยขนาดที่เห็นตรง live
**ไม่ได้ทำ (ตั้งใจ):** letter-spacing -0.024em ของ live บนปุ่มและหัวข้อ (OQ-4 ห้าม letter-spacing บนไทย) ทำให้ปุ่ม/หัวข้อกว้างกว่า live 1-12 px, ระยะเยื้อง 6px ของลิงก์ footer ที่ขึ้น 2 บรรทัดบน live
**ยังไม่ได้ตรวจ:** กล่องคูปองหน้าสินค้าบนมือถือ (live กว้าง 193 ของเราเต็มแถว), ไอคอนโซเชียล footer (LINE/Facebook), ส่วนสินค้าแบรนด์บนหน้าแรก (dev ไม่มีข้อมูลแบรนด์), drawer ตะกร้า, หน้า login/checkout เทียบ live
**ใช้ DeepSeek (ollama):** footer 3 รอบ, EmptyCart (ผมตรวจ diff และย้อนการแก้ string ที่ไม่เกี่ยวข้อง 1 จุด) งานแก้ class เล็กๆ ผมทำเอง ไม่ได้รัน e2e

## ส่งต่อ session ใหม่ (2026-12-09 ช่วงค่ำ, หน้าสินค้าที่ถูกใจ + ปุ่มบนการ์ด)
**สถานะ:** commit หมดแล้ว (`ceb0d31`) typecheck, Vitest 250 ผ่าน ไม่ได้รัน e2e (ตามกติกา) ผมปิด backend 8080 ที่เปิดเองแล้ว `next dev` พอร์ต 3000 เป็นของเจ้าของ (ถ้า CSS ใหม่ไม่ขึ้นให้รีสตาร์ท)
**เสร็จรอบนี้:**
- bug การ์ดสินค้า: ปุ่ม "หยิบใส่ตะกร้า" และหัวใจตอน hover (เดสก์ท็อป) วางตามกรอบ li ไม่ใช่ตามรูป ทำให้ปุ่มยื่นออกนอกรูป ~22px ทุกหน้า แก้ใน `CardActions.tsx` (overlay `inset-x-[15px]`, `flush` ใช้ `inset-x-0`, ส่ง `flush` จาก `ProductCard.tsx`) วัดตรง live: หัวใจ x155,y15 ขนาด 45, ปุ่ม x30-200 y141-185
- `/wishlist/`: ใช้กริดเดียวกับ catalogue (`-mx-[7.5px] lg:-mx-[15px]`, md 3 / lg 4 คอลัมน์), เอาปุ่ม "ลบออก" ออก (หัวใจบนการ์ดลบรายการอยู่แล้ว ทดสอบแล้ว) ถ้าเจ้าของอยากเก็บปุ่มนี้ไว้ให้ใส่กลับใน `WishlistView.tsx`
- ก่อนหน้านี้ในวันเดียวกัน: header/announcement bar/toolbar มือถือ/การ์ด/footer/ตะกร้าว่างตาม live (ดูหัวข้อ "UI ตรงต้นแบบ" ด้านบน)
**ค้าง:** letter-spacing -0.024em ของ live (ติด OQ-4 ต้องให้เจ้าของตัดสิน), กล่องคูปองหน้าสินค้ามือถือ (live แคบกว่า), ไอคอนโซเชียล footer, ส่วนสินค้าตามแบรนด์หน้าแรก (dev ไม่มีข้อมูลแบรนด์), drawer ตะกร้าและหน้า login/checkout เทียบ live, ค่าส่ง/Omise/ใบกำกับภาษี/อีเมลยืนยัน, e2e, ขึ้น production (เปิด gateway bacs/cod, webhook ล้าง cache, รีสตาร์ท backend เพื่อรัน migration), ถามเจ้าของว่า UI business hours จริงอยู่ที่ไหน
**วิธีเทียบกับ live:** สคริปต์ Playwright (Chrome channel) อยู่ที่ `~/.jcode/scratch/cmp/` วัด bounding box/สี/ฟอนต์ของ element ที่ 1280 และ 390 px (`card.mjs`, `foot.mjs`, `hv.mjs` สำหรับ hover, `tb.mjs`, `mob.mjs`) ต้องรอ `networkidle` ก่อนจับภาพ ไม่งั้นจะเห็น skeleton
**กติกาเดิม:** DeepSeek (ollama, `~/.jcode/scratch/ds.py`, instruction ยาวเขียนลงไฟล์แล้ว `$(cat ...)`) เขียนโค้ดหลัก ผมตรวจ diff และรันเทสต์ ตอบไทย ไม่ใช้ em dash ไม่รัน e2e จนกว่าเจ้าของสั่ง

## อัปเดต 2026-12-09 (บ่าย): hover/ปุ่ม fav/คูปอง และทบทวนแผน login (หยุดที่แผน ยังไม่แก้โค้ดส่วนทบทวน)
**commit แล้ว:** typecheck, Vitest 250, `go vet` และ `go test ./...` ผ่าน ไม่ได้รัน e2e
- UI: ปุ่ม "หยิบใส่ตะกร้า" บนการ์ด hover แถบน้ำเงินไหลซ้ายไปขวา, ปุ่ม fav (`CardWishlistButton.tsx`) hover/กดแล้วเป็นน้ำเงิน ไม่มี border, tooltip กรอบเลื่อนออกจากปุ่มพร้อมลูกศร ฟอนต์ 11px น้ำหนัก 300, กดแล้วเปลี่ยนเป็น "ดูสินค้าถูกใจ" และเป็นลิงก์ `/wishlist/` (หน้า wishlist เป็นกากบาทนำออก), ตั๋วคูปองหน้าแรก hover ลอยขึ้น 4px เงาลึก ชื่อเป็นสีฟ้า ปุ่ม "เก็บ" มีสีฟ้าอ่อน (เงาอยู่ใน `globals.css` เพราะ style-rules ห้ามมี shadow ใน component)
- เพิ่ม `CLAUDE.md`: Ollama เขียนโค้ดและหาข้อมูล, Claude ตรวจ, ตาราง model (flash ค่าเริ่มต้น, ergo งานโค้ดใหญ่, v4-pro วิเคราะห์) `ds.py` เลือก model ได้ด้วย `DS_MODEL=ergo:cloud`
- login: เจ้าของเลือก (ข) ให้ LINE/Facebook สมัครใหม่ได้ด้วยอีเมลที่ไม่ยืนยัน (`linker.WithUnverifiedSignup`, commit `04423eb`) พร้อมตัวกัน Google ผูกอัตโนมัติกับบัญชีที่มี identity จาก LINE/Facebook (`Identities.HasAnyProvider`) คู่มือตั้งค่า `docs/login-setup.md`, รายงานตรวจ `docs/login-security-review.md` (ไฟล์ใน `docs/` ต้อง `git add -f`)

**ทบทวนแผน login (เจ้าของสั่งว่าห้ามพลาด) ผลที่ได้จากการอ่านโค้ด ยังไม่ได้แก้**
อ่านแล้ว: `rea-auth.php`, `api/auth.go`, `api/auth_password.go`, `session/*`, `linker`, `callback/route.ts`, `auth-session.ts`, migration 0001-0002 ยังไม่ได้อ่านละเอียด: `google.go`, `line.go`, `facebook.go`, `wpauth.go`, `auth-backend.ts`
พบ:
1. **สูง, backdoor ถาวรจาก (ข):** ผู้โจมตีตั้งอีเมลเหยื่อใน LINE/Facebook แล้วสมัครก่อน เหยื่อมาล็อกอินด้วย Google ทีหลัง ตัวกันที่ทำไว้แค่บังคับใส่รหัสผ่าน แต่ identity ของผู้โจมตียังผูกบัญชีอยู่ แม้เหยื่อตั้งรหัสผ่านใหม่แล้วก็ยังเข้าได้
   - แผนแก้: migration 0005 เพิ่มคอลัมน์ `email_proven boolean NOT NULL DEFAULT true` identity ที่สร้างจากการสมัครด้วยอีเมลไม่ยืนยันบันทึกเป็น false (`SaveUnproven`) แล้วลบทิ้ง (`RevokeUnproven(wpUserID)`) เมื่อเจ้าของอีเมลพิสูจน์ตัว คือ Google ยืนยันอีเมลผูกสำเร็จ, `LinkWithPassword` สำเร็จ หรือ `/api/auth/login` ด้วยรหัสผ่านสำเร็จ แล้วเลิกใช้การบังคับใส่รหัสผ่านของ `HasAnyProvider`
2. **ตรวจแล้วว่าความเสี่ยงเรื่องประวัติคำสั่งซื้อของแขก (guest order) ต่ำ:** WooCommerce 11.3.1 ในเครื่องนี้ไม่เชื่อมออเดอร์เก่าตอนสร้างบัญชี จะเชื่อมหลังยืนยันอีเมล (`CustomerEmailVerification`, hook `woocommerce_customer_email_verified`) **ต้องยืนยันก่อนเปิดจริง** ว่า production ใช้ WooCommerce เวอร์ชันนี้และเปิดฟีเจอร์ (ยังไม่ได้เช็กว่าเปิดเป็นค่าเริ่มต้นหรือไม่ และอ่านเฉพาะสำเนาในเครื่อง)
3. **กลาง:** OAuth ที่มี identity เดิม (`Resolve` ข้อ 1) สร้าง session โดยไม่เช็กว่า user กลายเป็น admin/shop manager ไปแล้ว (ปัจจุบัน `/me` กันไว้ให้ได้ 401 แต่ `/api/wishlist*`, `/api/collected-coupons*` ดูแค่ session) แผน: เรียก `WP.User(uid)` ก่อนสร้าง session ใน callback และ link
4. **กลาง (PHP):** `handle_login` ควรเทียบ `user_email` ของผู้ใช้ที่ได้กับอีเมลที่ส่งมา (กัน user_login ที่หน้าตาเป็นอีเมลคนอื่น) แผน: ปฏิเสธถ้าไม่ตรง (ไม่แตะบัญชีใคร แต่ทำให้ linker ที่เชื่อว่า id.Email คืออีเมลของบัญชีถูกต้องเสมอ)
5. **ต่ำ/บันทึกไว้:** LINE/Facebook ที่อีเมลตรงลูกค้าเดิมเปิดเผยว่าอีเมลนั้นมีบัญชี (ผู้โจมตีตั้งอีเมลเองใน LINE ได้) ฟังก์ชัน Facebook ไม่คืนอีเมลถ้าสมัครด้วยเบอร์ จะขึ้น "ต้องการอีเมล" login ไม่ได้ ชน unique `(provider, wp_user_id)` ตอนผูก LINE ตัวที่สองกับ user เดิมจะตอบ 502 แทนข้อความที่เหมาะสม session ไม่ถูกเพิกถอนเมื่อเปลี่ยนรหัสผ่านใน WordPress (หมดอายุ 30 วัน) rate limit อยู่ในหน่วยความจำต่อ instance
6. **PHP/ติดตั้ง:** plugin ปฏิเสธทุก request บน production ถ้า `is_ssl()` เป็นเท็จ หลัง Cloudflare แบบ Flexible จะทำให้ login ล่มทั้งหมด ต้องตั้ง `$_SERVER['HTTPS']='on'` ตาม `X-Forwarded-Proto` ใน `wp-config.php` และเครื่องนี้ไม่มี `php` จึงยัง `php -l` ไม่ได้

**ขั้นถัดไปที่เสนอ (ตามลำดับ):**
1. อ่านที่ยังไม่ได้อ่าน: `google.go`, `line.go`, `facebook.go`, `wpauth.go`, `auth-backend.ts`
2. ให้โมเดลอื่น (`deepseek-v4-pro:0813-cloud`) ตรวจอิสระชุดไฟล์ login ทั้งหมด (ไม่มีความลับ) ตามที่สเปกบังคับ แล้วผมตรวจผลซ้ำ
3. ส่ง `ergo:cloud` แก้ข้อ 1, 3, 4 พร้อมเทสต์ ผมตรวจ diff
4. ทดสอบ `session.PG`, `linker.PG`, `HasAnyProvider`/`RevokeUnproven` กับ Postgres จริงใน docker (`rea-postgres` รันอยู่ที่ 127.0.0.1:5432 ใช้ฐานแยกชั่วคราว ไม่แตะข้อมูลจริง) และต่อสายใน `main.go`
5. ติดตั้ง `php` (หรือใช้ docker `php:cli`) เพื่อ `php -l` และอ่านเอกสารยืนยันข้อ 2 กับ production ก่อนเปิดจริง
6. เจ้าของ: สมัคร app Google/LINE/Facebook ใส่ `.env` ติดตั้ง/อัปเดต plugin และตั้ง secret ให้คนหรือโมเดลอื่นตรวจซ้ำ **ห้ามเปิดจริงก่อนครบข้อ 2-5**

## อัปเดต login (2026-12-09 เย็น): ทบทวนแผนเสร็จและแก้แล้ว (commit `60c2231`)
แก้ข้อ 1, 3, 4 ในหัวข้อทบทวนด้านบนแล้ว (ergo เขียน ผมตรวจ diff): `email_proven` + `ProveOwnership` (ลบ identity ที่ไม่พิสูจน์และ session ก่อน, ล้มแล้วไม่ให้ login), เช็ก `WP.User` ก่อนสร้าง session, PHP เทียบ `user_email`, Facebook ส่ง secret ทาง POST body เพิ่ม migration `0005` (**ต้องรีสตาร์ท backend เพื่อรัน**) เพิ่มเทสต์ Postgres จริง `REA_TEST_DATABASE_URL=postgres://rea:devpassword@127.0.0.1:5432/rea?sslmode=disable go test ./internal/linker ./internal/session` (สร้างฐานชั่วคราวแล้วลบ) `php -l` ผ่าน 7.4/8.3 ผ่าน docker
ตรวจอิสระโดย `deepseek-v4-pro` ได้ 7 ข้อ รับ 4 (ซ้อนกับที่พบเอง) ไม่รับ 2 (API key ครอบอยู่แล้ว, race สร้าง user ซ้ำ) และอีก 1 ข้อเป็นความเสี่ยงที่ยอมรับ รายละเอียดทั้งหมดและรายการความเสี่ยงที่ยังเหลือ 9 ข้ออยู่ใน `docs/login-security-review.md` (หัวข้อ "ทบทวนรอบสอง")
**ยังไม่ทำ/ต้องให้เจ้าของ:** ยืนยันกับ production ว่า WooCommerce เป็นเวอร์ชันที่ไม่เชื่อมออเดอร์แขกก่อนยืนยันอีเมล, ตั้ง `$_SERVER['HTTPS']` ตาม X-Forwarded-Proto ใน `wp-config.php` (ดู README plugin), ให้ firewall รับเฉพาะ Cloudflare, ทดสอบ plugin กับ WordPress จริง (อ่านอย่างเดียวหรือเครื่อง dev ที่เจ้าของอนุญาต), สมัคร app Google/LINE/Facebook (`docs/login-setup.md`), ให้คนตรวจโค้ด login ซ้ำก่อนเปิดจริง และตัดสินใจเรื่องอีเมลยืนยัน (ก) เพื่อปิดความเสี่ยงข้อ 1-3

## ส่งต่อ session ใหม่ (2026-12-09 ช่วงเย็น, login hardening)
**สถานะ:** commit หมดแล้ว (`3b3faa5`) ไม่มีงานค้างในต้นไม้ `go vet`, `go test ./...`, Vitest 250, `tsc` ผ่าน `php -l` ผ่าน 7.4/8.3 เทสต์ Postgres จริงผ่าน ไม่ได้รัน e2e (ตามกติกา)
**เริ่มอ่านที่:** `CLAUDE.md` (กติกา Ollama เขียน Claude ตรวจ, ตาราง model), `docs/login-setup.md` (redirect URI และ `.env` ของ Google/LINE/Facebook), `docs/login-security-review.md` หัวข้อ "ทบทวนรอบสอง" (สิ่งที่แก้ และความเสี่ยงที่เหลือ 9 ข้อ) ไฟล์ใน `docs/` ถูก `.gitignore` ต้อง `git add -f`
**เสร็จในวันนี้:**
- UI: hover ปุ่มหยิบใส่ตะกร้า (แถบน้ำเงินซ้ายไปขวา), ปุ่ม fav (น้ำเงิน, tooltip เลื่อนออก, ไม่มี border, กดแล้วเป็น "ดูสินค้าถูกใจ" ลิงก์ `/wishlist/`, กากบาทในหน้า wishlist), hover ตั๋วคูปอง (ลอย 4px เงาลึก)
- login: เจ้าของเลือก (ข) LINE/Facebook สมัครใหม่ได้ด้วยอีเมลไม่ยืนยัน + ตัวกัน backdoor (`email_proven`, `Linker.ProveOwnership`, `session.DeleteByUser`), เช็ก `WP.User` ก่อนสร้าง session, PHP เทียบ `user_email`, Facebook ส่ง secret ทาง POST, migration `0005` (**รีสตาร์ท backend เพื่อรัน**), ตรวจอิสระด้วย `deepseek-v4-pro`
**ขั้นถัดไป (ลำดับที่แนะนำ):**
1. ถามเจ้าของอีกครั้งเรื่องอีเมลยืนยัน (ก) เพื่อปิดความเสี่ยงของ (ข) ข้อ 1-3 (ส่งลิงก์ยืนยัน, ต้องมีระบบส่งอีเมล) ผมแนะนำ (ก)
2. เจ้าของ: สมัคร app Google ก่อน แล้ว LINE, Facebook ใส่ `.env` เอง (ห้ามส่งค่าลับให้ AI) ติดตั้ง/อัปเดต plugin `rea-auth` และตั้ง `REA_AUTH_SECRET` ตั้ง `$_SERVER['HTTPS']` ตาม X-Forwarded-Proto ใน `wp-config.php` (README plugin) ให้ origin รับทราฟฟิกจาก Cloudflare เท่านั้น
3. ทดสอบ plugin กับ WordPress จริง (เครื่อง dev ของเจ้าของ `../wordpress` ต้องขออนุญาตก่อน) และเรียกผู้ให้บริการจริงทีละราย: login ครั้งแรก, ซ้ำ, ยกเลิก, ไม่ให้อีเมล, อีเมลตรงลูกค้าเดิม, ผูกด้วยรหัสผ่าน
4. ยืนยันกับ production ว่า WooCommerce ไม่เชื่อมออเดอร์แขกก่อนยืนยันอีเมล (ในเครื่อง 11.3.1 เป็นแบบนั้น: `CustomerEmailVerification`)
5. ให้คนหรือโมเดลอื่นตรวจโค้ด login ซ้ำก่อนเปิดจริง (สเปกบังคับ) ชุดไฟล์: `rea-auth.php`, `backend/internal/{api/auth*.go,linker,session,wpauth,authprov}`, `src/app/auth/callback/route.ts`, `src/lib/auth/*`
6. งานค้างอื่น (ไม่เกี่ยวกับ login): ดูหัวข้อ "ค้าง" ด้านบน เช่น ค่าส่ง, Omise, ใบกำกับภาษี, drawer ตะกร้า/หน้า login/checkout เทียบ live, e2e, ขึ้น production
**วิธีทำงาน:** งานโค้ดส่งให้ Ollama ก่อนเสมอ (`DS_MODEL=ergo:cloud python3 ~/.jcode/scratch/ds.py "$(cat $JCODE_SCRATCH_DIR/x.txt)" ไฟล์... @ไฟล์อ่านอย่างเดียว`) แล้วตรวจ diff และรันเทสต์ **รัน test ทั้งชุด (`npx vitest run`, `go test ./...`) ทุกครั้ง** ไม่ใช่แค่โฟลเดอร์ที่แก้ (ครั้งหนึ่ง style-rules ตกเพราะ hex ใน className) ตอบไทย ไม่ใช้ em dash ถ้าเปิด backend/dev ชั่วคราวให้ปิดหลังใช้ ตรวจอิสระด้วย `python3 $JCODE_SCRATCH_DIR/review.py <model> ไฟล์...` (สคริปต์อยู่ใน scratch ของ session นี้ อาจต้องเขียนใหม่)

## ตรวจต่อ (2026-12-11)
- เครื่องมี Node แล้ว (`~/n/bin`, v26.15.0) baseline: `go vet`, `go test ./...`, `tsc`, Vitest 250 ผ่าน ไม่ได้รัน e2e
- breadcrumb `/products` เป็น "สินค้า" อยู่แล้ว (รายการในหัวข้อก่อนหน้าล้าสมัย)
- กล่องคูปองหน้าสินค้ามือถือ 390px: เทียบ live แล้ว กล่องกว้าง 360 เท่ากัน (x15) ต่างเล็กน้อยที่ปุ่ม "เก็บคูปอง" ของเรากว้างกว่า (~83 ต่อ ~71) และ live สูง 79 ไม่ใช่ปัญหาที่ต้องแก้ด่วน
- WordPress dev (docker compose ที่ `../wordpress`) ต้องสั่ง `docker compose up -d` ถ้าพอร์ต 8081 ไม่ตอบ

## Omise ผ่าน Go (2026-12-11, แทนที่แบบใช้ plugin Omise ของ WooCommerce ด้านบน)
เจ้าของสั่งให้ Omise ทำงานผ่าน Go และทำ UI จ่ายเงินเอง ไม่ผ่าน plugin Omise ของ WooCommerce ทดสอบกับ Omise sandbox จริงบน dev แล้ว ไม่ได้รัน e2e
- Go: `backend/internal/omise` (client สร้าง/อ่าน charge ด้วย secret key พร้อม mock), `backend/internal/wporder` (อ่านออเดอร์และรายงานผลชำระไป plugin `rea-auth`), `internal/api/omise.go` และ `checkout.go`: `POST /api/checkout` ส่งต่อ Store API ด้วย gateway `rea_omise` (ออเดอร์ค้าง pending) แล้ว Go สร้าง charge เองด้วยยอดจากออเดอร์ รายงานผลกลับ WooCommerce, `POST /api/omise/confirm` (ใช้ตอนกลับจาก 3DS/แอปธนาคารและ poll QR), `POST /api/omise/webhook` (ไม่ต้องใช้ Bearer key, ไม่เชื่อ payload แต่ดึง charge จาก Omise ซ้ำ ตรวจ order_id, สกุลเงิน, ยอด)
- config: `OMISE_SECRET_KEY` (เฉพาะ backend), `FRONTEND_URL` (ค่าเริ่มต้น `PUBLIC_URL`), `OMISE_API_BASE` (ไม่บังคับ) ถ้าไม่ครบ ช่องทาง Omise ตอบ 503 `payment_unavailable` ส่วน UI จะซ่อนช่องทางเมื่อไม่มี `OMISE_PUBLIC_KEY`
- plugin `rea-auth` 1.3.0: gateway `rea_omise` (มองเห็นเฉพาะ Store API ร้านเดิมไม่เห็น), `GET /orders/{id}?order_key=` และ `POST /orders/{id}/payment` (ใช้ secret ร่วมกับ login) ฟิลเตอร์ return URL ของ 1.2.0 ยังอยู่แต่ไม่จำเป็นกับ flow ใหม่
- Next: `/checkout/return/` (กลับจาก 3DS/ธนาคาร ตรวจผลที่ Go แล้วไปหน้า success หรือกลับ `/checkout/?payment=failed` พร้อมข้อความ), `/checkout/pay/` (QR PromptPay ในหน้าของเรา poll ทุก 4 วินาที), `PaymentStatusPoller`, ตะกร้าไม่ถูกล้างจนกว่าจ่ายสำเร็จ (ล้างที่หน้า success)
- ผลทดสอบบน dev: บัตร 4242... ได้ออเดอร์ `rea_omise` processing (#142), โมบายแบงก์กิ้ง paid -> success, failed -> `/checkout/` พร้อมข้อความและตะกร้ายังอยู่, PromptPay แสดง QR ในหน้าของเราเอง
- สิ่งที่ปรับ dev: เพิ่ม `define('WP_ENVIRONMENT_TYPE','local')` ใน `wp-config.php` (ไม่งั้น plugin ปฏิเสธ endpoint ที่ใช้ secret ทุกตัวเมื่อเป็น http) ใส่ `OMISE_SECRET_KEY` (test) และ `FRONTEND_URL` ใน `.env` ที่ถูก gitignore
- **production ต้องทำ:** ตั้ง `OMISE_SECRET_KEY`/`OMISE_PUBLIC_KEY` (live), `FRONTEND_URL`, ลงทะเบียน webhook ใน Omise Dashboard ชี้ `https://<backend>/api/omise/webhook` (ต้องเปิดพอร์ต backend ให้ Omise เข้าถึงเฉพาะ path นี้), เปิด gateway `rea_omise` ใน WooCommerce, ปิด gateway Omise ของ plugin เดิมถ้าไม่ใช้ร่วม
**ค้าง:** ผ่อนชำระ (`omise_installment`), อีเมลยืนยัน (dev ส่งเมลไม่ได้), ทดสอบ webhook จริง (dev เข้าถึงจาก Omise ไม่ได้ ต้องใช้ tunnel), คืนเงิน/ยกเลิกออเดอร์, ตรวจ QR หมดอายุ (ตอนนี้ poll 5 นาทีแล้วแจ้งให้ติดต่อร้าน)

<!-- ส่วนนี้เป็นแบบเดิม ใช้ plugin Omise ของ WooCommerce ถูกแทนที่แล้ว -->
## (เดิม) Omise ผ่าน plugin WooCommerce
**เสร็จและทดสอบกับ Omise sandbox จริงบน dev** (ไม่ได้รัน e2e, Vitest 268, `go test ./...`, `tsc`, `php -l` 7.4 ผ่าน)
- Go: `POST /api/checkout` รับ `omise`, `omise_promptpay`, `omise_mobilebanking`, `omise_rabbit_linepay` (`omise_token` ต้องขึ้นต้น `tokn_`, `bank` 5 ค่า) backend สร้าง `payment_data` เอง ไม่ส่งต่อ key จาก client, redirect URL ที่ไม่ใช่ https หรือโฮสต์ Woo ถูกตัดทิ้ง (`Server.WithWooBaseURL`), ชำระไม่สำเร็จตอบ 402 `payment_failed`
- Next: `src/lib/omise/omise-client.ts` (Omise.js สร้าง token ในเบราว์เซอร์ เลขบัตรไม่ผ่านเซิร์ฟเวอร์เรา, Luhn/วันหมดอายุ), `OmiseCardFields.tsx`, `CheckoutView` เลือกบัตร/พร้อมเพย์/โมบายแบงก์กิ้ง (เลือกธนาคาร)/LINE Pay, เปิดเมื่อมี `OMISE_PUBLIC_KEY` ใน `.env` (public key เท่านั้น ไม่ใส่ secret)
- redirect payment (3DS, ธนาคาร) ไม่ล้างตะกร้าตอนสั่ง แต่ล้างที่หน้า `/checkout/success/` ผ่าน `ClearCartOnMount` เพื่อให้จ่ายไม่สำเร็จแล้วกลับมาตะกร้ายังอยู่
- plugin `rea-auth` 1.2.0: filter `woocommerce_get_checkout_order_received_url`/`get_return_url` ส่ง Omise ไป `<storefront>/checkout/success/` และ `woocommerce_get_checkout_url` ส่งการชำระที่ไม่สำเร็จไป `<storefront>/checkout/` (ตรวจ endpoint `omise*_callback`) ต้องตั้ง `define('REA_FRONTEND_URL', ...)` ใน `wp-config.php` (README plugin) PromptPay ยังใช้หน้า thank-you ของ WooCommerce เพราะมี QR
- ผลทดสอบบน dev: บัตร 4242... สำเร็จ (ออเดอร์ #120 processing), โมบายแบงก์กิ้ง paid -> หน้า success ของเรา, failed -> กลับ `/checkout/` ตะกร้ายังอยู่, PromptPay -> หน้า WooCommerce แสดง QR
- ที่ทำกับ dev: ติดตั้ง `rea-auth` 1.2.0 จาก repo ทับของเดิม (สำรองที่ `~/.jcode/scratch/backup/rea-auth.dev.bak`, ตัวใหม่มี login hardening ที่ dev ยังไม่มี) และเพิ่ม `REA_FRONTEND_URL` ใน `wp-config.php` (สำรอง `wp-config.php.bak`) ออเดอร์ทดสอบ #120-133 อยู่ใน dev
**ค้าง:** PromptPay QR ในหน้าของเราเอง, ข้อความแจ้งเมื่อจ่ายไม่สำเร็จที่หน้า checkout (ตอนนี้กลับมาเงียบๆ), ผ่อนชำระ (`omise_installment` เปิดอยู่ใน dev แต่ยังไม่ทำ), webhook ยืนยันสถานะสุดท้าย (เปิด dynamic webhook บน production), อีเมลยืนยัน (dev ส่งเมลไม่ได้), key จริงของ production

## หน้า /checkout/ ตรงกับ live (2026-12-11)
เทียบกับหน้าชำระจริงของ live (ล็อกอินด้วยบัญชีเจ้าของใน Chrome profile `~/.jcode/scratch/chrome-live`, ไม่ได้สั่งซื้อ) ที่ 1280 และ 390 px แล้วปรับให้ตรง (ergo เขียน ผมตรวจภาพเทียบ): ไม่มีหัวข้อหน้า, การ์ดฟอร์มซ้ายและการ์ดสรุปคำสั่งซื้อขวา 360 px (sticky), ช่องกรอกแบบ floating label, ข้อมูลติดต่อมีแค่อีเมล เบอร์โทรย้ายไปคู่กับรหัสไปรษณีย์, ตัวเลือกจัดส่งและวิธีชำระเป็นกล่องแถวคั่นเส้น (ฟอร์มบัตร/เลือกธนาคารอยู่ในแถวที่เลือก), เช็กบ็อกซ์ใบกำกับภาษี/ยอมรับข้อกำหนด (บังคับ)/ข่าวสาร, ปุ่ม "ยืนยันสั่งซื้อ" เต็มความกว้างท้ายการ์ด, สรุปคำสั่งซื้อมีตัวเลขจำนวนบนรูป ราคาเดิมขีดฆ่า ป้าย Save และของแถม, มือถือสรุปคำสั่งซื้อพับได้อยู่บนสุด
ไฟล์: `CheckoutView.tsx`, `OmiseCardFields.tsx`, `FloatingField.tsx` ตรวจ: tsc, Vitest 275, ทดสอบจ่ายบัตรผ่าน Go บน UI ใหม่สำเร็จ ยังไม่ได้ทำ: แถบคูปองในการ์ดสรุป (live มี), เช็กบ็อกซ์ "ข่าวสาร" และ "ที่อยู่ใบเสร็จ" เป็นแค่ UI ไม่ส่งไปไหน, ค่าส่งยังเป็น "ฟรี" ตายตัว

## ส่งต่อ session ใหม่ (2026-12-11 บ่าย: Omise ผ่าน Go + หน้า checkout ตรง live)
**สถานะ:** commit หมดแล้ว ไม่มีงานค้างในต้นไม้ `go vet`, `go test ./...`, `tsc`, Vitest 275 ผ่าน `php -l` 7.4 ผ่าน ไม่ได้รัน e2e (ตามกติกา) servers ที่ผมเปิดปิดหมดแล้ว (8080/3000) WordPress dev (docker ที่ `../wordpress`) ยังรันอยู่ ถ้าพอร์ต 8081 ไม่ตอบให้ `docker compose up -d` ที่นั่น Node อยู่ที่ `~/n/bin` (ต้องใส่ใน PATH)
**เริ่มอ่านที่:** หัวข้อ "Omise ผ่าน Go" และ "หน้า /checkout/ ตรงกับ live" ด้านบน, `CLAUDE.md` (Ollama เขียนโค้ด Claude ตรวจ)
**ค่าที่ต้องมีใน `.env` (gitignored):** `OMISE_PUBLIC_KEY` (Next), `OMISE_SECRET_KEY`, `FRONTEND_URL`, `REA_AUTH_SECRET` (ต้องตรงกับ `wp-config.php`), `BACKEND_API_KEY`, `WOOCOMMERCE_BASE_URL=http://localhost:8081` ตอนนี้ค่าเหล่านี้ใส่ไว้แล้วบนเครื่องนี้ (key เป็น test)
**ที่ปรับใน WordPress dev:** plugin `rea-auth` 1.3.0 จาก repo (สำรองของเดิมที่ `~/.jcode/scratch/backup/`), `wp-config.php` เพิ่ม `REA_FRONTEND_URL` และ `WP_ENVIRONMENT_TYPE=local` (สำรอง `wp-config.php.bak`) ออเดอร์ทดสอบ #120-150 อยู่ใน dev
**วิธีทดสอบจ่ายเงินบน dev:** รัน `npm run backend` และ `npm run dev` แล้วใช้สคริปต์ `~/.jcode/scratch/cmp/pay-flow.mjs <card|promptpay|mobileBanking|linePay> [paid|failed]` (ใช้ Chrome ผ่าน Playwright, บัตรทดสอบ 4242 4242 4242 4242) ระวัง backend ตัวเก่าค้างพอร์ต 8080 (`lsof -ti :8080 | xargs kill`) และ `next dev` อาจช้าหลังแก้ไฟล์ทำให้สคริปต์ timeout ให้รันซ้ำ
**ค้างตามลำดับที่แนะนำ:**
1. production: key จริง, ลงทะเบียน webhook ใน Omise Dashboard ชี้ `/api/omise/webhook` (เปิดให้ Omise เข้าถึงเฉพาะ path นี้), เปิด gateway `rea_omise`, ตั้ง `REA_FRONTEND_URL` ถ้ายังใช้ filter เดิม, ตั้ง `$_SERVER['HTTPS']` หลัง Cloudflare, ทดสอบ webhook จริงด้วย tunnel
2. ผ่อนชำระ (`omise_installment`), คืนเงิน, อีเมลยืนยันคำสั่งซื้อ (dev ส่งเมลไม่ได้), ใบกำกับภาษี
3. checkout: แถบคูปองในการ์ดสรุป, ค่าส่งจริงจาก shipping zone, ช่อง "รับข่าวสาร" ยังเป็น UI ล้วน
4. งานเดิม: เทียบ drawer ตะกร้ากับ login บนมือถือ, e2e ที่ต้องเขียนใหม่ (รันเมื่อเจ้าของสั่ง), ตรวจโค้ด login ซ้ำก่อนเปิดจริง (ดู `docs/login-security-review.md`)
**ความเป็นส่วนตัว:** `~/.jcode/scratch/chrome-live` เก็บ session ล็อกอินร้านจริงของเจ้าของ ลบได้เมื่อไม่ใช้ ห้ามส่งค่า key/secret ให้ Ollama

## แถบคูปองในหน้า checkout (2026-12-11 บ่าย)
เพิ่ม `CheckoutCouponBar.tsx` ในการ์ดสรุปคำสั่งซื้อ (มือถือและเดสก์ท็อป) ใช้ `replaceCoupon`/`removeCoupon` เดิมของตะกร้า (หนึ่งคูปองต่อตะกร้า) ยอดรวมอัปเดตทันทีจาก cart ที่ได้กลับ (`currentCart` ใน `CheckoutView`) ergo เขียน ผมตรวจ diff แก้ข้อความ `paymentConnectionError` ที่พิมพ์ผิดเอง tsc, Vitest 275 ผ่าน ยังไม่ได้ตรวจภาพเทียบ live และยังไม่ได้ลองกับคูปองจริงบน dev

## ค่าจัดส่งจาก shipping zone จริง (2026-12-11 บ่าย)
- Go: `POST /api/cart/update-customer` (รับแค่ country/state/postcode/city ตรวจรูปแบบ ส่งเป็นทั้ง shipping และ billing ไป Store API) และ `POST /api/cart/select-shipping-rate` (package_id 0..100, rate_id `[A-Za-z0-9_:.-]{1,128}`) พร้อม mock และเทสต์
- Next: `Cart` มี `needsShipping`, `shippingPackages`, `totals.shipping` (mapper ยอมให้ไม่มีฟิลด์), server actions `updateShippingAddress`/`selectShippingRate` ใน `src/app/checkout/actions.ts`, หน้า checkout ส่งที่อยู่เมื่อเลือกจังหวัดหรือออกจากช่องรหัสไปรษณีย์ แล้วแสดงตัวเลือกจัดส่งจริงพร้อมราคา, สรุปคำสั่งซื้อแสดง "ค่าจัดส่ง" ตามจริง, ไม่มีตัวเลือกสำหรับที่อยู่จะแจ้งเตือนและกันกดสั่งซื้อ
- ergo เขียน (flash เขียนเทสต์ mapper) ผมแก้เองเล็กน้อย: อาร์กิวเมนต์ `requireFields` ที่ ergo ทำพัง, try/catch ใน action ฝั่ง client, decode ชื่อ rate ตรวจ: go vet, go test, tsc, Vitest 278 ผ่าน เรียก endpoint ใหม่ผ่าน Go ไป WooCommerce dev จริงได้ 200
- **ข้อจำกัด:** dev ไม่มี shipping zone เลย (rates ว่าง จึงแสดง "จัดส่งฟรี" แบบเดิม) ยังไม่ได้เห็น rate จริงบน UI ถ้าจะทดสอบต้องสร้าง zone ทดสอบใน dev (ต้องขออนุญาตเจ้าของ) และต้องตั้ง zone ของ production ให้ตรงร้านจริง

## หน้า PromptPay ตามต้นแบบ (2026-12-11)
ต้นแบบ: `docs/features/promptpay-page/` (หน้า thank-you ของ live) หน้า `/checkout/pay/` ทำใหม่: การ์ดหัวข้อขอบคุณ, การ์ดสรุป (เลขคำสั่งซื้อ, รวมทั้งหมด, วิธีชำระ), การ์ด QR พร้อมปุ่มดาวน์โหลด, นับถอยหลังหมดอายุ (`QrCountdown`), ขั้นตอนการชำระเงิน, ปุ่มกลับหน้าหลัก Go `/api/omise/confirm` ส่ง `total_minor` และ `expires_at` เพิ่มตอน pending ergo เขียน ผมตรวจ go vet, go test, tsc, Vitest 280 ผ่าน
**ยังไม่ทำ:** การ์ดวันที่, ตารางรายการสินค้า/ที่อยู่ (confirm ไม่มีข้อมูลนี้ ต้องขยาย wporder), ยังไม่ได้ดูหน้าจริงในเบราว์เซอร์เทียบต้นแบบ

## หน้า PromptPay ตรง live (2026-12-11, แก้รอบสอง)
รอบแรกเดาจากข้อความ เจ้าของบอกว่าไม่เหมือน รอบนี้เปิดหน้า live จริง (order-received ของออเดอร์ในต้นแบบ ผ่าน profile `chrome-live`) วัดขนาด/สีแล้วทำตาม: หัวข้อหน้า, การ์ดขอบคุณไอคอนเขียว, 4 การ์ด (เลขที่, วันที่, รวมทั้งหมด, วิธีชำระ), QR + ปุ่มน้ำเงิน + นับถอยหลัง, กล่องวิธีชำระเงิน, ตารางรายละเอียดคำสั่งซื้อ, ที่อยู่ในใบเสร็จ/จัดส่ง, ปุ่มกลับหน้าหลัก/ดูคำสั่งซื้อของฉัน
- plugin `rea-auth` 1.4.0: `GET /orders/{id}` ส่ง `detail` (วันที่, รายการสินค้า+รูป, ยอดย่อย/ส่วนลด/ค่าส่ง, ที่อยู่) Go `wporder.OrderDetail`, `/api/omise/confirm` ส่ง `order` ตอน pending ต้องอัปเดต plugin บน production (dev ติดตั้งแล้ว สำรองของเดิมที่ `~/.jcode/scratch/backup/rea-auth.dev.1.3.0.bak`)
- ทดสอบกับออเดอร์ PromptPay จริงบน dev แล้วดูภาพเทียบ live: ใกล้เคียง ต่างที่ชื่อจังหวัดบน dev เป็นอังกฤษ ("Bangkok") ตามข้อมูล WooCommerce dev, ไม่มีลิงก์ `/account/` จริงให้ปุ่มดูคำสั่งซื้อ (ตรวจว่ามีหน้านี้หรือไม่), ไม่มีหมายเหตุ "ข้อมูลเพิ่มเติม" ท้ายหน้า

## PromptPay: layout เท่า live + navbar เปล่า (2026-12-11)
- หน้า `/checkout/*` ใช้ header เปล่า (ปุ่มย้อนกลับอย่างเดียว ไม่มีเมนู/ค้นหา/ตะกร้า) ตาม live: `HeaderSwitch.tsx` (client, ดู pathname) ครอบ `Header` เดิม แถบประกาศด้านบนยังอยู่
- วัดตำแหน่งจริงของ live เทียบ: หัวข้อ y200, hero y300 สูง 227, การ์ดสรุป y551 สูง 77, QR y694 กว้าง 306, ปุ่มดาวน์โหลด y1128, การ์ดรายละเอียด y1491 และคอลัมน์กว้าง 960 ตรงกันหมดบน dev (ความสูงส่วนรายการสินค้าขึ้นกับจำนวนสินค้า) ergo ปรับ ผมแก้ line-height ชื่อหัวข้อเอง และเขียน `HeaderSwitch` เอง (ชิ้นเล็ก)
- ไม่มีส่วน "ข้อมูลเพิ่มเติม" ท้ายหน้า, ชื่อจังหวัดบน dev เป็นอังกฤษ

## OAuth: รันทั้งสายจริงครั้งแรก (2026-12-11 บ่าย)
ก่อนหน้านี้ทดสอบกับ server จำลองเท่านั้น รอบนี้รันสายจริงทั้งเส้น: Next + Go + Postgres (ฐานชั่วคราว ลบแล้ว) + WordPress dev จริงกับ plugin `rea-auth` + Google จำลอง (`~/.jcode/scratch/fakeidp`, ลงนาม id_token RS256 จริง ตรวจ PKCE) ผ่าน Chrome (สคริปต์ `~/.jcode/scratch/cmp/oauth-e2e*.mjs`) แพตช์ชั่วคราวใน `main.go` สำหรับชี้ endpoint ไป IdP จำลอง **ถอนออกแล้ว ไม่ได้ commit**
**ผ่าน:** สมัครใหม่ด้วย Google, login ซ้ำ, ยกเลิกที่ผู้ให้บริการ, ลูกค้าเดิมอีเมลยืนยัน (ผูกอัตโนมัติ), อีเมลไม่ยืนยันของลูกค้าเดิม (ถามรหัสผ่าน), ผูกด้วยรหัสผ่านแล้ว login ซ้ำไม่ถามอีก, รหัสผ่านผิด, เล่น callback ซ้ำ (invalid_state), ไม่มีอีเมล
**บั๊กที่เจอและแก้ (ergo เขียน ผมตรวจ):**
1. **ธีมลูก `1577shop` ของร้าน** hook `user_register` (`wc_register_email_verification`) แล้ว `wp_redirect` + `exit` ทำให้ endpoint `/rea/v1/register` ตอบ 302 ไม่มี JSON (user ถูกสร้างแต่ Go เห็นว่า unavailable) แก้ใน plugin 1.4.1: ปิด hook นี้ชั่วคราวตอนสร้าง และรับ `email_verified` เพื่อตั้ง `wc_email_verified=1` สำหรับ Google ที่ยืนยันอีเมล (Go: `wpauth.RegisterOAuth`)
2. ผูก LINE/Facebook ตัวที่สองเข้า user เดิมชน unique `(provider, wp_user_id)` แล้ว 502 แก้: `ErrIdentityConflict` กรณีผูกอัตโนมัติให้ถามรหัสผ่านแทน, หลังพิสูจน์รหัสผ่านใช้ `ReplaceForUser` สลับ identity ของ provider นั้น
3. handler auth กลืน error ทำให้ 502 ไล่สาเหตุไม่ได้ เพิ่ม log `auth upstream failure` (route, step, err ไม่มีข้อมูลลับ)
**ข้อค้นพบสำคัญสำหรับเจ้าของ:**
- ธีมของร้านมีระบบยืนยันอีเมลของตัวเองอยู่แล้ว: บัญชีที่สมัครรหัสผ่านจะ `wc_email_verified=0` และ filter `authenticate` ไม่ให้ login จนกดลิงก์ในอีเมล (Nextend Social Login ของเดิมข้ามขั้นนี้) **การสมัครด้วยรหัสผ่านผ่าน headless ตอนนี้ข้ามการยืนยันนี้ (ไม่ส่งอีเมล ไม่ตั้ง 0)** ต่างจากหน้าเว็บเดิม ต้องตัดสินใจ: ให้ headless ทำตามธีม (ส่งอีเมลยืนยัน แล้วแจ้งผู้ใช้ให้ไปกดลิงก์) หรือยอมรับ ซึ่งสัมพันธ์กับเรื่องอีเมลยืนยัน (ก) ที่ค้างอยู่ (ธีมมีกลไกให้ใช้ซ้ำได้ ดู `themes/1577shop/inc/customizer/class-main.php`)
- แถบ dev: ลูกค้าที่สร้างด้วย `wp user create` จะติด `wc_email_verified=0` login ด้วยรหัสผ่านไม่ได้
**ที่เหลือก่อนเปิดจริง:** สมัคร app Google (แล้ว LINE, Facebook) ใส่ `.env` เอง ทดสอบกับของจริงทีละราย ตัดสินใจเรื่องอีเมลยืนยันด้านบน อัปเดต plugin 1.4.1 บน production ตั้ง `$_SERVER['HTTPS']` หลัง Cloudflare ให้คนอื่นตรวจโค้ด login ซ้ำ

## สมัครสมาชิกแบบกรอกอีเมลก่อน (2026-12-11, เจ้าของสั่ง)
กรอกอีเมลอย่างเดียว แล้วรับลิงก์ทางอีเมลเพื่อยืนยันและตั้งรหัสผ่าน แทนการสมัครด้วยอีเมล+รหัสผ่านเดิม (ซึ่งข้ามการยืนยันที่ธีมร้านบังคับ)
- plugin `rea-auth` 1.5.0: `POST /signup {email}` (ตอบ 200 เสมอ ไม่เปิดเผยว่ามีบัญชีหรือไม่, cooldown 60 วินาทีต่ออีเมล, สร้างลูกค้า `wc_email_verified=0` โดยปิด hook ของธีมและอีเมล new account ของ WooCommerce, ส่งเมลลิงก์ด้วย `wp_mail` ลิงก์ `REA_FRONTEND_URL/register/verify/?id=..&token=..` ใช้ได้ 24 ชม. เก็บ hash sha256) และ `POST /signup/complete {id, token, password}` (ใช้ครั้งเดียว, ล็อกหลังพลาด 10 ครั้ง, ตั้งรหัสผ่านและ `wc_email_verified=1`) ต้องตั้ง `REA_FRONTEND_URL` ใน `wp-config.php` ไม่งั้นไม่ส่งเมล
- Go: `/api/auth/register {email}` (limit IP 5/ชม., ต่ออีเมล 3/ชม. ตอบ sent เหมือนเดิม) และ `/api/auth/register/complete` (สร้าง session)
- Next: `/register/` กรอกอีเมลอย่างเดียวแล้วขึ้น "ตรวจสอบอีเมลของคุณ", `/register/verify/` ตั้งรหัสผ่านสองช่อง แล้วเข้าสู่ระบบอัตโนมัติ
- ทดสอบกับ WordPress dev จริง (จับลิงก์ด้วย mu-plugin ชั่วคราวที่ลบแล้ว เพราะ dev ส่งเมลไม่ได้): โทเคนผิด 400, ใช้ถูก 200, ใช้ซ้ำ 400, login ด้วยรหัสผ่านหลังตั้งสำเร็จ, หน้าตั้งรหัสผ่านแจ้งเมื่อรหัสผ่านไม่ตรง ตรวจ: go vet, go test, tsc, Vitest 289
- **ยังไม่ได้ทดสอบ:** การส่งเมลจริง (`wp_mail` บน production ต้องตั้ง SMTP/ผู้ให้บริการอีเมลให้ใช้งานได้, ตรวจ junk), หน้าตาอีเมล (ตอนนี้เป็นข้อความล้วน), สคริปต์ `signup-e2e.mjs` ของ ergo ยังไม่เสถียร (ใช้ตรวจมือแทน)
- ข้อสังเกต: บัญชี pending (ยังไม่กดลิงก์) ไม่ถูกผูกกับ Google/LINE/Facebook อัตโนมัติจนกว่าจะผ่านการตรวจของ `Lookup` (ยังไม่ได้ตรวจกรณีนี้โดยตรง ควรเพิ่มเทสต์)

## 2026-12-14 OAuth จริง + UI login
- ตั้งค่า `.env` (BACKEND_API_KEY สุ่มใหม่, PUBLIC_URL, DATABASE_URL dev), ผ่าน ngrok, เพิ่ม `allowedDevOrigins`
- ผลรีวิว provider โดย DeepSeek: Graph API v26.0 ถูกต้อง (ล่าสุด 29 ก.ค. 2026), Google รับ issuer ทั้งสองรูปแบบถูกต้อง, ไม่ต้องแก้โค้ด provider
- Google consent screen ต้องเป็น External (Internal ล็อกอินได้เฉพาะบัญชีองค์กร), redirect URI ต้องตรงรวม `/` ท้าย
- ลบบัญชีทดสอบที่ Google สร้าง (WP ID 15) และแถว `rea_identities`/`rea_sessions`; อีเมล admin dev เปลี่ยนเป็น `ariyavasp@mindedge.co.th`
- UI: floating label, ปุ่ม provider, hover/press animation, ปุ่มสร้างบัญชีไล่สีซ้ายไปขวา, modal login, gate ชำระเงินและเก็บคูปอง (`isCouponsAccountLinked()` ใช้แยกผู้ใช้ที่ login), หน้า `/login/` ที่ login แล้วและมี `?redirect=` จะส่งกลับไปที่นั่น

## 2026-12-16 คำอธิบายสินค้าจาก landing ของแบรนด์ (rea-auth 1.6.0)
- live เอาคำอธิบายจาก ACF `product_single_landing` บน term `product_brand` ผ่าน `the_content` ของธีม ซึ่ง Store API ไม่เรียก
- เลือกเติมใน `description` ของ Store API เฉพาะ request สินค้าตัวเดียว (Go และ Next ไม่ต้องแก้) เขียนโดย deepseek-v4.1-flash:cloud
- ทดสอบกับ WordPress dev (ไม่มี ACF จึง fallback `get_term_meta`) ด้วย Elementor template ชั่วคราว: slug, id, listing, include, แบรนด์อื่น, template หาย, shortcode ไม่รู้จัก, ไม่มี landing และเห็นบนหน้า REA ผ่าน Go

## 2026-12-16 หน้าสินค้า slug ภาษาไทยขึ้น 404
- สาเหตุ: WooCommerce sanitize param `?slug=` ของ Store API ด้วย `sanitize_text_field` ซึ่งลบ `%e0%b8...` ทิ้ง
- แก้: slug ที่มี `%` หรือ non-ASCII ให้ Go เรียก `/products/{slug}` (`backend/internal/api/product_slug.go` + เทสต์) slug ASCII ใช้ทางเดิม
- ตรวจบน dev ผ่าน Next: ไทย 17/17, ASCII 90/90 เขียนโดย deepseek-v4.1-flash:cloud

## 2026-12-16 สินค้าที่ดูล่าสุด
- live ใช้ของ theme glozin (cookie 15 รายการ) REA เก็บ id ใน localStorage `rea:recently-viewed` แสดงด้วย `ProductCarousel` ใต้คำอธิบาย ดึงข้อมูลด้วย `getWishlistProducts(ids)` ไม่แสดงตัวที่กำลังดู
- ตรวจ: tsc, Vitest 325 (โปรเจกต์ไม่มี script lint), ลองใน Chrome desktop + มือถือ (รวมสินค้า slug ไทย) เขียนโดย deepseek-v4.1-flash:cloud

## 2026-12-16 สินค้าที่ดูล่าสุด: skeleton + ไม่ต่อคิว
- ช้าเพราะดึงด้วย server action ซึ่ง Next ส่งทีละตัว ย้ายไป GET `/api/recently-viewed/?ids=` และเพิ่ม skeleton ระหว่างรอ
- ตรวจ: tsc, Vitest 327, ดู skeleton ใน Chrome desktop + มือถือ (หน่วง API 4 วิ) เขียนโดย deepseek-v4.1-flash:cloud
