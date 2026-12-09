# rea-auth

Plugin WordPress ให้ backend (Go) เรียกเพื่อ login/สมัคร/ค้นหาลูกค้า ผ่าน `/wp-json/rea/v1`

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
| POST /register | email, password | id, display_name (400 register_failed) |
| POST /lookup | email | id หรือ null, auto_link_allowed |
| GET /coupons | | `{items:[{id,code,name,discountType,amount,minSpend,expiresAt}]}` คูปองที่ไม่หมดอายุ ไม่ผูกอีเมล ไม่ใช้ครบ (รวมรหัสคูปอง เพราะหน้าร้านจริงแสดงรหัสให้ทุกคนอยู่แล้ว) **เปิดสาธารณะ ไม่ต้องใช้ secret** (route อื่นต้องใช้) |
| GET /users/{id} | | display_name (404 ถ้าไม่พบหรือเป็น admin/shop manager) |

## สถานะการทดสอบ
- `php -l` ผ่าน (docker `php:8.2-cli`, 2026-12-08)
- `GET /coupons` ทดสอบกับ WordPress dev จริงแล้ว (คูปองปกติ, หมดอายุ, ผูกอีเมล, ไม่มีวันหมดอายุ) และผ่าน backend Go
- route `/login` `/register` `/lookup` `/users/{id}` **ยังไม่ได้ทดสอบกับ WordPress จริง** ต้องทดสอบก่อนเปิดระบบ login
