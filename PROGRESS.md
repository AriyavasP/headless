# Progress

อัปเดต 2026-12-11 | ประวัติเต็ม (งานที่เสร็จแล้ว รายละเอียดทุกรอบ) อยู่ที่ `docs/progress-archive.md` **ไม่ต้องอ่านเว้นแต่ต้องย้อนดูเหตุผลเก่า** (ค้นด้วย grep หัวข้อ)

## กติกา (เจ้าของสั่ง)
- Ollama เขียนโค้ดหลัก (`DS_MODEL=ergo:cloud python3 ~/.jcode/scratch/ds.py ...`) Claude ตรวจ แก้ รันเทสต์ ห้ามส่ง `.env`/key/secret ให้ Ollama รายละเอียดใน `CLAUDE.md`
- **ไม่รัน e2e เอง** รัน `go vet`, `go test ./...`, `tsc`, `npx vitest run` (ทั้งชุดทุกครั้ง) e2e รันเมื่อเจ้าของสั่ง (ตั้ง `WOOCOMMERCE_BASE_URL=` ว่างให้ backend เป็น mock)
- ตอบไทย ไม่ใช้ em dash ไฟล์ใน `docs/` ถูก gitignore ใช้ `git add -f`
- แก้ Go ต้องรีสตาร์ท backend (`npm run backend`) ระวัง `pkill` กว้างเกิน (`lsof -ti :8080 | xargs kill`) เปิดชั่วคราวแล้วปิดหลังใช้

## สถานะปัจจุบัน (commit หมด ไม่มีงานค้างในต้นไม้)
ผ่าน: `go vet`, `go test ./...`, `tsc`, Vitest 289, `php -l` 7.4 | ไม่ได้รัน e2e
เสร็จแล้ว (รายละเอียดใน archive):
- ตะกร้า drawer + `/cart/` แบบ optimistic, คูปองจาก WooCommerce, สินค้าแลกซื้อ + เกณฑ์ตั้งจาก WooCommerce
- UI ตรง live: header, หมวด/สินค้า, wishlist, ค้นหา, บทความ, หน้าเนื้อหา footer, cart, checkout, PromptPay
- Login: Google/LINE/Facebook (ทดสอบสายจริงกับ IdP จำลอง), อีเมล+รหัสผ่าน, สมัครแบบกรอกอีเมลก่อน + ลิงก์ยืนยัน, rate limit, ทบทวนความปลอดภัย 2 รอบ
- Checkout: bacs/cod, Omise ผ่าน Go (บัตร, PromptPay, mobile banking, LINE Pay) ทดสอบ sandbox จริง, คูปองในหน้า checkout, ค่าส่งจาก shipping zone (dev ไม่มี zone)
- plugin WordPress `rea-auth` v1.5.0 ("API Gateway (GO)", route `/wp-json/rea/v1/...` ห้ามเปลี่ยนชื่อโฟลเดอร์/route)

## เครื่อง dev
- WordPress `localhost:8081` (docker compose ที่ `../wordpress`, ถ้าไม่ตอบ `docker compose up -d`; wp-cli ใน `wordpress-1577shop-wp-cli-1`), Redis `rea-redis`, Postgres `rea-postgres`
- Node ที่ `~/n/bin` (ใส่ใน PATH) plugin บน dev คือสำเนาของ `wordpress-plugin/rea-auth/` ต้อง copy ไป `../wordpress/wp-content/plugins/rea-auth/` เมื่อแก้
- `.env` (gitignored) ต้องมี: `WOOCOMMERCE_BASE_URL=http://localhost:8081`, `OMISE_PUBLIC_KEY`, `OMISE_SECRET_KEY`, `FRONTEND_URL`, `REA_AUTH_SECRET` (ตรงกับ `wp-config.php`), `BACKEND_API_KEY` (ใส่ไว้แล้ว key เป็น test)
- `wp-config.php` dev: `REA_FRONTEND_URL`, `WP_ENVIRONMENT_TYPE=local` (สำรอง `.bak`) ออเดอร์ทดสอบ #109-150 อยู่ใน dev
- ทดสอบจ่ายเงิน: `npm run backend` + `npm run dev` แล้ว `~/.jcode/scratch/cmp/pay-flow.mjs <card|promptpay|mobileBanking|linePay> [paid|failed]` (บัตรทดสอบ 4242 4242 4242 4242)
- `~/.jcode/scratch/chrome-live` เก็บ session ล็อกอินร้านจริงของเจ้าของ ลบเมื่อไม่ใช้

