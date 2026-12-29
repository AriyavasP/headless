# rea-auth

Plugin WordPress ให้ backend (Go) เรียกเพื่อ login/สมัคร/ค้นหาลูกค้า ผ่าน `/wp-json/rea/v1`

## เวอร์ชัน 1.10.0
- `includes/promotions.php`: บังคับกฎแลกซื้อใน Store API (SKU ละ 1 ชิ้น, ยอดสินค้าอื่นถึงเกณฑ์) และส่งข้อมูลโปรใน `extensions.rea` โดยอ่านจากกฎของ Advanced Dynamic Pricing
- `includes/cart-identity.php`: Store API รู้จักสมาชิกเมื่อ backend ส่ง `X-REA-Secret` กับ `X-REA-Customer` มาพร้อม `Cart-Token` แบบ guest (ไม่แตะตะกร้าที่สมาชิกบันทึกไว้บนเว็บ, ไม่ใช้กับ admin/shop manager)
- `includes/member-coupons.php`: `GET /customers/{id}/coupons` และ `POST /customers/{id}/coupons/claim` (`type`: `newuser` หรือ `birthday`) ใช้ user meta และรหัสคูปองชุดเดียวกับธีม
- `GET /coupons` ค้นจากคูปองที่ยังใช้ได้ (เดิมดูแค่ 50 ใบล่าสุด)
- **ตอน deploy ต้องอัปโฟลเดอร์ `includes/` ไปด้วย** และ deploy plugin, backend, หน้าร้าน ชุดเดียวกัน

## เวอร์ชัน 1.9.1
- ลิงก์กลับหลังจ่าย (`woocommerce_get_return_url`) ของคำสั่งซื้อ Omise มี `key=<order_key>` ด้วย เพราะหน้า `/checkout/success/` ของหน้าร้านตรวจคำสั่งซื้อกับ backend ก่อนแสดงผล ลิงก์ที่ไม่มี `key` จะถูกส่งกลับหน้าแรก
- **ลำดับ deploy: อัป plugin ตัวนี้ก่อน แล้วค่อย deploy หน้าร้าน** plugin ใหม่ใช้กับหน้าร้านเก่าได้ (หน้าเก่าข้าม `key`) แต่หน้าร้านใหม่กับ plugin เก่าจะทำให้ลิงก์จาก WooCommerce เด้งไปหน้าแรก เปลี่ยนเฉพาะไฟล์ `rea-auth.php` (ไม่ต้องอัป `includes/`)

## เวอร์ชัน 1.9.0
- เพิ่ม popup ประกาศหน้าแรก ตั้งค่าที่ WooCommerce > Settings > General หมวด "Popup banner": เปิด/ปิด, เลือกภาพจากคลังสื่อ, คำอธิบายภาพ (alt), ลิงก์ปลายทาง (ต้องเป็น path ของหน้าร้าน เช่น `/products/` ค่าอื่นถูกแทนด้วย `/products/`) ค่าไปอยู่ใน `GET /settings` คีย์ `popup` (`null` เมื่อปิดหรือไม่มีภาพ) เปลี่ยนภาพแล้วลูกค้าที่เคยปิดของเก่าจะเห็นของใหม่ โค้ดอยู่ใน `includes/popup.php`
- **ตอน deploy ต้องอัปโฟลเดอร์ `includes/` ไปด้วย**

## เวอร์ชัน 1.6.0
- Store API ของสินค้าตัวเดียว (`products?slug=x` และ `products/{id}`) คืน `description` เป็น landing ของแบรนด์ (term meta `product_single_landing` ของ `product_brand` ตัวแรก, render ด้วย `do_shortcode`) เหมือนที่ธีมทำ รายการสินค้าไม่ถูกแตะ ถ้า render ไม่ได้ใช้ description เดิม โค้ดอยู่ใน `includes/landing-description.php`
- **ตอน deploy ต้องอัปโฟลเดอร์ `includes/` ไปด้วย** ไม่งั้น `require_once` จะ fatal error

