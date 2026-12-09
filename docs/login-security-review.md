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

## อัปเดต 2026-12-09 (ทบทวนรอบสอง ตามคำสั่งว่าห้ามพลาด)
ตรวจโดย Claude (อ่านโค้ดเอง) และ `deepseek-v4-pro:0813-cloud` (ตรวจอิสระ ผลอยู่ใน `~/.jcode/scratch/review-pro.md`) ผู้เขียนแก้คือ `ergo:cloud` ทั้งหมดผ่าน `go vet`, `go test ./...`, `php -l` (7.4 และ 8.3) และเทสต์ Postgres จริง

**แก้แล้ว**
| เรื่อง | ระดับ | วิธีแก้ |
|---|---|---|
| backdoor ถาวรจาก (ข): ผู้โจมตีสมัครด้วยอีเมลเหยื่อผ่าน LINE/Facebook แล้วยังเข้าบัญชีได้หลังเหยื่อพิสูจน์อีเมลหรือรีเซ็ตรหัสผ่าน | สูง | migration `0005` คอลัมน์ `email_proven` identity ที่สมัครด้วยอีเมลไม่ยืนยันเป็น false, `Linker.ProveOwnership` ลบ identity เหล่านั้นและ session ของ user (ลบ session ก่อน เพื่อให้ลองซ้ำได้ถ้าล้ม) เมื่อ Google ยืนยันอีเมลแล้วผูก, `LinkWithPassword` สำเร็จ หรือ `/api/auth/login` ด้วยรหัสผ่านสำเร็จ ถ้าลบไม่ได้จะไม่ให้ login (fail closed) |
| session ของ user ที่กลายเป็น admin/shop manager | กลาง | `/oauth/callback` และ `/oauth/link` เรียก `WP.User` ก่อนสร้าง session (plugin ตอบ 404 ให้ผู้ใช้สิทธิ์สูง) |
| PHP `/login`: user_login ที่หน้าตาเหมือนอีเมลคนอื่น | กลาง | ปฏิเสธถ้า `user_email` ที่ได้ไม่ตรงกับอีเมลที่ส่งมา |
| Facebook ส่ง `client_secret` และ `code` ใน query string | กลาง | เปลี่ยนเป็น POST form body |
| ไม่เคยทดสอบ `session.PG`, `linker.PG` กับ Postgres จริง | กลาง | เทสต์ผ่านฐานชั่วคราวในคอนเทนเนอร์ dev (`REA_TEST_DATABASE_URL`, ข้ามเองถ้าไม่ตั้ง, ลบฐานหลังจบ) |
| `php -l` ไม่เคยรัน | กลาง | รันผ่าน docker `php:7.4-cli` และ `php:8.3-cli` ผ่านทั้งคู่ |

**ผลตรวจอิสระที่ไม่รับ (เหตุผล)**
- "backend ไม่ตรวจ API key": ไม่จริง middleware `Server.auth` ครอบทุกเส้นทางยกเว้น `/healthz`, `/readyz` และ login เปิดได้ก็ต่อเมื่อ `BACKEND_API_KEY` ไม่ว่าง
- "สมัครซ้ำเดา race ทำให้เกิด user ซ้ำ": WordPress ตรวจอีเมลซ้ำใน `wp_insert_user` คนที่แพ้ race ได้ 502 ไม่เกิดบัญชีซ้ำ

**ความเสี่ยงที่ยอมรับ/ยังเหลือ (ต้องให้เจ้าของรับทราบ)**
1. ผู้โจมตียังสมัครบัญชีด้วยอีเมลเหยื่อผ่าน LINE/Facebook ได้ก่อน และใช้บัญชีว่างนั้นจนกว่าเจ้าของอีเมลจะพิสูจน์ตัว (WooCommerce 11.3.1 ไม่เชื่อมออเดอร์เก่าของแขกจนกว่าจะยืนยันอีเมล ตรวจในโค้ดเครื่องนี้แล้ว **ต้องยืนยันกับ production**) วิธีปิดจริงคือ (ก) ส่งลิงก์ยืนยันอีเมล
2. `/api/auth/register` บอกได้ว่าอีเมลมีบัญชีแล้ว (ตอบ 400) จำกัด 5 ครั้ง/ชม./IP ปิดได้เมื่อมีอีเมลยืนยัน
3. LINE/Facebook ที่อีเมลตรงลูกค้าเดิม เปิดเผยว่าอีเมลนั้นมีบัญชี (ผู้โจมตีตั้งอีเมลใน LINE เองได้)
4. ตัวนับต่อบัญชีทำให้ล็อกบัญชีเหยื่อได้ 15 นาที (แลกกับกันเดารหัสผ่าน)
5. rate limit ต่อ IP เชื่อ `X-Client-IP` ที่มาจาก Cloudflare (`cf-connecting-ip`) เท่านั้น ถ้า origin เปิดรับทราฟฟิกตรงได้ ต้องปิด (firewall ให้รับจาก Cloudflare เท่านั้น) ไม่งั้นปลอม IP ได้ ตัวนับต่อบัญชียังทำงาน
6. state, pending, rate limit อยู่ในหน่วยความจำของ instance เดียว (ห้ามรันหลาย instance)
7. session ไม่ถูกเพิกถอนเมื่อเปลี่ยนรหัสผ่านใน WordPress เอง (หมดอายุ 30 วัน)
8. Facebook สมัครด้วยเบอร์โทรไม่ส่งอีเมล จะ login ไม่ได้ ("ต้องการอีเมล")
9. ผู้ให้บริการทั้งสามยังไม่เคยเรียกของจริง และ plugin PHP ยังไม่เคยรันบน WordPress จริงในรอบนี้ (ผ่านแค่ `php -l`)
