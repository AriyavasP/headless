# Progress

อัปเดต 2026-12-15 | ประวัติเต็ม (งานที่เสร็จแล้ว รายละเอียดทุกรอบ) อยู่ที่ `docs/progress-archive.md` **ไม่ต้องอ่านเว้นแต่ต้องย้อนดูเหตุผลเก่า** (ค้นด้วย grep หัวข้อ)

## กติกา (เจ้าของสั่ง)
- Ollama (DeepSeek) เขียนโค้ดหลัก (`DS_MODEL=deepseek-v4.1-flash:1214-cloud python3 scripts/ollama-edit.py "instruction" ไฟล์... @อ่านอย่างเดียว`, งานใหญ่ใช้ `deepseek-v4-pro:0813-cloud`) Claude ตรวจ แก้ รันเทสต์ ห้ามส่ง `.env`/key/secret ให้ Ollama รายละเอียดใน `CLAUDE.md`
- **ไม่รัน e2e เอง** รัน `go vet`, `go test ./...`, `tsc`, `npx vitest run` (ทั้งชุดทุกครั้ง) e2e รันเมื่อเจ้าของสั่ง (ตั้ง `WOOCOMMERCE_BASE_URL=` ว่างให้ backend เป็น mock)
- ตอบไทย ไม่ใช้ em dash ไฟล์ใน `docs/` ถูก gitignore ใช้ `git add -f`
- แก้ Go ต้องรีสตาร์ท backend (`npm run backend`) ระวัง `pkill` กว้างเกิน (`lsof -ti :8080 | xargs kill`) เปิดชั่วคราวแล้วปิดหลังใช้