## เวอร์ชัน 1.5.0
- เพิ่ม self signup แบบ email-first: `POST /signup` รับเฉพาะอีเมลและส่งลิงก์ให้ลูกค้าตั้งรหัสผ่านเอง โดยตอบ `{status:sent}` เสมอเมื่ออีเมลถูกต้อง เพื่อไม่เปิดเผยว่ามีบัญชีอยู่แล้วหรือไม่
- เพิ่ม `POST /signup/complete` รับ `id`, `token`, `password` เพื่อยืนยันลิงก์และตั้งรหัสผ่าน ลิงก์มีอายุ 24 ชั่วโมง ใช้ได้ครั้งเดียว และจำกัดความพยายามยืนยันโทเค็นผิด 10 ครั้งต่อ 15 นาที
- ลิงก์ชี้ไป `<REA_FRONTEND_URL>/register/verify/?id=<id>&token=<token>` ถ้าไม่ตั้ง `REA_FRONTEND_URL` หรือค่าไม่ถูกต้องจะไม่ส่งเมล
- กันส่งลิงก์ซ้ำต่ออีเมล 60 วินาที และไม่ส่งให้ admin/shop manager หรือบัญชีที่ใช้งานได้อยู่แล้ว

## เวอร์ชัน 1.4.1
- แก้ `POST /register` ให้พัก hook `user_register` ของธีม 1577shop ที่ redirect และ `exit` ระหว่างสร้างลูกค้า แล้วคืน hook หลังสร้างเสร็จ เพื่อให้ backend ได้รับ JSON แทน HTTP 302
- รองรับ `email_verified` เป็น boolean เมื่อเป็น `true` จะตั้ง user meta `wc_email_verified` เป็น `1`

## ติดตั้ง (เจ้าของทำเอง)
1. คัดลอกโฟลเดอร์นี้ไป `wp-content/plugins/rea-auth/` แล้วเปิดใช้งาน
2. สร้างค่าสุ่มยาว เช่น `openssl rand -hex 32`
3. ใส่ใน `wp-config.php`: `define( 'REA_AUTH_SECRET', '<ค่าสุ่ม>' );`
4. ใส่ค่าเดียวกันใน `.env` ของ backend (อย่าส่งให้ AI)
5. production ต้องใช้ HTTPS ไม่เช่นนั้นถูกปฏิเสธ
   - หลัง Cloudflare/reverse proxy ที่คุยกับ WordPress ด้วย http ให้ใส่ใน `wp-config.php` ก่อนบรรทัด `require_once ABSPATH . 'wp-settings.php';`:
     `if ( isset( $_SERVER['HTTP_X_FORWARDED_PROTO'] ) && 'https' === $_SERVER['HTTP_X_FORWARDED_PROTO'] ) { $_SERVER['HTTPS'] = 'on'; }`
     ไม่งั้น `is_ssl()` เป็นเท็จและทุก request ถูกตอบ 403 (login ล่มทั้งหมด)

ไม่ตั้ง secret = ปฏิเสธทุก request (403) ทุก request ต้องมี header `X-REA-Secret`

## Endpoint
| endpoint | body | ตอบ |
|---|---|---|
| POST /login | email, password | id, display_name (401 invalid_credentials) |
| POST /register | email, password, email_verified (boolean, ไม่บังคับ) | id, display_name (400 register_failed) |
| POST /signup | email | `{status:"sent"}` เมื่ออีเมลถูกต้อง ไม่ว่าจะมีบัญชีหรือส่งเมลสำเร็จหรือไม่ (400 register_failed) |
| POST /signup/complete | id (int), token, password | id, display_name (400 invalid_request หรือ invalid_token) |
| POST /lookup | email | id หรือ null, auto_link_allowed |
| GET /coupons | | `{items:[{id,code,name,discountType,amount,minSpend,expiresAt}]}` คูปองที่ไม่หมดอายุ ไม่ผูกอีเมล ไม่ใช้ครบ (รวมรหัสคูปอง เพราะหน้าร้านจริงแสดงรหัสให้ทุกคนอยู่แล้ว) **เปิดสาธารณะ ไม่ต้องใช้ secret** (route อื่นต้องใช้) |
| GET /users/{id} | | display_name (404 ถ้าไม่พบหรือเป็น admin/shop manager) |