## ค้าง (เรียงตามความสำคัญ)
1. **ก่อนเปิด production:**
   - ตั้ง key จริง Omise, ลงทะเบียน webhook `https://<backend>/api/omise/webhook` (เปิดพอร์ตเฉพาะ path นี้), เปิด gateway `rea_omise`, ทดสอบ webhook จริงด้วย tunnel
   - อัปเดต plugin เป็น 1.5.0, ตั้ง `REA_FRONTEND_URL`, `REA_AUTH_SECRET`, `$_SERVER['HTTPS']` ตาม X-Forwarded-Proto (หลัง Cloudflare, origin รับเฉพาะ Cloudflare)
   - SMTP/อีเมลต้องส่งได้จริง (สมัครสมาชิกและอีเมลยืนยันคำสั่งซื้อ) ตรวจ junk
   - สมัคร app Google (แล้ว LINE, Facebook) ใส่ `.env` เอง ทดสอบกับของจริงทีละราย (`docs/login-setup.md`)
   - ให้คนหรือโมเดลอื่นตรวจโค้ด login ซ้ำ (บังคับ, `docs/login-security-review.md`) ไฟล์: `rea-auth.php`, `backend/internal/{api/auth*.go,linker,session,wpauth,authprov}`, `src/app/auth/callback/route.ts`, `src/lib/auth/*`
   - ตั้ง shipping zone ของร้านจริง, เปิด gateway bacs/cod ตามต้องการ
2. Omise: ผ่อนชำระ (`omise_installment`), คืนเงิน/ยกเลิกออเดอร์, QR หมดอายุ (ตอนนี้ poll 5 นาทีแล้วแจ้งติดต่อร้าน), ใบกำกับภาษี
3. Checkout: ช่อง "รับข่าวสาร" และ "ที่อยู่ใบเสร็จ" เป็น UI ล้วน, แถบคูปองยังไม่ตรวจภาพเทียบ live, ยังไม่เห็น shipping rate จริงบน UI
4. PromptPay page: ปุ่ม "ดูคำสั่งซื้อของฉัน" ไม่มีลิงก์ `/account/` จริง ชื่อจังหวัดบน dev เป็นอังกฤษ
5. เพิ่มเทสต์: บัญชี pending (ยังไม่กดลิงก์ยืนยัน) กับการผูก OAuth อัตโนมัติ (`Lookup`)
6. UI: เทียบ drawer ตะกร้า/login บนมือถือ 360px, dropdown "All Products" + ช่วงราคา (ต้องเพิ่ม `on_sale`/`featured` ใน Go), สินค้าหมวด `redeem` โผล่ในรายการบน dev (ควรซ่อน), "เก็บคูปอง" เก็บแค่ localStorage `rea.collectedCoupons`, สินค้า variable ยังไม่รองรับ, ตะกร้าหมดอายุไม่มีข้อความตอนเปิดหน้า
7. e2e: ต้องเขียนใหม่หลายสเปก (หมวด/สินค้า, drawer, cart, checkout) รันเมื่อเจ้าของสั่ง
8. อื่นๆ: webhook ล้าง cache backend จาก plugin (ตอนนี้รอ ~60 วินาที), ตะกร้าใน Redis (ต้องวัดด้วย k6 ก่อน), rate limit อยู่ในหน่วยความจำ (หลาย instance ต้องย้ายไป Redis)

## ข้อควรรู้
- ธีมร้าน `1577shop` มีระบบยืนยันอีเมลเอง (`wc_email_verified`, ปิด login จนกดลิงก์) และ hook `user_register` ที่ redirect+exit plugin ปิดชั่วคราวตอนสร้างผู้ใช้ ลูกค้าที่สร้างด้วย `wp user create` บน dev จะ login รหัสผ่านไม่ได้
- เจ้าของเลือก (ข): LINE/Facebook สมัครใหม่ด้วยอีเมลไม่ยืนยันได้ พร้อมตัวกัน backdoor (`email_proven`) ถ้าต้องการปิดความเสี่ยงให้ใช้ยืนยันอีเมลก่อน
- ไว้ใจอีเมลเฉพาะ Google redirect URI ที่ต้องลงทะเบียน: `<PUBLIC_URL>/auth/callback/`
- ปุ่ม +/- จำนวนใน drawer เป็นของที่เจ้าของขอเอง เก็บไว้
