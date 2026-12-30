# Progress

อัปเดต 2026-12-28 | งานที่ commit แล้วไม่เก็บที่นี่ ย้อนดูประวัติด้วย `python3 scripts/history.py search "คำค้น"` (แล้ว `show <id>`) ไม่ต้องอ่านไฟล์ทั้งหมด

## กติกา (เจ้าของสั่ง)
- Ollama (DeepSeek) เขียนโค้ดหลัก (`DS_MODEL=deepseek-v4.1-flash:1214-cloud python3 scripts/ollama-edit.py "instruction" ไฟล์... @อ่านอย่างเดียว`, งานใหญ่ใช้ `deepseek-v4-pro:0813-cloud`) Claude ตรวจ แก้ รันเทสต์ ห้ามส่ง `.env`/key/secret ให้ Ollama รายละเอียดใน `CLAUDE.md`
- **ไม่รัน e2e เอง** รัน `go vet`, `go test ./...`, `tsc`, `npx vitest run` (ทั้งชุดทุกครั้ง) e2e รันเมื่อเจ้าของสั่ง (ตั้ง `WOOCOMMERCE_BASE_URL=` ว่างให้ backend เป็น mock)
- ตอบไทย ไม่ใช้ em dash `docs/` ไม่อยู่ใน git แล้ว (เลิก track 2026-12-23, ไม่ต้อง `git add -f`) อย่า checkout branch เก่าที่ยัง track `docs/` (`dev`, `prod`, `feat/*` เก่า) เพราะ git จะเขียนทับหรือลบไฟล์ใน `docs/` ให้สำรองก่อน สถานะเทียบแผนอยู่ที่ `docs/plan-status-2026-12-23.md`
- แก้ Go ต้องรีสตาร์ท backend (`npm run backend`) ระวัง `pkill` กว้างเกิน (`lsof -ti :8080 | xargs kill`) เปิดชั่วคราวแล้วปิดหลังใช้

## สถานะปัจจุบัน (`main` รวมงานถึง 2026-12-28 แล้ว)
ผ่านบน `main` 2026-12-28: `go vet`, `go test ./...`, `tsc`, Vitest 561 | ไม่ได้รัน e2e, ไม่ได้รัน `php -l` (เครื่องไม่มี php) | staging ยังเป็น build `4310ea7` ยังไม่ได้ deploy งานหลังจากนั้น
ใหม่ 2026-12-18 (DeepSeek flash เขียน Claude ตรวจ, ยังไม่ได้ดูในเบราว์เซอร์):
- แคชที่อยู่ลูกค้า: `backend/internal/account/cached.go` (TTL 60 วินาที, key ตาม uid จาก session, `SaveAddress` เขียนทับแคชทันที, ใช้ store memory+Redis เดิม) ต่อใน `cmd/server/main.go` เฉพาะ client จริง (mock ไม่ห่อ) ต้องรีสตาร์ท backend ที่แก้ที่อยู่นอก Go เห็นค่าเดิมได้นานสุด 60 วินาที สาเหตุที่หน้า `/account/addresses/` ช้า = WordPress dev ช้าเอง (wp-json เปล่า 0.4-1.5 วินาที) ไม่ใช่ Go/Next
- แก้ bug wishlist: login จาก `/login` แล้วเข้า `/account/wishlist` ไม่ซิงก์ เพราะ `/account` ถูกนับเป็นหน้า auth ตอนนี้ใช้ `shouldSyncOnNavigation` ใน `components/wishlist/sync-paths.ts` (มาจาก login/register/auth ซิงก์เสมอ, ออกจาก `/account` ซิงก์) และเรียก `updateWishlistAddedAt` ก่อน `replaceWishlist` ยังไม่ได้ตรวจ login ผ่าน modal จากหน้าอื่น
- สถานะคำสั่งซื้อเป็นไทยเสมอ: `lib/account/order-status.ts` แปลงจาก slug (`completed` = "ชำระเงินสำเร็จ" เพราะร้านนี้ completed คือจ่ายแล้ว) ใช้ใน `lib/account/data.ts` slug แปลกใช้ label จาก WordPress
- noti: plugin `includes/notifications.php` ให้ `completed` ส่ง `payment_success` แทน `shipped` (เก็บ type `shipped` ไว้) กันซ้ำด้วย UNIQUE (order_id, type) copy ไป dev แล้ว ยังไม่ทดสอบเปลี่ยนสถานะจริง ไม่ได้เปลี่ยนเลขเวอร์ชัน (1.8.0) noti เก่าที่เป็น `shipped` ในฐานข้อมูลคงเดิม ก่อน production ต้องอัปเดต plugin

- UI กระดิ่งแจ้งเตือนใหม่ (2026-12-21): `src/components/notifications/`, `src/lib/notifications/format.ts` + `group.test.ts`; tsc และ unit test ผ่าน ยังไม่ได้ลองใน browser จริง (toast, มือถือ, ปุ่มคัดลอก)
- กดอ่านทีละรายการ: `POST /api/notifications/{id}/read`; go test (รวม PG) และ vitest ผ่าน backend ต้องรีสตาร์ทจึงใช้ได้
- แจ้งเตือนประเภท `processing` (กำลังดำเนินการ): `payment_success` จาก processing เฉพาะตอน gateway เรียก `payment_complete()` ตอนขึ้น production ต้อง deploy backend + frontend ก่อน plugin (ของเก่าไม่รู้จักประเภทนี้) ข้อจำกัด: Omise manual capture ใช้ `update_status` จึงขึ้นเป็นกำลังดำเนินการ
- ก่อน production (วิดีโอสินค้า, commit แล้ว): อัปเดต plugin `rea-auth` และตรวจ upload limit ของ server อย่างน้อย 50 MB