## สถานะการทดสอบ
- `php -l` ผ่าน (docker `php:8.2-cli`, 2026-12-08)
- `GET /coupons` ทดสอบกับ WordPress dev จริงแล้ว (คูปองปกติ, หมดอายุ, ผูกอีเมล, ไม่มีวันหมดอายุ) และผ่าน backend Go
- route `/login` `/register` `/lookup` `/users/{id}` **ยังไม่ได้ทดสอบกับ WordPress จริง** ต้องทดสอบก่อนเปิดระบบ login

## Omise และหน้าสำเร็จของ storefront
หลังชำระเงินนอกไซต์หรือ 3-D Secure ปลั๊กอิน Omise จะพาลูกค้าผ่าน WordPress แล้วไปหน้า order-received ของ WooCommerce หากต้องการให้ไปหน้าสำเร็จของ headless storefront ให้กำหนด origin ของ storefront ใน `wp-config.php`:

```php
define( 'REA_FRONTEND_URL', 'https://example.com' );
```

- `woocommerce_get_return_url` ส่งคำสั่งซื้อ Omise ไป `<storefront>/checkout/success/?order=<id>&key=<order_key>&pm=<method>` ยกเว้น PromptPay
- `woocommerce_get_checkout_order_received_url` ใช้ callback เดียวกัน เพื่อรองรับ URL ที่ Omise เรียกจริง
- `woocommerce_get_checkout_url` ส่ง checkout ไป `<storefront>/checkout/` เมื่อ request เป็น `?wc-api=omise_callback` เพื่อให้การชำระเงินที่ไม่สำเร็จกลับไปหน้า checkout ของ storefront
- PromptPay (`omise_promptpay`) ยังใช้หน้า thank-you ของ WooCommerce เพราะต้องแสดง QR code ซึ่ง storefront ยังแสดงไม่ได้
- มีผลเฉพาะ payment method ที่ขึ้นต้นด้วย `omise` ถ้าไม่กำหนด `REA_FRONTEND_URL` หรือค่าไม่ถูกต้อง พฤติกรรมเดิมไม่เปลี่ยน

## Omise ผ่าน Store API (rea_omise)
- gateway `rea_omise` เป็น placeholder ให้ WooCommerce Store API สร้าง order สถานะ `pending` เท่านั้น และใช้ได้เฉพาะ request ที่มี path `/wc/store/` จึงไม่แสดงบนหน้าร้านหรือ checkout เดิม
- flow นี้ backend Go สร้าง charge กับ Omise เอง ไม่ใช้ปลั๊กอิน Omise เดิม โดย WooCommerce ยังเป็นแหล่งข้อมูล order
- `GET /wp-json/rea/v1/orders/{id}?order_key=...` อ่าน id, number, status, payment_method, currency, total_minor และ charge_id
- `POST /wp-json/rea/v1/orders/{id}/payment` รับ `order_key`, `outcome` (`pending`, `paid`, `failed`), `charge_id` (ไม่บังคับ) และ `amount_minor` (จำนวนเต็มหน่วยย่อย บังคับเมื่อ `paid`)
- ทั้งสอง route ใช้ header `X-REA-Secret` และค่า `REA_AUTH_SECRET` เดิม ไม่ต้องตั้ง secret ใหม่

## ประกาศถึงลูกค้า (wp-admin > Backoffice > ประกาศ)