## สถานะปัจจุบัน (commit หมด ไม่มีงานค้างในต้นไม้)
ผ่าน: `go vet`, `go test ./...`, `tsc`, Vitest 366, `php -l` 7.4 | ไม่ได้รัน e2e
เสร็จแล้ว (รายละเอียดใน archive):
- `/checkout/pay/` จ่ายเสร็จอยู่หน้าเดิม เปลี่ยน box เป็น "ชำระเงินเรียบร้อยแล้ว" ซ่อน QR (confirm ส่ง `order` ตอน paid ด้วย)
- `/checkout/pay/` เพิ่ม: poller เช็กจน QR หมดอายุ (หลัง 5 นาทีทุก 30 วิ), overlay ขาวทับ QR + box เตือนเมื่อหมดอายุ, ล้างตะกร้าครั้งเดียวต่อออเดอร์ (localStorage), ที่อยู่แยกช่อง (`fields` จาก plugin/Go)
- บัญชี: ปุ่ม "ชำระเงินต่อ" ในหน้าออเดอร์ (`pay_key` จาก plugin), card ที่อยู่มีหัวข้อ, sidebar active ในหน้าย่อย
- บัตรและเก็บเงินปลายทางใช้หน้า `/checkout/pay/` เดียวกับ PromptPay (confirm ส่ง `payment_method`, return URL มี `pm`); box ก่อนจ่ายคงติ๊กเขียวเดิม (ตัดสินแล้ว)
- Checkout: เลือกที่อยู่ที่บันทึกไว้เป็น box + แก้ไข (ไม่บันทึกที่อยู่ใหม่), ติ๊กที่อยู่ใบเสร็จออกแล้วกรอกแยกได้ (Go รับ `billing`)
- ตะกร้า drawer + `/cart/` แบบ optimistic, คูปองจาก WooCommerce, สินค้าแลกซื้อ + เกณฑ์ตั้งจาก WooCommerce
- UI ตรง live: header, หมวด/สินค้า, wishlist, ค้นหา, บทความ, หน้าเนื้อหา footer, cart, checkout, PromptPay
- Login: Google/LINE/Facebook (ทดสอบสายจริงกับ IdP จำลอง), อีเมล+รหัสผ่าน, สมัครแบบกรอกอีเมลก่อน + ลิงก์ยืนยัน, rate limit, ทบทวนความปลอดภัย 2 รอบ
- Checkout: bacs/cod, Omise ผ่าน Go (บัตร, PromptPay, mobile banking, LINE Pay) ทดสอบ sandbox จริง, คูปองในหน้า checkout, ค่าส่งจาก shipping zone (dev ไม่มี zone)
- OAuth ทดสอบกับของจริงผ่าน ngrok (2026-12-14): Google และ Facebook ล็อกอินได้ (บัญชีใหม่ role `customer`, Facebook เก็บ `email_proven=false`), LINE ล็อกอินผ่านแต่ LINE ยังไม่ส่งอีเมล (รออนุมัติสิทธิ์ Email address) จึงขึ้น `email_required`
- UI login ใหม่: floating label, ปุ่ม provider (ลำดับ Facebook, Google, LINE, สี `#1776f1` `#03c754` `#fffefe`), hover animation, modal จากไอคอนคนในหัวเว็บ (ตามภาพต้นแบบ), ชำระเงิน/เก็บคูปองตอนยังไม่ login พาไป `/login/?redirect=` แล้วกลับ โค้ดฟอร์มอยู่ใน `src/app/login/` (`LoginForm`, `LoginModal`) ไม่ใช่ `src/components` เพราะกฎ style (`style-rules.test.ts`) ห้ามเงา/outline-none/สี hex ใน components
- พื้นที่บัญชี `/account/*` (2026-12-14): drawer ขวาจากไอคอนคน (`components/shell/AccountDrawer.tsx`), layout + แท็บ + เมนูซ้าย (`src/app/account/layout.tsx`, `AccountNav.tsx`, `nav.ts`), หน้า orders (+ `[id]`), wishlist, coupons (การ์ดตั๋ว ใช้ token `ticket-red` #fe3b40), addresses (+ `[kind]` ฟอร์มแก้ไข), details (โปรไฟล์ + เปลี่ยนรหัสผ่าน) ข้อมูลจริงผ่าน Go `/api/account/*` (`backend/internal/account` + `api/account.go`) -> plugin route `rea/v1/customers/{id}/...` ฝั่ง Next อยู่ที่ `src/lib/auth/account-backend.ts`, `src/lib/account/data.ts`, `src/app/account/actions.ts` คูปองของฉัน = คูปองที่เก็บ (`/api/collected-coupons`) ตัดกับคูปองร้านที่ยังไม่หมดอายุ
- หน้า `/coupons/` (landing เก็บคูปอง) + ปุ่ม `CollectButton` (loading แล้วเปลี่ยน "เก็บ" เป็น "ใช้" กดแล้วใส่ตะกร้า) ใช้ร่วมกับหน้าแรกผ่าน `CouponTicket`
- ปรับ UI (2026-12-15, DeepSeek เขียน Claude ตรวจ): ปุ่ม scroll up เติมน้ำตามสัดส่วน scroll (ซ่อนบนหน้าสินค้า, โผล่ที่ 5%), ลูกศร carousel ซ่อนบนจอสัมผัส, หน้าสินค้าใช้ `CardWishlistButton` ตัวเดียวกับ landing (ซ่อนปุ่มข้างตะกร้าบน mobile), แถบล่างหน้าสินค้า mobile = แชท LINE + ตะกร้า + ซื้อเลย เลื่อนขึ้นด้วย `translate` (ตรรกะซื้ออยู่ `useProductPurchase.ts`), ปุ่มหัวใจแสดง dot spinner (`toggleWishlistConfirmed` รอซิงก์บัญชี), wishlist เว้น 90px ก่อน footer ยังไม่ได้ดูในเบราว์เซอร์จริง e2e `product-actions.spec.ts` อาจล้าสมัย
- UX loading/การเปลี่ยนหน้า (2026-12-15): drawer ตะกร้าลบสินค้ารอ WooCommerce ตอบก่อน (แถวจาง + spinner), เพิ่มสินค้าไม่แทนรายการด้วย skeleton, ยอดรวมเป็น spinner ระหว่างรอ, ผลโหลดเงียบไม่เขียนทับการแก้ที่ค้าง; แถบความคืบหน้าบนสุด + overlay รถเข็น (`public/brand/page-loader.svg`, หน่วง 350ms, ไม่ขึ้นถ้ามี skeleton `data-nav-skeleton` หรือลิงก์มี `data-no-progress`) ใน `components/shell/NavigationProgress.tsx`; หน้า account: skeleton วางแบบ absolute ไม่ดันความสูง layout, แท็บ/เมนูข้างไฮไลต์ทันทีที่กด (`AccountNav.tsx`); wishlist มี skeleton; carousel hero โหลดรูปทุก slide แบบ eager; log เวลา `[rea-timing]` (เฉพาะ non-production) ใน `account-backend.ts`/`auth-backend.ts`
- ตะกร้า (2026-12-16): ลดจำนวน/ลบสินค้าจนยอดไม่ถึงเกณฑ์แลกซื้อ ถามยืนยันก่อน (`RedeemLossDialog` + `useCartEditor`) ยังไม่ได้ดูในเบราว์เซอร์จริง, ทางคูปองยังไม่ถาม
- font (2026-12-16, เจ้าของเลือก): Noto Sans Thai ตัวเดียวทั้งเว็บ (ตั้งใจให้ต่างจาก live), น้ำหนัก 400/500/600 (`font-bold` = 600, `font-light` = 400 ใน `@theme`)
- ค้นหาแบบ Spotlight (2026-12-16): `⌘K`/ไอคอนแว่นขยาย, `SpotlightSearch.tsx` + Next route `/api/search/` (debounce 600ms, 6 รายการ) ปุ่มยังแสดงเฉพาะ desktop
- หน้าสินค้า slug ภาษาไทยเปิดได้ (Go เรียก Store API `/products/{slug}` เพราะ `?slug=` ตัด `%xx` ทิ้ง, `product_slug.go`)
- หน้าสินค้ามี section "สินค้าที่ดูล่าสุด" (localStorage 15 รายการ, `components/product/RecentlyViewed.tsx`)
- plugin WordPress `rea-auth` v1.6.0 (คำอธิบายสินค้าใช้ landing ของแบรนด์ผ่าน Store API) ("API Gateway (GO)", route `/wp-json/rea/v1/...` ห้ามเปลี่ยนชื่อโฟลเดอร์/route)
- กัน order ซ้ำ (2026-12-16): `POST /api/checkout` ครอบด้วย `api/checkout_guard.go` + `internal/checkoutguard` (lock ต่อ cart session ใน Postgres, migration 0006) กดซ้ำได้ order เดิม, บัตรที่ค้าง pending แล้วกลับมาลองใหม่ทีหลังยังตัดใหม่ได้ ทดสอบกับ Woo จริง bacs แล้ว (ก่อนแก้ซ้ำ 5/5 หลังแก้ 0/10) Omise ทดสอบด้วย mock เท่านั้น ไม่มี `DATABASE_URL` จะ lock ต่อ process
- WebSocket หน้ารอจ่ายเงิน (2026-12-16): Go `api/payment_ws.go` (`/ws/payment` + ticket จาก `/api/omise/ws-ticket`), Next `lib/checkout/payment-socket.ts` ต่อไม่ติดกลับไป poll 4 วิ (ต่อติด poll 6 วิ) hub อยู่ใน memory รองรับ 1 instance production ต้อง proxy `/ws/payment` ไป Go พร้อม Upgrade header (หรือตั้ง `WS_PUBLIC_URL`) ทดสอบ Chrome จริง + Woo จริง + Omise ปลอมแล้ว ยังไม่ได้ลอง sandbox
- แจ้งเตือนสถานะ order (2026-12-16): order ของสมาชิกที่ login ผูก `customer_id` ตอน `POST /checkout`, plugin `rea-auth` 1.7.0 (`includes/notifications.php`) ยิง `/api/notifications/webhook`, Go `internal/notification` + `api/notifications.go` (migration 0007, `/ws/notifications`), กระดิ่ง `components/notifications/`. dev มี `REA_BACKEND_URL` ใน wp-config (สำรอง `../wp-config.php.bak-before-notifications`) ทดสอบ Chrome จริงครบ 5 ประเภท + COD + guest + มือถือ. ก่อน production: อัปเดต plugin 1.7.0, ตั้ง `REA_BACKEND_URL`, proxy `/ws/notifications`
- bacs/cod (2026-12-16): แก้ลูกค้าถูกพาไปหน้า `order-received` ของ WordPress หลังสั่ง (`api/checkout_redirect.go`) ทดสอบ Chrome จริง login > สั่ง > หน้าสำเร็จ > คำสั่งซื้อของฉัน > toast, สินค้าแลกซื้อกับ mu-plugin lean ผ่าน, header 1024-1440 ไม่ทับ (ช่วง 1024-1280 ชิดกันไม่มีช่องว่าง)
- หน้าสำเร็จ bacs แสดงเลขบัญชีจาก WooCommerce (plugin `rea-auth` 1.8.0 `includes/bank-accounts.php` ผ่าน `/api/settings`, dev ยังไม่ได้กรอกบัญชี), header ใช้ hamburger ต่ำกว่า 1280px (2026-12-16) ถ้า class Tailwind ใหม่ไม่ขึ้นบน `next dev` ให้แก้เนื้อหา `globals.css` ชั่วคราวเพื่อ rebuild CSS
- วิธีชำระเงินเหลือ 4 (2026-12-16, เจ้าของกำหนด): `cod`, `omise`, `omise_promptpay`, `omise_truemoney` (source `truemoney` เบอร์ + OTP) bacs/mobile banking/LINE Pay ถูกปฏิเสธที่ Go ทดสอบผ่านหน้าเว็บ + Omise sandbox ครบ 4 วิธี production ต้องมี `truemoney` เปิดในบัญชี Omise live
- ที่อยู่ autocomplete ใน checkout และ `/account/addresses/[kind]/`: `components/address/ThaiAddressSuggest.tsx`, ข้อมูล `public/data/th-address.json` (MIT, kongvut/thai-province-data)
- กระดิ่ง (2026-12-16): ขึ้นตั้งแต่ first paint ด้วย cookie `rea_signed_in` (ไม่มี token) + inline script ใน `layout.tsx` ตั้ง `html[data-signed-in]`, toast ไม่นับเวลาตอนแท็บซ่อน และเด้งย้อนหลังให้แจ้งเตือนที่มาตอนอยู่หน้า checkout (`lib/notifications/toast-pick.ts`)

## เครื่อง dev
- WordPress `localhost:8081` (docker compose ที่ `../wordpress`, ถ้าไม่ตอบ `docker compose up -d`; wp-cli ใน `wordpress-1577shop-wp-cli-1`), Redis `rea-redis`, Postgres `rea-postgres`
- landing Minus20 จาก live import ไว้บน dev (Elementor template 31165, term meta `product_single_landing` ของ brand 43, รูปอยู่ใน Media Library ID 31166-31175 เพราะ CDN live กัน hotlink) wp-cli mount read-only งานที่เขียนไฟล์ใน uploads ต้องรันใน container WordPress หลักด้วย user 82
- WordPress dev ใช้ Redis object cache (2026-12-16): container `wp-redis-cache` (docker run แยก ไม่อยู่ใน compose), plugin `redis-cache` + drop-in `wp-content/object-cache.php`, ค่า `WP_REDIS_*` ใน `wp-config.php` (สำรองอยู่นอก web root `../wp-config.php.bak-before-object-cache`) ปิด = ลบ drop-in เร็วขึ้น ~10-16%, เพิ่ม opcache แล้วไม่ช่วย
- WordPress dev มี mu-plugin `rea-store-api-lean.php` (ต้นฉบับ `wordpress-plugin/mu-plugins/`): ไม่โหลด Elementor + Omise plugin เฉพาะ Store API `/cart`, `/cart/*`, `GET /checkout` ตะกร้า/checkout เร็วขึ้น ~55-60% `POST /checkout` และหน้าสินค้าโหลดครบ ปิด = ลบไฟล์ หรือ `define('REA_STORE_API_LEAN', false)` ก่อนขึ้น production: ทดสอบค่าส่งจริง สินค้าแลกซื้อ และเช็กว่าไม่มีหน้า checkout แบบ blocks บน WP ที่ยังใช้ Omise plugin
- Node ที่ `~/n/bin` (ใส่ใน PATH) plugin บน dev คือสำเนาของ `wordpress-plugin/rea-auth/` ต้อง copy ไป `../wordpress/wp-content/plugins/rea-auth/` เมื่อแก้
- `.env` (gitignored) ต้องมี: `WOOCOMMERCE_BASE_URL=http://localhost:8081`, `OMISE_PUBLIC_KEY`, `OMISE_SECRET_KEY`, `FRONTEND_URL`, `REA_AUTH_SECRET` (ตรงกับ `wp-config.php`), `BACKEND_API_KEY` (ใส่ไว้แล้ว key เป็น test)
- `wp-config.php` dev: `REA_FRONTEND_URL`, `WP_ENVIRONMENT_TYPE=local` (สำรอง `.bak`) ออเดอร์ทดสอบ #109-150 อยู่ใน dev
- ทดสอบ OAuth ต้องผ่าน ngrok: `PUBLIC_URL` ใน `.env` = URL ngrok, ต้องตรงกับ Redirect URI `<URL>/auth/callback/` ใน Google/Facebook/LINE (ngrok ฟรีเปลี่ยน URL ทุกครั้งที่รีสตาร์ท ต้องแก้ทั้ง 3 ที่และ `.env` แล้วรีสตาร์ท backend) `next.config.ts` มี `allowedDevOrigins` ของ ngrok, เปิดเว็บผ่าน URL ngrok เท่านั้น (cookie state) แก้ `.env` แล้วต้องรีสตาร์ท backend
- Docker ผ่าน Colima (`colima start` ก่อน) ผู้ใช้ WordPress dev: ID 1 admin (อีเมล `ariyavasp@mindedge.co.th`, อีเมลเดิมสำรองไว้ที่ `~/.jcode/scratch/admin_email_original.txt`), OAuth ปฏิเสธ role administrator/shop_manager โดยตั้งใจ จึงทดสอบด้วยอีเมลอื่น
- ทดสอบจ่ายเงิน: `npm run backend` + `npm run dev` แล้ว `~/.jcode/scratch/cmp/pay-flow.mjs <card|promptpay|mobileBanking|linePay> [paid|failed]` (บัตรทดสอบ 4242 4242 4242 4242)
- `~/.jcode/scratch/chrome-live` เก็บ session ล็อกอินร้านจริงของเจ้าของ ลบเมื่อไม่ใช้

## ค้าง (เรียงตามความสำคัญ)
0. **รอทดสอบ:** ลองสแกน QR หมดอายุจริง (overlay 95% ถ้ายังสแกนติดให้ทึบ 100%), สั่งซื้อจริงด้วยที่อยู่ใบเสร็จแยก, สั่งซื้อบัตร (รวม 3DS) และเก็บเงินปลายทางที่ไปหน้า `/checkout/pay/`, ปุ่ม "ชำระเงินต่อ" แสดงป้าย PromptPay เสมอ (ลิงก์ไม่มี `pm`), ยังไม่มี unit test ของ PaymentStatusPoller/ClearCartOnMount/ExpirableQr/SavedAddressPicker
1. **ก่อนเปิด production:**
   - ขออนุมัติสิทธิ์ Email address ของ LINE Login channel (แท็บ OpenID Connect) แล้วทดสอบ LINE ซ้ำ, ตั้ง Facebook app เป็น Live, Google consent screen เป็น In production, เพิ่ม Redirect URI ของโดเมนจริงทั้ง 3 ราย
   - ตั้ง key จริง Omise, ลงทะเบียน webhook `https://<backend>/api/omise/webhook` (เปิดพอร์ตเฉพาะ path นี้), เปิด gateway `rea_omise`, ทดสอบ webhook จริงด้วย tunnel
   - อัปเดต plugin (มี route account ใหม่ `customers/{id}/orders|addresses|profile` ยังไม่เคยทดสอบกับ WordPress จริง ต้องทดสอบก่อน), อัปเดต plugin เป็น 1.6.0 (ต้องมีโฟลเดอร์ `includes/`) แล้วเช็กหน้าสินค้าที่แบรนด์มี landing จริง, ตั้ง `REA_FRONTEND_URL`, `REA_AUTH_SECRET`, `$_SERVER['HTTPS']` ตาม X-Forwarded-Proto (หลัง Cloudflare, origin รับเฉพาะ Cloudflare)
   - SMTP/อีเมลต้องส่งได้จริง (สมัครสมาชิกและอีเมลยืนยันคำสั่งซื้อ) ตรวจ junk
   - ให้คนหรือโมเดลอื่นตรวจโค้ด login ซ้ำ (บังคับ, `docs/login-security-review.md`) ไฟล์: `rea-auth.php`, `backend/internal/{api/auth*.go,linker,session,wpauth,authprov}`, `src/app/auth/callback/route.ts`, `src/lib/auth/*`
   - ตั้ง shipping zone ของร้านจริง, เปิด gateway bacs/cod ตามต้องการ
2. Omise: ผ่อนชำระ (`omise_installment`), คืนเงิน/ยกเลิกออเดอร์, QR หมดอายุ (ตอนนี้ poll 5 นาทีแล้วแจ้งติดต่อร้าน), ใบกำกับภาษี
3. Checkout: ช่อง "รับข่าวสาร" และ "ที่อยู่ใบเสร็จ" เป็น UI ล้วน, แถบคูปองยังไม่ตรวจภาพเทียบ live, ยังไม่เห็น shipping rate จริงบน UI
4. PromptPay page: ปุ่ม "ดูคำสั่งซื้อของฉัน" ควรลิงก์ `/account/orders/` (หน้ามีแล้ว) ชื่อจังหวัดบน dev เป็นอังกฤษ
4a. **พื้นที่บัญชี (session หน้า):** ยังไม่ได้เทียบ UI กับภาพต้นแบบในเบราว์เซอร์ (แท็บ, ตั๋วคูปอง, ฟอร์ม), หน้ารายละเอียดคำสั่งซื้อ `/account/orders/[id]/` ยังไม่มีภาพต้นแบบ, `pushCollectedCoupon` กลืน error จึงแจ้งเก็บคูปองไม่สำเร็จไม่ได้ (ต้องให้ server action คืนสถานะ), คูปองที่ผูกกับอีเมล/วันเกิดยังไม่ดึง (ต้องเพิ่ม route ใน plugin), เดือนเกิดอ่านอย่างเดียว, ไม่มีเทสต์ UI ของ `CollectButton`/ฟอร์ม, ปุ่ม "ใช้คูปอง" ใน `/account/coupons/` ยังเป็นข้อความเดิม (หน้าแรกใช้ "ใช้")
4b. Login modal: รหัสผ่านผิดยังพาไปหน้า `/login/?error=` (ยังไม่แสดง error ใน modal), บังคับ login ตอนชำระเงินทำที่หน้า `/checkout/` อย่างเดียว (server action สั่งซื้อยังไม่ตรวจซ้ำ), ยังไม่ได้เทียบ modal กับภาพต้นแบบแบบพิกเซลในเบราว์เซอร์จริง
5. เพิ่มเทสต์: บัญชี pending (ยังไม่กดลิงก์ยืนยัน) กับการผูก OAuth อัตโนมัติ (`Lookup`)
6. UI: เทียบ drawer ตะกร้า/login บนมือถือ 360px, dropdown "All Products" + ช่วงราคา (ต้องเพิ่ม `on_sale`/`featured` ใน Go), สินค้าหมวด `redeem` โผล่ในรายการบน dev (ควรซ่อน), สินค้า variable ยังไม่รองรับ, ตะกร้าหมดอายุไม่มีข้อความตอนเปิดหน้า
7. e2e: ต้องเขียนใหม่หลายสเปก (หมวด/สินค้า, drawer, cart, checkout) และ `login.spec.ts`, `shell-header.spec.ts` ให้ตรงกับ modal login ใหม่ รันเมื่อเจ้าของสั่ง
8. อื่นๆ: webhook ล้าง cache backend จาก plugin (ตอนนี้รอ ~60 วินาที), ตะกร้าใน Redis (ต้องวัดด้วย k6 ก่อน), rate limit อยู่ในหน่วยความจำ (หลาย instance ต้องย้ายไป Redis)

9. **หน้า `/account/addresses/` ช้าหลายวินาที (ยังไม่รู้สาเหตุ):** ให้เจ้าของกดหน้านี้บน `next dev` แล้วส่งบรรทัด `[rea-timing]` ในเทอร์มินัล เพื่อแยกว่าช้าที่ `/api/account/addresses`, `/api/auth/me` หรือคอมไพล์ dev/ngrok; ยังไม่ได้ลองกด loading/overlay/skeleton ชุดใหม่ในเบราว์เซอร์จริง (skeleton หน้าอื่น: ตะกร้า หมวด สินค้า อาจมีปัญหา layout ขยับแบบเดียวกับ account), การปรับจำนวนสินค้าในตะกร้ายังเป็น optimistic

## ข้อควรรู้
- ธีมร้าน `1577shop` มีระบบยืนยันอีเมลเอง (`wc_email_verified`, ปิด login จนกดลิงก์) และ hook `user_register` ที่ redirect+exit plugin ปิดชั่วคราวตอนสร้างผู้ใช้ ลูกค้าที่สร้างด้วย `wp user create` บน dev จะ login รหัสผ่านไม่ได้
- เจ้าของเลือก (ข): LINE/Facebook สมัครใหม่ด้วยอีเมลไม่ยืนยันได้ พร้อมตัวกัน backdoor (`email_proven`) ถ้าต้องการปิดความเสี่ยงให้ใช้ยืนยันอีเมลก่อน
- ไว้ใจอีเมลเฉพาะ Google redirect URI ที่ต้องลงทะเบียน: `<PUBLIC_URL>/auth/callback/`
- ปุ่ม +/- จำนวนใน drawer เป็นของที่เจ้าของขอเอง เก็บไว้