## หน้า /account ออกแบบใหม่ (2026-12-25, commit `8ccba18`, ยังไม่ได้ดูในเบราว์เซอร์)
- เลย์เอาต์: เมนูเดียว (ไม่มีแผ่นไอคอนซ้ำ), อวาตาร์+ชื่อ+ออกจากระบบ, มือถือเป็นกริด 3 คอลัมน์ไม่เลื่อนข้าง และซ่อนเมนูในหน้าแผงควบคุม (ใช้การ์ดไอคอน `DashboardTiles.tsx` แทน)
- แผงควบคุม `page.tsx`: ทักทาย, การ์ด 4 ใบ, คำสั่งซื้อล่าสุด, "ควรทำต่อ"; skeleton แยกตามหน้า (`loading.tsx` ทุกโฟลเดอร์ + `skeleton.tsx`)
- วันเกิด: `birth_month` เปลี่ยนเป็น `birth_date` (YYYY-MM-DD) ครบ plugin/Go/Next, ฟอร์มเป็น date picker พร้อมข้อความชวนกรอก; ต้องรีสตาร์ท backend และคัดลอก plugin `rea-auth` ไป dev/production; ถ้าจะใช้ส่งคูปองจริงให้ตรวจ PDPA ก่อน
- ค้างเสนอ: กรองสถานะคำสั่งซื้อ, สั่งซื้ออีกครั้ง, จำนวน wishlist บนแผงควบคุม, ตั้งค่าแจ้งเตือน

## Security FE (commit แล้ว 2026-12-28, ดู history tag `security`)
- 2026-12-28 เจ้าของแจ้ง: คีย์ Omise test ใหม่ใช้งานแล้ว ทดสอบจ่ายเงินเรียบร้อย, `dev.1577shop.net` ใช้ได้แล้ว (แก้ service ใน yml; ก่อน deploy ให้เทียบ `docker-compose.app.yml` บน server กับ `ci/dev-stack/` เพราะ `app-install` เขียนทับ)
- ก่อน production: ให้ตรวจโค้ด login ที่แก้ซ้ำ; ลองบทความจริงจาก live กับตัวกรอง HTML (`lib/woocommerce/sanitize.ts` ถ้าแสดงไม่ครบให้ดู allowlist)
- order key ออกจาก URL: commit แล้ว เปิด URL หน้าจ่ายบนอีกเครื่องไม่ได้ ต้องใช้ลิงก์ที่มี key
- ตรวจปลายทาง redirect (commit แล้ว): `lib/checkout/payment-redirect.ts` รับเฉพาะ `pay.omise.co`, `api.omise.co` และหน้า `/checkout/` ของร้าน; ถ้า Omise ใช้ host อื่นตอน live ต้องเพิ่มที่นี่ (ลูกค้าจะค้างที่หน้า "กำลังตรวจสอบ")
- rate limit คูปอง (commit แล้ว): `backend/internal/api/cart_ratelimit.go` 15 ครั้ง/ตะกร้า และ 60 ครั้ง/IP ต่อ 15 นาที อยู่ในหน่วยความจำ (1 instance); login/สมัคร/OTP มี limit อยู่แล้ว
- staging (`dev` และ `wp.1577shop.net`; prod ใช้อีกโดเมน): กัน search engine แล้วทั้งคู่; rate limit Store API + wp-login อยู่ใน `ci/dev-stack/nginx.conf` (commit แล้ว ยังไม่ลง server; คัดลอกเฉพาะไฟล์แล้ว reload nginx อย่าใช้ `install --replace` เพราะทับฐานข้อมูล); เจ้าของเข้า Cloudflare dashboard ไม่ได้; prod ยังต้องทำ, เช็ก `REA_OTP_MODE` บน server
- token สมัครสมาชิกออกจาก URL (cookie `rea_signup`) และ CSP บังคับจริง (commit แล้ว; เจ้าของลองจ่ายเงินผ่าน ยังไม่ได้ยืนยัน social login, หน้าที่ login/แจ้งเตือน, สมัครด้วยอีเมลจนจบ): ถ้า GTM tag, Cookie Wow หรือบริการใหม่ไม่ทำงาน ดู log `CSP report:` แล้วเพิ่ม host ใน `next.config.ts`; `npm run start` กับ WordPress http ในเครื่องจะไม่เห็นรูป (ปกติ `next dev` เห็น)
- เหลือ: origin รับเฉพาะ Cloudflare, รีวิว security ของ Go backend และ plugin (ยังไม่ได้ทำ)

## งานถัดไป (ความเร็ว WordPress, ดู history tag `perf`)
- เจ้าของ: ไม่แก้ด้วยการเพิ่ม `pm.max_children` ให้ลดเวลาต่อคำขอและจำนวนคำขอ
- ทำแล้วใน repo ยังไม่ลง staging: cache `/api/auth/me` 60 วินาที (ตรวจ session ทุกครั้ง; แก้ชื่อใน WP admin หรือลบผู้ใช้จะเห็นช้าสุด 60 วินาที) ต้องรีสตาร์ท backend; `DISABLE_WP_CRON` + cron loop 60 วินาที ใน `ci/dev-stack/`
- ลง staging: คัดลอก mu-plugin `rea-store-api-lean.php`, `ci/dev-stack/uploads.ini`, `wp-config.php`, `docker-compose.yml` (เทียบกับไฟล์บน server ก่อน) แล้ว `docker compose up -d wp-cli` และ restart wordpress
- หลังลง staging ต้องตรวจ: `docker compose exec wp-cli wp cron event run --due-now` ไม่ error และ `wp cron event list` ไม่มีงานค้าง (บน dev คำสั่งนี้ผ่าน บน staging ยังไม่ได้ตรวจ ถ้าไม่ผ่านให้เอา `DISABLE_WP_CRON` ออก)
- จำลองใน `prod-sim` ผ่านแล้ว 2026-12-28 (ดู history tag `perf`, สคริปต์ `ci/k6/load.js`) sim หยุดไว้ที่ `~/rea/dev-stack` ใน VM
- ต่อไป: deploy staging แล้วรัน k6 บน staging; หลังจากนั้นลดเวลา `/api/cart`, `add-item`, `/api/account/orders` (ที่ 60 คน p95 ~3.3 วินาที)