- ใช้ได้เฉพาะผู้ใช้ที่มีสิทธิ์ `manage_woocommerce` ที่เมนู "Backoffice > ประกาศ" ใน wp-admin (เมนูหลัก Backoffice อยู่ใน `includes/backoffice.php` เมนูย่อยอื่นเพิ่มด้วย `add_submenu_page( 'rea-backoffice', ... )`)
- ต้องตั้งค่า `REA_BACKEND_URL` และ `REA_AUTH_SECRET` ใน `wp-config.php` ก่อน จึงจะแสดงฟอร์มส่งประกาศ
- ฟิลด์ที่กรอก: ชนิดประกาศ (แคมเปญหรือระบบ), ผู้รับ 3 แบบ คือ `ลูกค้าทุกคน`, `ลูกค้าตามกลุ่ม` และ `ลูกค้าเฉพาะราย` (พร้อม WordPress user ID), หัวข้อ, เนื้อหา, ลิงก์ภายในร้าน (`href`), รหัสคูปอง (เฉพาะชนิดคูปอง), ระดับความสำคัญ (เฉพาะประกาศระบบ), เวลาหมดอายุ (สำหรับแคมเปญ) และปุ่มส่งประกาศ
- `ลูกค้าทุกคน` หมายถึงลูกค้าที่ backend ของหน้าร้านรู้จักอยู่แล้ว (เคย login อย่างน้อยหนึ่งครั้งหรือมี notification อยู่แล้ว) และสำหรับประกาศแคมเปญจะมีคำเตือนว่าส่งถึงทุกคนโดยไม่กรองความยินยอม
- `ลูกค้าตามกลุ่ม` คำนวณจากผู้ใช้ที่มี role `customer` แล้วกรองด้วยตัวเลือกต่อไปนี้
  - ความยินยอมรับการตลาด: ใช้เฉพาะประกาศแคมเปญ (`campaign_new`, `campaign_ending`, `coupon`) โดยดูคำตอบ `_rea_marketing_opt_in` จากคำสั่งซื้อล่าสุดของลูกค้า (เรียงตาม `date_created_gmt` และ id) ถ้าล่าสุดเป็น `yes` จึงถือว่ายินยอม ถ้ามี `no` ใหม่กว่าจะถูกยกเลิก ประกาศระบบ `system_*` ไม่กรองความยินยอม
  - ประวัติการสั่งซื้อ: `เคยสั่งซื้อแล้ว` นับจากคำสั่งซื้อประเภท `shop_order` สถานะ `wc-processing`, `wc-completed`, `wc-on-hold` (รองรับทั้ง HPOS และ legacy), `ยังไม่เคยสั่งซื้อ` คือลูกค้าที่ไม่มีคำสั่งซื้อในสถานะเหล่านี้ และ `สั่งซื้อภายในช่วงเวลาที่กำหนด` ใช้ช่วง 1 ถึง 365 วันย้อนหลังตามเวลา UTC
  - ปุ่ม "นับจำนวนผู้รับ" เรียก AJAX เพื่อดูจำนวนผู้รับก่อนส่ง
- กลุ่มผู้รับถูกจำกัดไว้ที่ 100,000 คนแรก (ถ้าเกินจะมีแจ้งเตือน) และส่งไปยัง backend เป็นชุดละ 2,000 id โดยใช้ endpoint เดียวกันในรูปแบบ `audience: "users"` พร้อม `user_ids`
- แต่ละชุดใช้ idempotency key ต่อท้ายด้วย `-<ลำดับชุด>` และถ้าส่งบางชุดล้มเหลว ระบบจะพากลับฟอร์มพร้อม `retry_key` เดิมเพื่อให้กดส่งซ้ำได้อย่างปลอดภัย ผู้ที่ได้รับแล้วจะไม่ได้รับซ้ำ และจะแสดงยอดที่ส่งได้ก่อนเกิดข้อผิดพลาด
- การกดส่งซ้ำจากฟอร์มเดิมจะไม่ถูกส่งซ้ำ ถ้า backend ตอบว่าสร้างประกาศนี้ไปแล้ว
- ไม่มีการตั้งเวลาส่งล่วงหน้าและไม่สามารถแก้ไขประกาศหลังจากส่งแล้ว

## รายงานรายเดือน (wp-admin > Backoffice > รายงานรายเดือน)

- แสดงกราฟจำนวนข้อความที่ส่ง 12 เดือนล่าสุด ตารางสรุปรายเดือน และรายละเอียดรายชนิดประกาศของเดือนที่เลือก (คลิกแท่งกราฟหรือชื่อเดือน)
- เก็บสถิติสะสมในตัวเลือก `rea_announcement_monthly` (ไม่ถูกตัดที่ 30 รายการเหมือนบันทึกประกาศล่าสุด) เริ่มนับจากประกาศที่อยู่ในบันทึกตอนเปิดรายงานครั้งแรก แล้วบวกเพิ่มทุกครั้งที่ส่ง โค้ดอยู่ใน `includes/backoffice-monthly.php`
