# L5: ทบทวนความปลอดภัยของ login

ทำเมื่อ 2026-12-07 โดย Claude (DeepSeek เขียนโค้ดส่วนใหญ่ ผู้ทบทวนคือคนเขียนรอบนี้เอง) **ยังไม่ผ่านการตรวจซ้ำโดยคนหรือโมเดลอื่น ห้ามเปิดจริงจนกว่าจะตรวจ**

## ตามข้อกำหนดในสเปก

| ข้อกำหนด | สถานะ | หลักฐาน |
|---|---|---|
| Next รับ callback แล้วส่งให้ backend ทาง body | ผ่าน | `src/app/auth/callback/route.ts`, backend รับ POST JSON ไม่มี code ใน query ของ backend |
| `state` ใช้ครั้งเดียว หมดอายุ 10 นาที | ผ่าน มีเทสต์ | `session/state_test.go`, `api/auth_test.go` |
| state ผูกกับเบราว์เซอร์ที่เริ่ม (กัน login CSRF) | **เพิ่มรอบ L5** แก้แล้ว ยังไม่มีเทสต์อัตโนมัติ (e2e เดิมครอบคลุมกรณีไม่มี cookie) | cookie `rea_oauth_state` ใน `callback/route.ts` |
| PKCE (S256) และ nonce | ผ่าน Google/LINE ส่งทั้งคู่ Facebook ไม่ใช้ PKCE | `authprov/*_test.go` |
| ตรวจ ID token: signature, iss, aud, exp, nonce | Google ตรวจเอง RS256 (ปฏิเสธ alg อื่น) มีเทสต์ครบ LINE ตรวจผ่าน verify endpoint ของ LINE (เชื่อใจ LINE) | `google_test.go`, `line_test.go` |
| session สุ่ม เก็บเฉพาะ hash ใน Postgres หมดอายุ 30 วัน | ผ่านบน memory มีเทสต์ **`session.PG` ยังไม่ได้ทดสอบกับ Postgres จริง** | `session/*_test.go` |
| logout ลบฝั่งเซิร์ฟเวอร์, ออก session ใหม่ทุกครั้ง | ผ่าน มีเทสต์ | `api/auth_test.go` |
| cookie HttpOnly, SameSite=Lax, Secure บน production | ผ่าน (ตรวจด้วย curl ว่ามี flag ครบ) | `auth-session.ts` |
| เปิด login เมื่อมี DATABASE_URL และ BACKEND_API_KEY | ผ่าน ตรวจใน `main.go` และต้องมี `REA_AUTH_SECRET`, `PUBLIC_URL` และ https ไป WordPress (เพิ่มรอบ L5) | `cmd/server/main.go` ไม่มีเทสต์ |
| redirect หลัง login เฉพาะ path ในเว็บ | ผ่าน ตรวจทั้งสองฝั่ง มีเทสต์ | `SafeRedirect`, `safeRedirect` |
| ไม่คัดลอกชื่อ ที่อยู่ อีเมลมาเก็บถาวร | ผ่าน เก็บแค่ provider, subject, wp_user_id **ข้อยกเว้น:** อีเมลอยู่ในหน่วยความจำของ backend ไม่เกิน 10 นาทีระหว่างรอผู้ใช้ยืนยันรหัสผ่าน (pending) | `linker.Pending` |
| ห้าม log รหัสผ่าน token code cookie อีเมล | ผ่านจากการอ่านโค้ด ไม่มีเทสต์ที่ตรวจ log | ควรให้ผู้ตรวจ grep `slog` ซ้ำ |
| ไม่บอกว่าอีเมลมีในระบบหรือไม่ | ผ่านที่ login/register มีเทสต์เทียบ response | `auth_password_test.go` |

## กฎผูกบัญชี 4 ข้อ

| ข้อ | สถานะ |
|---|---|
| 1 identity เดิม -> login | ผ่าน มีเทสต์ |
| 2 อีเมลยืนยันแล้วจาก Google ตรงลูกค้าเดิม -> ผูก ยกเว้น admin/shop manager | ผ่าน มีเทสต์ (ฝั่ง PHP ตัดสินจาก role และ capability) |
| 3 LINE/Facebook อีเมลตรง -> ต้องใส่รหัสผ่านเดิม ห้ามผูกจากอีเมลอย่างเดียว | ผ่าน มีเทสต์ |
| 4 ไม่ตรงใคร -> สมัครใหม่ | **สมัครอัตโนมัติเฉพาะ Google** LINE/Facebook ที่อีเมลไม่ตรงใคร ได้ข้อความ "ต้องการอีเมล" เพราะยังไม่มีวิธียืนยันอีเมล (ตามสเปกให้หยุดถามเจ้าของ) ดู "รอเจ้าของตัดสินใจ" |