## Deploy staging 2026-12-29 (กำลังทำ เจ้าของรันคำสั่งเอง)
- 2026-12-30: มี Jenkins job `rea-staging` (กดรันเอง, `http://localhost:8085`) อัปแอปและ plugin `rea-auth` ขึ้น staging ใช้ credential `staging-deploy-ssh` (กุญแจ `~/webdev.pem`) รันแบบ `CHECK_ONLY` ผ่านแล้ว ขั้น deploy จริงยังไม่เคยรันจาก Jenkins; `plugin-install` ทดสอบในเครื่องเท่านั้น
- 2026-12-30: staging รัน `224fb08` และย้าย ADP, กฎ 24 ข้อ, สินค้า 202074/202079/205141/205145/205854, คูปองสาธารณะ 5 ใบ ขึ้นแล้วด้วย `scripts/promo-migrate.sh` (ค่าเริ่มต้น dry-run) โดยไม่ทับข้อมูลอื่น; ตรวจตะกร้า 51/52 (ข้อที่ตกใช้สินค้า 202433 ซึ่งมีแต่ใน local); จุดกู้คืน `dev-stack/backups/*20261230-033503*`; staging มี `easy-wp-smtp` ตั้งค่า SMTP จริง อย่าใช้ `install --replace` โดยไม่เก็บออกก่อน
- บั๊กธีมเดิม `class-custom.php:336`: สร้างสินค้าตัวที่สองใน request เดียวแล้ว fatal (กระทบการ import ด้วย) ยังไม่แก้
- ล้างข้อมูลทดสอบใน WP dev และ Postgres บน Mac แล้ว (ออเดอร์, สินค้า MOCK/ทดสอบ, คูปองทดสอบ, user `customer@example.test`, แจ้งเตือน, ประกาศ) สำรองก่อนลบที่ `Headless/backup-local-2026-12-29/`
- staging ยังไม่มีสินค้าของแถม 202074/202079/205141/205145 ต้องยกข้อมูล WP ขึ้นไปด้วย ไม่ใช่แค่โค้ด; ถ้าใช้ `install --replace` ต้องตั้ง `blog_public=0` (บน Mac เป็น 1 แต่ staging กัน search engine อยู่)
- เจอ: `wp-cli` PHP memory 128MB โหลด Elementor Pro ไม่ได้ cron จึงพัง แก้ใน `ci/dev-stack/docker-compose.yml` (mount `uploads.ini`) หลังลงให้ตรวจ `wp cron event run --due-now`

## หลังทดสอบใน sim (แก้แล้ว ดู history tag `shop`)
- สินค้าของแถมระบุจาก **ชื่อขึ้นต้น `Free Gift`** เท่านั้น (ไม่มีหมวด/tag) ถ้าทีมสินค้าตั้งชื่อแบบอื่นจะโผล่ในร้าน; แลกซื้อ = หมวด `redeem`; ทั้งสองเปิดหน้าสินค้าตรงๆ ได้ "ไม่พบหน้า" (ลิงก์จากบรรทัดในตะกร้าของสินค้าแลกซื้อจึงไปหน้าไม่พบ)
- ตอน deploy ตั้ง timezone WordPress เป็น `Asia/Bangkok` (`wp option update timezone_string Asia/Bangkok`; dev ตั้งแล้ว)
- สังเกต (ยังไม่แก้): ที่อยู่จัดส่งที่บันทึกไว้แต่ไม่มีเบอร์ ลูกค้าต้องกรอกเพิ่มตอนสั่ง

