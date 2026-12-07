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

## กติกาการทดสอบ (เจ้าของสั่ง)
- **ไม่รัน e2e เองระหว่างพัฒนา** รันเฉพาะ typecheck, Vitest และ `go test` ส่วน e2e รันเมื่อเจ้าของสั่งเท่านั้น (ตอนสั่งให้รันทั้งชุด)

## ถัดไป
1. เจ้าของทดสอบตะกร้า
2. Login: L2 (UI) -> L3 -> L4 -> L5 ใน `TASKS-cart-login.md` (L0 = plugin WordPress `rea-auth`)

## วิธีทำงานรอบนี้
- Claude สั่ง DeepSeek ผ่าน Ollama API (`localhost:11434`, `deepseek-v4.1-flash:cloud`) ส่งเฉพาะไฟล์ที่เกี่ยว แล้ว Claude ตรวจ แก้ และรันเทสต์ (เจ้าของอนุญาตให้ส่งโค้ดไป ollama.com สำหรับงานนี้ ไม่ส่ง `.env`)
- e2e บนเครื่องนี้: Playwright ติดตั้ง Chromium บน macOS 13 ไม่ได้ ให้ใช้ `channel: "chrome"` ใน config ชั่วคราว และใช้พอร์ตอื่นถ้าเจ้าของเปิด dev server อยู่
