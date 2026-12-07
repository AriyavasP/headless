# rea-auth

Plugin WordPress ให้ backend (Go) เรียกเพื่อ login/สมัคร/ค้นหาลูกค้า ผ่าน `/wp-json/rea/v1`

## ติดตั้ง (เจ้าของทำเอง)
1. คัดลอกโฟลเดอร์นี้ไป `wp-content/plugins/rea-auth/` แล้วเปิดใช้งาน
2. สร้างค่าสุ่มยาว เช่น `openssl rand -hex 32`
3. ใส่ใน `wp-config.php`: `define( 'REA_AUTH_SECRET', '<ค่าสุ่ม>' );`
4. ใส่ค่าเดียวกันใน `.env` ของ backend (อย่าส่งให้ AI)
5. production ต้องใช้ HTTPS ไม่เช่นนั้นถูกปฏิเสธ

ไม่ตั้ง secret = ปฏิเสธทุก request (403) ทุก request ต้องมี header `X-REA-Secret`

## Endpoint
| endpoint | body | ตอบ |
|---|---|---|
| POST /login | email, password | id, display_name (401 invalid_credentials) |
| POST /register | email, password | id, display_name (400 register_failed) |
| POST /lookup | email | id หรือ null, auto_link_allowed |
| GET /users/{id} | | display_name (404 ถ้าไม่พบหรือเป็น admin/shop manager) |

## สถานะการทดสอบ
**ยังไม่ได้ทดสอบกับ WordPress จริง และยังไม่ได้รัน `php -l`** (เครื่องนี้ไม่มี PHP) ต้องรัน `php -l rea-auth.php` และทดสอบบน WordPress จริงก่อนใช้