## ช่องโหว่ที่พบและแก้ในรอบนี้
1. **Login CSRF:** state อยู่ฝั่ง backend อย่างเดียว ผู้โจมตีใช้ลิงก์ callback ของบัญชีตัวเองหลอกให้เหยื่อ login เป็นบัญชีผู้โจมตีได้ แก้โดยผูก state กับ cookie ของเบราว์เซอร์
2. **เดารหัสผ่านผ่านเส้นทางผูกบัญชี:** `/api/auth/oauth/link` ไม่มี rate limit ผู้โจมตีตั้งอีเมลในบัญชี LINE ให้เป็นอีเมลเหยื่อแล้วเดารหัสผ่านได้ไม่จำกัด แก้โดยใช้ตัวนับต่อบัญชีและต่อ IP ร่วมกับหน้า login (มีเทสต์)
3. **ส่งรหัสผ่านและ secret ผ่าน http:** backend ปฏิเสธเปิด login ถ้า `WOOCOMMERCE_BASE_URL` ไม่ใช่ https (ยกเว้น localhost)
4. **redirect หลัง callback ผิดโดเมนหลัง proxy:** ใช้ `PUBLIC_URL` เป็นฐาน

## ความเสี่ยงที่ยังเหลือ
- `X-Client-IP` เชื่อถือได้เมื่อ backend เข้าถึงได้จาก Next เท่านั้น และ Next รับทราฟฟิกจาก Cloudflare เท่านั้น ถ้าไม่ใช่ ผู้โจมตีปลอม IP เพื่อเลี่ยง rate limit ต่อ IP ได้ (ตัวนับต่อบัญชียังทำงาน)
- ตัวนับต่อบัญชีทำให้ผู้โจมตีล็อกบัญชีเหยื่อชั่วคราวได้ (15 นาที) เป็นการแลกกับการกันเดารหัสผ่าน
- rate limit, state, pending อยู่ในหน่วยความจำของ instance เดียว ถ้ารันหลาย instance ต้องย้ายไป Redis
- ผู้ให้บริการ (Google/LINE/Facebook) ทดสอบกับ server จำลองเท่านั้น ไม่เคยเรียกจริง
- plugin PHP ยังไม่ได้ `php -l` และไม่เคยรันบน WordPress จริง
- ไม่มีตัวป้องกัน brute force ที่ชั้น WordPress เอง (เรียก `wp_authenticate` ปกติ) ถ้ามี plugin จำกัดการล็อกอินอยู่แล้วอาจเห็นการล็อกจาก IP ของ backend ทั้งหมด
- ไม่มีเทสต์: `session.PG`, `linker.PG`, migration 0002, การต่อสายใน `main.go`, cookie ผูก state ใน callback (มีแค่ e2e เดิม), หน้า `/login/link/`, `/register/`

## รอเจ้าของตัดสินใจ
- LINE/Facebook สมัครสมาชิกใหม่ตอนนี้ไม่ได้ ถ้าต้องการ ต้องมีวิธียืนยันอีเมล (เช่นส่งลิงก์ยืนยัน) ซึ่งยังไม่มีในระบบ
- เปิดใช้จริงหลังให้คนหรือโมเดลอื่นตรวจ โดยเฉพาะ `google.go`, `linker.go`, `auth.go`, `auth_password.go`, `rea-auth.php`

## อัปเดต 2026-12-09: LINE/Facebook สมัครใหม่ได้ (เจ้าของเลือก ข)
- `linker.WithUnverifiedSignup("line","facebook")`: สมัครบัญชีใหม่ได้เมื่ออีเมลไม่ตรงใคร ส่วนอีเมลที่ตรงลูกค้าเดิมยังต้องใส่รหัสผ่าน (กฎข้อ 3 ไม่เปลี่ยน)
- เพิ่มตัวกัน pre-account takeover: Google ไม่ผูกอัตโนมัติกับลูกค้าที่มี identity จาก LINE/Facebook (`Identities.HasAnyProvider`) ต้องใส่รหัสผ่าน
- มีเทสต์ใน `linker_test.go` `HasAnyProvider` ฝั่ง Postgres ยังไม่ได้ทดสอบกับ Postgres จริง
- ความเสี่ยงที่ยังเหลือ: ผู้โจมตีสร้างบัญชีด้วยอีเมลเหยื่อก่อนได้ (เหยื่อต้องใช้ลืมรหัสผ่าน) ผู้ตรวจซ้ำควรดูจุดนี้
