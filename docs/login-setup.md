# ตั้งค่า login ด้วย Google, LINE, Facebook

โค้ดฝั่งเว็บและ backend เสร็จแล้ว (ดู `TASKS-cart-login.md` ส่วน B และ `docs/login-security-review.md`)
เหลือการสมัคร app กับผู้ให้บริการและใส่ค่าลงใน `.env` ซึ่งต้องทำโดยเจ้าของ ห้ามส่งค่าลับให้ AI

## Redirect URI (ใช้ตัวเดียวกันทั้ง 3 ราย)

```
{PUBLIC_URL}/auth/callback/
```

ตัวอย่าง production: `https://www.1577shop.co.th/auth/callback/` (มี `/` ท้าย)
ตัวอย่างเครื่องตัวเอง: `http://localhost:3000/auth/callback/`

ตั้ง `PUBLIC_URL` ใน `.env` เป็น origin ของเว็บ (ไม่มี path)

## ค่าที่ต้องใส่ใน `.env`

| ตัวแปร | ที่มา |
|---|---|
| `REA_AUTH_SECRET` | ค่าสุ่มยาว ใช้ค่าเดียวกับใน `wp-config.php` ของ WordPress (plugin `rea-auth`) |
| `PUBLIC_URL` | origin ของเว็บ |
| `DATABASE_URL`, `BACKEND_API_KEY` | login เปิดเมื่อมีสองตัวนี้ |
| `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` | Google Cloud Console > APIs & Services > Credentials > OAuth client ID (Web application) ใส่ Redirect URI ข้างบนใน "Authorized redirect URIs" |
| `LINE_CHANNEL_ID`, `LINE_CHANNEL_SECRET` | LINE Developers > Provider > LINE Login channel ใส่ Redirect URI ใน "Callback URL" และขอสิทธิ์ Email address (ต้องส่งคำขอและอัปโหลดภาพนโยบายความเป็นส่วนตัว) |
| `FACEBOOK_APP_ID`, `FACEBOOK_APP_SECRET` | Meta for Developers > Create app > Facebook Login > ใส่ Redirect URI ใน "Valid OAuth Redirect URIs" สิทธิ์ `email` ใช้ได้เลยในโหมด development กับผู้ทดสอบ แต่ production ต้องเปิดโหมด Live |
| `FACEBOOK_GRAPH_VERSION` | ไม่ใส่ก็ได้ (ค่าเริ่มต้น v26.0) |

ปุ่มของผู้ให้บริการที่ไม่ได้ใส่ค่าจะถูกซ่อนในหน้า `/login/` เอง จึงเปิดทีละรายได้

## ลำดับที่แนะนำ

1. Google ก่อน (ง่ายที่สุด และเป็นรายเดียวที่ระบบไว้ใจอีเมล จึงสมัครสมาชิกใหม่ได้เลย)
2. LINE
3. Facebook (ต้องผ่านโหมด Live ก่อนคนทั่วไปใช้ได้)
4. ตรวจทีละราย: login ครั้งแรก, login ซ้ำ, กดยกเลิกที่หน้าผู้ให้บริการ, บัญชีที่ไม่ให้อีเมล

## ที่ยังไม่ได้ทำและต้องตัดสินใจ

- ตัดสินใจแล้ว (2026-12-09, ตัวเลือก ข): LINE/Facebook สมัครสมาชิกใหม่ได้ด้วยอีเมลที่ผู้ให้บริการส่งมา โดยไม่ต้องยืนยัน ถ้าอีเมลตรงลูกค้าเดิม ยังต้องใส่รหัสผ่านเดิมก่อนผูก
  และกัน pre-account takeover: ถ้าลูกค้าคนนั้นมีบัญชีที่ผูกกับ LINE/Facebook แล้ว Google จะไม่ผูกอัตโนมัติ ต้องใส่รหัสผ่านแทน
  ข้อแลก: คนที่ตั้งอีเมลเหยื่อใน LINE/Facebook จะสร้างบัญชีด้วยอีเมลนั้นก่อนเจ้าของอีเมลได้ (เจ้าของอีเมลตัวจริงล็อกอินเข้าบัญชีนั้นไม่ได้นอกจากกดลืมรหัสผ่าน)
- ให้คนหรือโมเดลอื่นตรวจโค้ด login ซ้ำก่อนเปิดจริง
- ผู้ให้บริการทั้งสามทดสอบกับ server จำลองเท่านั้น ยังไม่เคยเรียกของจริง
- plugin `rea-auth` ฝั่ง PHP ต้องติดตั้งและตั้ง secret โดยเจ้าของ