## เฟส 1 Guest checkout (2026-12-21, branch `feat/requirement-round-1` ใช้กับงานตาม requirement ทุกเฟส, merge เข้า `main` และ push แล้ว)
แผน: `docs/requirements/round_1-plan.md`
- เสร็จ: ไม่บังคับ login ที่ `/checkout/`, ชื่อ-นามสกุลช่องเดียว, อีเมลไม่บังคับ (Go ใส่ `<เบอร์>@guest.invalid`, plugin `includes/guest-email.php` กันส่งเมล), OTP ของ Guest (`backend/internal/otp`, `api/checkout_otp.go`, `PhoneOtpDialog.tsx`, cookie `rea_phone_proof` 30 วัน)
- ต้องใส่ `REA_OTP_MODE=mock` ใน `.env` (รหัสจำลอง 123456, ใช้ได้กับ WooCommerce ในเครื่องเท่านั้น) ไม่ตั้ง = Guest สั่งไม่ได้ ของจริงใช้ `mindedge` + `REA_OTP_*`
- ผ่าน go test, tsc, Vitest 398, ทดสอบ API กับ WordPress dev (ออเดอร์ #31255) ยังไม่ได้ดู UI ในเบราว์เซอร์, ยังไม่รัน e2e (สเปกที่คาดว่าถูก redirect ไป login ต้องแก้)
- เสร็จเพิ่ม: LINE Pay (`omise_rabbit_linepay` วิธีชำระเป็น 5 แบบ, ทดสอบถึงหน้า authorize ของ Omise test #31258 ยังไม่ได้ลองจ่ายจนจบ), ยินยอมรับข่าวสาร (order meta `_rea_marketing_opt_in`, plugin `includes/marketing-consent.php`), login popup ในหน้าชำระเงิน (LINE ปุ่มแรก)
- ค้างในเฟส 1: SMS ยืนยันคำสั่งซื้อพร้อมลิงก์ดูคำสั่งซื้อของ Guest (ต้องมีโค้ดบริการ SMS), ตรวจ UI ในเบราว์เซอร์; production ต้องเปิด LINE Pay ในบัญชี Omise live
- ก่อน production: อัปเดต plugin `rea-auth`, เพิ่ม `REA_OTP_ORIGIN` ให้บริการ OTP ยอมรับ, ตัวนับ rate limit อยู่ในหน่วยความจำ (1 instance)

## เฟส 2 SEO (2026-12-21, branch `feat/requirement-round-1`)
- เสร็จ: H1/title/meta description/canonical ทุกหน้าสาธารณะ, JSON-LD Product/Breadcrumb/Organization, `robots.ts`, `sitemap.ts`, alt รูป (`lib/seo/`)
- เสร็จเพิ่ม: หน้า `/product-brand/<slug>/`, redirect URL เดิมใน `next.config.ts`, หน้า membership/pa consent และ PDF คุกกี้ (ยกจากเว็บจริง 2026-12-21), คำพ้อง (`backend/internal/synonym/synonyms.json`), คำค้นไม่เจอ (`GET /api/search/misses` ใช้ API key, ตาราง `search_misses` ต้องรีสตาร์ท backend), event GTM (ตั้ง `GTM_ID=GTM-KQHJH6Q` เฉพาะ production; ผู้ดูแล GTM ต้องตรวจ trigger ว่ารับ event ชื่อ GA4)
- ก่อนเปิดเว็บ (บังคับ): reverse proxy ต้องส่ง `/promotions/*`, `/redeem/*` (รวม `/wp-content`, `/wp-includes`, `/wp-admin/admin-ajax.php`, `?wc-ajax`) ไป WordPress เดิม, ทดสอบบทความ 22 URL กับข้อมูลจริง, ตัดสินใจ `/membership` (ฟอร์มสมัคร) `/pa` `/register/brand-pro-a97f` `/tel*` `/line-1577shop` `/elementor-199737` `/privacy` ที่ยัง 404
- URL หน้า `/checkout/pay/` มี order key เมื่อเปิด GTM ค่านี้จะไปถึง Google (เว็บ WooCommerce เดิมเป็นแบบเดียวกัน)
- ค้าง: breadcrumb ยังมีหมวดภายในจนกว่าจะทำ A7
- ตั้ง `SITE_URL` ตอน build ถ้าไม่ใช่ https://www.1577shop.co.th (robots และ metadata ของหน้า static ใช้ค่าตอน build) และอย่าให้ staging ถูก index

## แบนเนอร์คุกกี้ PDPA (พักไว้ 2026-12-22)
- ตัดสินใจข้ามไปก่อน งานที่ทำแล้วเก็บไว้ใน `git stash` ชื่อ "cookie consent banner (Cookie Wow)" ตอนนี้มี stash 3 รายการ (ดูด้วย `git stash list` อย่า `pop` ตามลำดับโดยไม่ดูชื่อ): `stash@{0}` A2 ข้อความหน้าแรก (พัก 2026-12-22), `stash@{1}` แบนเนอร์คุกกี้ (รายการนี้), `stash@{2}` phase3 UI รอบแรก (เจ้าของปฏิเสธ) นำแบนเนอร์กลับด้วย `git stash pop stash@{1}`
- เว็บจริงใช้ Cookie Wow id `zeSW9fCPPACziQmfMPv3sG56` (ข้อความ ปุ่ม และหน้าตั้งค่าตามภาพที่ร้านส่งมา) ที่ทำไว้: ใส่สคริปต์ใน `<head>` ผ่าน `COOKIEWOW_ID`, Cookie Wow บล็อก GTM จนกว่าจะกดยอมรับ (ทดสอบแล้ว), ตัด `<noscript>` ของ GTM ออก, ตอน `next dev` ปลดข้อจำกัดโดเมนเพื่อดูบน localhost
- **ห้ามตั้ง `GTM_ID` บน production จนกว่าจะทำส่วนนี้** ไม่เช่นนั้นจะเก็บข้อมูลโดยไม่ขอความยินยอม (ตอนนี้ไม่ตั้ง GTM_ID จึงไม่ส่งข้อมูลไป Google)
- ตอนนี้ไม่มีแบนเนอร์คุกกี้เลย ต้องทำก่อนเปิดเว็บ (เฟส 4)

## เฟส 3 ความเร็ว (2026-12-22, ไม่เปลี่ยนหน้าตา)
- ทำ: ย่อรูป hero/banner หน้าแรกเป็น 800px, รูป hero ที่ไม่ใช่ใบแรกโหลดแบบ lazy, การ์ดสินค้า 2 ใบแรกของหน้ารายการโหลดด้วย priority สูง, รูปหลักหน้าสินค้า preload + `fetchpriority=high` + srcset, ซ่อน SKU และหมวดภายในตามรายการใน `config/categories.ts` (A7)
- วัดด้วย Lighthouse มือถือบน build จริง (backend dev, 3 รอบ): หน้าแรก LCP 2.0s, หน้าสินค้า 2.7s, หน้ารายการ 3.0s, CLS 0 ทุกหน้า (เดิม 2.6 / 3.0 / 2.9) ตัวเลขนี้เป็นค่าจำลองเน็ต 4G ช้า ค่าจริงบนเครื่อง ~0.5s ต้องวัดซ้ำด้วย PageSpeed บน server จริง เพราะรูปบน dev ต้องผ่านพร็อกซีไป WordPress
- ลองแล้วไม่ช่วย: `experimental.inlineCss` (ไม่เร็วขึ้น จึงไม่เปิด)
- ค้าง: ผ่านเกณฑ์ LCP ≤ 2.5s บนหน้าสินค้ากับหน้ารายการยังต้องยืนยันบน server จริง; รันชุด e2e ทั้งชุด

## ระบบที่ทำเสร็จแล้วและต้องรู้ตอนแก้หรือขึ้น production
- plugin WordPress `rea-auth` ปัจจุบัน 1.8.0 ต้องมีโฟลเดอร์ `includes/` ห้ามเปลี่ยนชื่อโฟลเดอร์/route `/wp-json/rea/v1/...` ไฟล์ที่เกี่ยวกับ noti/บัญชี/บัญชีธนาคาร: `includes/notifications.php`, `includes/bank-accounts.php`
- WebSocket: `/ws/payment` และ `/ws/notifications` hub อยู่ใน memory รองรับ 1 instance production ต้อง proxy ทั้งสอง path ไป Go พร้อม Upgrade header (หรือตั้ง `WS_PUBLIC_URL`) ตั้ง `REA_BACKEND_URL` ใน wp-config ให้ plugin ยิง webhook noti
- กัน order ซ้ำ: `api/checkout_guard.go` + `internal/checkoutguard` lock ต่อ cart session ใน Postgres (ไม่มี `DATABASE_URL` จะ lock ต่อ process) Omise ทดสอบด้วย mock เท่านั้น
- วิธีชำระเงินมี 4 (เจ้าของกำหนด): `cod`, `omise`, `omise_promptpay`, `omise_truemoney` อย่างอื่นถูกปฏิเสธที่ Go production ต้องเปิด `truemoney` ในบัญชี Omise live
- font ทั้งเว็บ Noto Sans Thai (เจ้าของเลือก ตั้งใจต่างจาก live) น้ำหนัก 400/500/600
- โค้ดฟอร์ม login อยู่ใน `src/app/login/` ไม่ใช่ `src/components` เพราะ `style-rules.test.ts` ห้ามเงา/outline-none/สี hex ใน components
- หน้า `/checkout/pay/` ใช้ร่วมกันทั้ง PromptPay, บัตร, เก็บเงินปลายทาง (confirm ส่ง `payment_method`, return URL มี `pm`) หน้าสินค้า slug ภาษาไทยเปิดผ่าน Store API `/products/{slug}` (`product_slug.go`)
- ถ้า class Tailwind ใหม่ไม่ขึ้นบน `next dev` ให้แก้เนื้อหา `globals.css` ชั่วคราวเพื่อ rebuild CSS
- ที่อยู่ autocomplete ใช้ `public/data/th-address.json` (MIT, kongvut/thai-province-data)
- log เวลา `[rea-timing]` (เฉพาะ non-production) ใน `account-backend.ts`/`auth-backend.ts`
- CI/CD Jenkins: commit อยู่ใน branch `dev`/`prod` ในเครื่อง (`7d3d666`) ยังไม่ merge เข้า `main` และไม่ได้ push (repo public) รายละเอียด `python3 scripts/history.py show 2026-12-18-001` และคู่มือ `ci/README.md` ใช้เลย: Jenkins `http://localhost:8085` (admin, รหัสที่ `~/.rea-ci/jenkins_admin_password`), `dev` deploy ไป `prod-sim` อัตโนมัติ, `prod` ต้องกดอนุมัติ (ยังไม่มี host จึง UNSTABLE), ปลายทางตั้งที่ `ci/targets.json`, credential เก็บในหน้า Jenkins ไม่ใช่ไฟล์ (`sim-deploy-ssh`, `env-prod-sim`, `line-channel-token`, `line-target-id`) ห้ามใส่ความลับใน repo หรือแชท, ห้าม `docker system prune` (Jenkins คุม docker.sock), e2e (`rea-e2e`) กดรันเองเท่านั้น

## เครื่อง dev
- WordPress `localhost:8081` (docker compose ที่ `../wordpress`, ถ้าไม่ตอบ `docker compose up -d`; wp-cli ใน `wordpress-1577shop-wp-cli-1`), Redis `rea-redis`, Postgres `rea-postgres`
- landing Minus20 จาก live import ไว้บน dev (Elementor template 31165, term meta `product_single_landing` ของ brand 43, รูปอยู่ใน Media Library ID 31166-31175 เพราะ CDN live กัน hotlink) wp-cli mount read-only งานที่เขียนไฟล์ใน uploads ต้องรันใน container WordPress หลักด้วย user 82
- WordPress dev ใช้ Redis object cache (2026-12-16, activate plugin แล้ว 2026-12-28): container `wp-redis-cache` (docker run แยก ไม่อยู่ใน compose), plugin `redis-cache` + drop-in `wp-content/object-cache.php`, ค่า `WP_REDIS_*` ใน `wp-config.php` (สำรองอยู่นอก web root `../wp-config.php.bak-before-object-cache`) ปิด = ลบ drop-in เร็วขึ้น ~10-16%, OPcache ต้องใหญ่พอ ดู `uploads.ini`
- WordPress dev มี mu-plugin `rea-store-api-lean.php` (ต้นฉบับ `wordpress-plugin/mu-plugins/`): ไม่โหลด Elementor + Omise plugin เฉพาะ Store API `/cart`, `/cart/*`, `GET /checkout` ตะกร้า/checkout เร็วขึ้น ~55-60% `POST /checkout` และหน้าสินค้าโหลดครบ ปิด = ลบไฟล์ หรือ `define('REA_STORE_API_LEAN', false)` ก่อนขึ้น production: ทดสอบค่าส่งจริง สินค้าแลกซื้อ และเช็กว่าไม่มีหน้า checkout แบบ blocks บน WP ที่ยังใช้ Omise plugin
- Node ที่ `~/n/bin` (ใส่ใน PATH) plugin บน dev คือสำเนาของ `wordpress-plugin/rea-auth/` ต้อง copy ไป `../wordpress/wp-content/plugins/rea-auth/` เมื่อแก้
- `.env` (gitignored) ต้องมี: `WOOCOMMERCE_BASE_URL=http://localhost:8081`, `OMISE_PUBLIC_KEY`, `OMISE_SECRET_KEY`, `FRONTEND_URL`, `REA_AUTH_SECRET` (ตรงกับ `wp-config.php`), `BACKEND_API_KEY` (ใส่ไว้แล้ว key เป็น test)
- `wp-config.php` dev: `REA_FRONTEND_URL`, `WP_ENVIRONMENT_TYPE=local` (สำรอง `.bak`) ออเดอร์ทดสอบ #109-150 อยู่ใน dev
- ทดสอบ OAuth ต้องผ่าน ngrok: `PUBLIC_URL` ใน `.env` = URL ngrok, ต้องตรงกับ Redirect URI `<URL>/auth/callback/` ใน Google/Facebook/LINE (ngrok ฟรีเปลี่ยน URL ทุกครั้งที่รีสตาร์ท ต้องแก้ทั้ง 3 ที่และ `.env` แล้วรีสตาร์ท backend) `next.config.ts` มี `allowedDevOrigins` ของ ngrok, เปิดเว็บผ่าน URL ngrok เท่านั้น (cookie state) แก้ `.env` แล้วต้องรีสตาร์ท backend
- Docker ผ่าน Colima (`colima start` ก่อน) ผู้ใช้ WordPress dev: ID 1 admin (อีเมล `ariyavasp@mindedge.co.th`, อีเมลเดิมสำรองไว้ที่ `~/.jcode/scratch/admin_email_original.txt`), OAuth ปฏิเสธ role administrator/shop_manager โดยตั้งใจ จึงทดสอบด้วยอีเมลอื่น
- ทดสอบจ่ายเงิน: `npm run backend` + `npm run dev` แล้ว `~/.jcode/scratch/cmp/pay-flow.mjs <card|promptpay|mobileBanking|linePay> [paid|failed]` (บัตรทดสอบ 4242 4242 4242 4242)
- `~/.jcode/scratch/chrome-live` เก็บ session ล็อกอินร้านจริงของเจ้าของ ลบเมื่อไม่ใช้
- `prod-sim` (ระบบจำลอง server): Colima profile แยก `colima start --profile prod-sim --cpu 2 --memory 4 --disk 30 --vm-type vz --network-address` VM `192.168.64.2` user `deploy`, registry `rea-registry` พอร์ต 5050 (push `localhost:5050`, sim ดึง `192.168.5.2:5050`), DB `rea_sim` + Redis DB 5, login ปิดเพราะ WP เป็น http `rea-prod` เดิมถูก `compose stop` ไว้ (ไม่ได้ลบ) หลัง `colima start` ต้อง `docker context use colima` เพราะ colima สลับ context เอง, Jenkins อ่านค่าจาก `ci/jenkins/.env` (gitignore) ถ้าสร้าง Jenkins ใหม่ต้อง reload จากดิสก์หนึ่งครั้งเพื่อให้ job ที่ Job DSL สร้างขึ้น

## ค้าง (เรียงตามความสำคัญ)
P. **โปรและคูปองชุดใหม่ (โค้ดเสร็จ รอขึ้นจริง):** branch `feat/promotions-redeem` ยังไม่ push/deploy (1) บน production แก้กฎ ADP เอง: กฎ 23 ต้อง login = yes เหลือของแถม 15X, กฎ 1/2 ใช้ brand, กฎ 16-24 หมวดต้องเป็น `redeem` (2) อัป plugin `rea-auth` 1.10.0 พร้อม backend และหน้าร้านชุดเดียวกัน (3) สั่งซื้อทดสอบบน staging ดูของแถมในออเดอร์ (ยังไม่เคยสั่งจริง) (4) ตรวจข้อความ PDPA เรื่องวันเกิด; กฎใน dev ถูกแก้ สำรองที่ `Headless/wdp_rules-backup-2026-12-29.sql`; Woo ยังให้ Guest ใช้คูปองลูกค้าเก่า 300 ได้; รายละเอียด `docs/requirements/pricing-coupon-plan.md` (ไฟล์ในเครื่อง) และ `scripts/history.py search "โปร"`
00. **Deploy staging:** คู่มือ `ci/DEPLOY-DEV-STACK.md` ลำดับ: เทียบ yml, อัป plugin `rea-auth`, ส่ง `app.env` (คีย์ Omise ใหม่), `app-install`, คัดลอก `nginx.conf` แล้ว reload; หลัง deploy ตรวจ login, OTP, จ่ายเงิน, log `CSP report:`, Redirect URI `https://dev.1577shop.net/auth/callback/`, ล็อก wp-admin
0. **รอทดสอบหลังแก้วันที่ 2026-12-28:** หน้า `/checkout/success/` ลิงก์ที่อยู่เดิมแสดงจังหวัดครบ และตะกร้าไม่ล้างตอน Omise ยัง pending ยังไม่ได้ยืนยันแยก; ยังไม่รัน e2e ของ checkout
0a. **รอทดสอบ:** ลองสแกน QR หมดอายุจริง (overlay 95% ถ้ายังสแกนติดให้ทึบ 100%), สั่งซื้อจริงด้วยที่อยู่ใบเสร็จแยก, สั่งซื้อบัตร (รวม 3DS) และเก็บเงินปลายทางที่ไปหน้า `/checkout/pay/`, ปุ่ม "ชำระเงินต่อ" แสดงป้าย PromptPay เสมอ (ลิงก์ไม่มี `pm`)
0b. **รอดูจริงในเบราว์เซอร์:** motion หน้า payment (hover/entrance/loading ใน `globals.css` keyframes `pay-*`, `loading.tsx` ของ `/checkout/` และ `/checkout/pay/`) ตรวจภาพนิ่งหน้า paid แล้ว ยังไม่ได้ดูสถานะ pending (QR, ring, กล่องสถานะ), หมดอายุ และ `/checkout/` ในเบราว์เซอร์จริง กฎ repo ห้าม `shadow-` และสี hex
0c. **รอทดสอบจริง:** "ชำระเงินต่อ" (ลิงก์มี `resume=1`) พาไป `authorize_url` ของ Omise สำหรับออเดอร์ pending ที่ไม่มี QR (บัตร 3DS, LINE Pay, TrueMoney) backend ส่ง `authorize_url` ใน `/api/omise/confirm` ต้องรีสตาร์ท `npm run backend` ยังไม่ได้ลองกับ Omise จริง (ติดคีย์) ยังตันอยู่: ออเดอร์ pending ที่ไม่เคยมี charge (เช่นตอนคีย์หมดอายุ) หน้า pay ยังขึ้นการ์ด "กำลังตรวจสอบ" เฉยๆ ต้องมี endpoint สร้าง charge ใหม่ให้ออเดอร์เดิม
0d. **รอดูจริง:** `/checkout/` ผู้ล็อกอิน: อีเมลเติมจากที่อยู่ที่บันทึก ไม่มีก็เติมจากอีเมลบัญชี (`getProfile`) และเป็นช่องบังคับ (Guest ยังไม่บังคับ) ตรวจเฉพาะฝั่ง UI ส่วน backend ยังใส่ `<เบอร์>@guest.invalid` ถ้าอีเมลว่าง ยังไม่ได้ทดสอบกับบัญชีจริง
1. **ก่อนเปิด production:**
   - ขออนุมัติสิทธิ์ Email address ของ LINE Login channel (แท็บ OpenID Connect) แล้วทดสอบ LINE ซ้ำ, ตั้ง Facebook app เป็น Live, Google consent screen เป็น In production, เพิ่ม Redirect URI ของโดเมนจริงทั้ง 3 ราย
   - ลำดับ deploy: อัป plugin `rea-auth` 1.9.1 **ทั้งโฟลเดอร์** (`rea-auth.php` + `includes/*.php` ทุกไฟล์; `rea-auth.php` `require_once` ไฟล์ใน `includes/` ถ้าขาดไฟล์เดียวเว็บ fatal ทั้งเว็บ; วาง `includes/` ก่อนแล้วค่อยวาง `rea-auth.php`; บน dev server ไฟล์ในโฟลเดอร์เป็น uid 82 ต้อง `sudo cp` + `chown 82:82`, แล้ว `docker compose restart wordpress`) ก่อน แล้วค่อย deploy หน้าร้าน (plugin ใหม่ใช้กับหน้าร้านเก่าได้ แต่หน้าร้านใหม่กับ plugin เก่าทำให้ลิงก์กลับจาก Woo เด้งหน้าแรก)
   - ตั้ง key จริง Omise, ลงทะเบียน webhook `https://<backend>/api/omise/webhook` (เปิดพอร์ตเฉพาะ path นี้), เปิด gateway `rea_omise`, ทดสอบ webhook จริงด้วย tunnel
   - อัปเดต plugin (มี route account ใหม่ `customers/{id}/orders|addresses|profile` ยังไม่เคยทดสอบกับ WordPress จริง ต้องทดสอบก่อน), อัปเดต plugin เป็น 1.6.0 (ต้องมีโฟลเดอร์ `includes/`) แล้วเช็กหน้าสินค้าที่แบรนด์มี landing จริง, ตั้ง `REA_FRONTEND_URL`, `REA_AUTH_SECRET`, `$_SERVER['HTTPS']` ตาม X-Forwarded-Proto (หลัง Cloudflare, origin รับเฉพาะ Cloudflare)
   - SMTP/อีเมลต้องส่งได้จริง (สมัครสมาชิกและอีเมลยืนยันคำสั่งซื้อ) ตรวจ junk
   - ให้คนหรือโมเดลอื่นตรวจโค้ด login ซ้ำ (บังคับ, `docs/login-security-review.md`) ไฟล์: `rea-auth.php`, `backend/internal/{api/auth*.go,linker,session,wpauth,authprov}`, `src/app/auth/callback/route.ts`, `src/lib/auth/*`
   - ตั้ง shipping zone ของร้านจริง, เปิด gateway bacs/cod ตามต้องการ
2. Omise: ผ่อนชำระ (`omise_installment`), คืนเงิน/ยกเลิกออเดอร์, QR หมดอายุ (ตอนนี้ poll 5 นาทีแล้วแจ้งติดต่อร้าน), ใบกำกับภาษี
3. Checkout: ช่อง "รับข่าวสาร" และ "ที่อยู่ใบเสร็จ" เป็น UI ล้วน, แถบคูปองยังไม่ตรวจภาพเทียบ live, ยังไม่เห็น shipping rate จริงบน UI
4a. **พื้นที่บัญชี (session หน้า):** ยังไม่ได้เทียบ UI กับภาพต้นแบบในเบราว์เซอร์ (แท็บ, ตั๋วคูปอง, ฟอร์ม), หน้ารายละเอียดคำสั่งซื้อ `/account/orders/[id]/` ยังไม่มีภาพต้นแบบ, `pushCollectedCoupon` กลืน error จึงแจ้งเก็บคูปองไม่สำเร็จไม่ได้ (ต้องให้ server action คืนสถานะ), คูปองที่ผูกกับอีเมล/วันเกิดยังไม่ดึง (ต้องเพิ่ม route ใน plugin), เดือนเกิดอ่านอย่างเดียว, ไม่มีเทสต์ UI ของ `CollectButton`/ฟอร์ม, ปุ่ม "ใช้คูปอง" ใน `/account/coupons/` ยังเป็นข้อความเดิม (หน้าแรกใช้ "ใช้")
4b. Login modal: (รหัสผ่านผิดแสดง error ใน modal แล้ว `179f311`; เฟส 1 เอาการบังคับ login ที่ `/checkout/` ออกแล้ว Guest สั่งได้ด้วย OTP) ยังไม่ได้เทียบ modal กับภาพต้นแบบแบบพิกเซลในเบราว์เซอร์จริง
5. เพิ่มเทสต์: บัญชี pending (ยังไม่กดลิงก์ยืนยัน) กับการผูก OAuth อัตโนมัติ (`Lookup`)
6. UI: เทียบ drawer ตะกร้า/login บนมือถือ 360px, dropdown "All Products" + ช่วงราคา (ต้องเพิ่ม `on_sale`/`featured` ใน Go), สินค้า variable ยังไม่รองรับ, ตะกร้าหมดอายุไม่มีข้อความตอนเปิดหน้า
7. e2e: ต้องเขียนใหม่หลายสเปก (หมวด/สินค้า, drawer, cart, checkout) และ `login.spec.ts`, `shell-header.spec.ts` ให้ตรงกับ modal login ใหม่ รันเมื่อเจ้าของสั่ง
8. อื่นๆ: webhook ล้าง cache backend จาก plugin (ตอนนี้รอ ~60 วินาที), ตะกร้าใน Redis (ต้องวัดด้วย k6 ก่อน), rate limit อยู่ในหน่วยความจำ (หลาย instance ต้องย้ายไป Redis)

9. **หน้า `/account/addresses/`:** เพิ่มแคชแล้ว (ดู "ใหม่ 2026-12-18") รอเจ้าของรีสตาร์ท backend แล้ววัด `[rea-timing]` ครั้งที่สองว่าเหลือหลักสิบ ms; ยังไม่ได้ลองกด loading/overlay/skeleton ชุดใหม่ในเบราว์เซอร์จริง (skeleton หน้าอื่น: ตะกร้า หมวด สินค้า อาจมีปัญหา layout ขยับแบบเดียวกับ account), การปรับจำนวนสินค้าในตะกร้ายังเป็น optimistic
10. **CI/CD:** รอ server จริง (host, user `deploy`, SSH key ชุดจริงแยกจาก sim, credential `prod-deploy-ssh` `env-prod` `ghcr-push` `ghcr-pull`, แก้ `targets.prod.host`) แล้วทดสอบด่านอนุมัติ, deploy, แจ้ง LINE ของ prod และ HTTPS/WebSocket/Omise webhook ที่จำลองไม่ได้; merge `dev` เข้า `main` และตัดสินใจ push (เวลานั้นเปลี่ยน `REA_GIT_URL` เป็น GitHub และปิด `JENKINS_EXTRA_JAVA_OPTS`); ยังไม่เคยรัน `rea-e2e`; เลิกใช้ LINE ใน `ci/jenkins/.env` ถ้าจะจัดการใน Jenkins UI อย่างเดียว; Dockerfile web ที่แก้ EACCES อยู่ใน `dev` เท่านั้น
11. **รีวิวหลังซื้อ (B3):** ออกแบบแล้ว 2026-12-25 ยังไม่เริ่มโค้ด อ่าน `docs/requirements/review-flow.md` (รายการงาน T1-T7) รอเจ้าของตกลงรูปแบบ CSV กับโลจิสติกส์ (ขวางเฉพาะ T2)

## ข้อควรรู้
- ธีมร้าน `1577shop` มีระบบยืนยันอีเมลเอง (`wc_email_verified`, ปิด login จนกดลิงก์) และ hook `user_register` ที่ redirect+exit plugin ปิดชั่วคราวตอนสร้างผู้ใช้ ลูกค้าที่สร้างด้วย `wp user create` บน dev จะ login รหัสผ่านไม่ได้
- เจ้าของเลือก (ข): LINE/Facebook สมัครใหม่ด้วยอีเมลไม่ยืนยันได้ พร้อมตัวกัน backdoor (`email_proven`) ถ้าต้องการปิดความเสี่ยงให้ใช้ยืนยันอีเมลก่อน
- ไว้ใจอีเมลเฉพาะ Google redirect URI ที่ต้องลงทะเบียน: `<PUBLIC_URL>/auth/callback/`
- ปุ่ม +/- จำนวนใน drawer เป็นของที่เจ้าของขอเอง เก็บไว้
