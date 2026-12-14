# สถานะโครงการเทียบแผน 15 สัปดาห์ (14 ธ.ค. 2569 - 26 มี.ค. 2570)

ตรวจเมื่อ 2026-12-14 เทียบรายงาน "รายงานสรุปงานย่อยโครงการ แยก Woo และ Headless" (37 task) กับ `PROGRESS.md`, git log และการค้นโค้ด
หมายเหตุ: ไม่ได้รันเทสต์ในรอบนี้ สถานะอ้างจากเอกสารและโค้ด

สัญลักษณ์: ✅ เสร็จ | ⚠️ ทำบางส่วนหรือยังไม่ยืนยัน | ❌ ยังไม่ทำ | ❓ ไม่พบหลักฐาน

## สรุปภาพรวม

| ช่วง | สัปดาห์ | สถานะ |
|---|---|---|
| 1 สำรวจและทดสอบ | 1-3 | ส่วนใหญ่ทำแล้วบน dev ขาดของที่ต้องรอเจ้าของระบบ (key จริง, staging, mapping URL) |
| 2 พัฒนาและเก็บดีไซน์ | 4-10 | ส่วนใหญ่เสร็จ ขาด GTM, sitemap/structured data, mobile |
| 3 Integrate | 11-12 | เชื่อม Woo จริงบน dev แล้ว ขาด UAT เต็มรูปแบบ ใบกำกับภาษี |
| 4 ทดสอบและทดลอง | 13-14 | ยังไม่เริ่ม |
| 5 Go-live | 15 | ยังไม่เริ่ม |

## ช่วง 1 (ฝั่ง Woo 6, Headless 4)

| งาน | สถานะ | หมายเหตุ |
|---|---|---|
| ส่ง WooCommerce API keys 2 ชุด | ⚠️ | ใช้งานบน dev แล้ว ยังไม่เห็นหลักฐาน key ของร้านจริง |
| ส่ง Omise test keys | ✅ | ใช้ sandbox จริงอยู่ |
| ทดสอบ Omise ผ่าน Store API | ⚠️ | บัตร, PromptPay, mobile banking, LINE Pay ผ่าน (ผ่าน Go backend) ยังไม่เห็น Atome, Google Pay |
| ยืนยันขอบเขตข้อมูลที่ต้องอ่าน | ✅ | ใช้งานจริงใน backend |
| ตรวจโครงสร้างคูปอง "เก็บโค้ด" | ⚠️ | คูปองจาก Woo ใช้ได้ แต่ "เก็บคูปอง" เก็บแค่ localStorage |
| ชุดข้อมูลทดสอบบน staging | ⚠️ | มีบน dev (ออเดอร์ #109-150) ไม่พบ staging |
| Design system / component inventory | ✅ | `docs/design`, `docs/impact` |
| Scaffolding Next.js + CI/CD + staging | ⚠️ | Next.js มีแล้ว ไม่พบ CI/CD และ staging |
| ต้นแบบ Home + สินค้า (mock) | ✅ | ข้ามไปทำจริงแล้ว |
| Mapping URL เดิมกับหน้าใหม่ | ❌ | ไม่พบ เป็นฐานของ 301 |

## ช่วง 2 (Headless 10, Woo 3)

| งาน | สถานะ | หมายเหตุ |
|---|---|---|
| Layout ทั่วไป | ⚠️ | header, footer, cart drawer เสร็จ ไม่พบ mega menu, cookie banner (ไม่ได้ตรวจ announcement bar) |
| หน้า Home 10 sections | ⚠️ | มีหน้าแล้ว ยังไม่ได้ตรวจว่าครบ 10 |
| หน้ารายการสินค้า, หมวด, แบรนด์, โปรโมชัน | ⚠️ | หมวด/ค้นหาเสร็จ ยังไม่มีตัวกรองช่วงราคา |
| หน้าสินค้า | ⚠️ | เสร็จ สินค้า variable ยังไม่รองรับ |
| กลไกการขาย | ⚠️ | ตะกร้า optimistic, คูปอง, wishlist, ค้นหา เสร็จ ขาด countdown, bundle/tiered (ไม่ได้ตรวจ) |
| Checkout + Omise | ⚠️ | เสร็จ ขาดผ่อนชำระ, คืนเงิน, QR หมดอายุ, Atome, Google Pay |
| บัญชี / สมัคร / social login | ✅ | Google, Facebook ใช้ได้ LINE รออนุมัติสิทธิ์อีเมล |
| Analytics GTM dataLayer | ❌ | ไม่พบในโค้ด |
| SEO on-page | ⚠️ | มี metadata ไม่มี sitemap, structured data |
| Responsive / mobile | ⚠️ | ยังไม่ได้เทียบที่ 360px |
| Woo: ดูแลข้อมูลทดสอบ | ⚠️ | มีบน dev |
| Woo: ยืนยัน endpoint จริง | ⚠️ | ใช้ผ่าน plugin `rea-auth` (`/wp-json/rea/v1/...`) |
| Woo: ทบทวนสิทธิ์ API keys | ❌ | ต้องทำก่อนใช้ key จริง |

## ช่วง 3 (ร่วม 5)

| งาน | สถานะ | หมายเหตุ |
|---|---|---|
| เปลี่ยน mock เป็นข้อมูลจริง | ✅ | บน dev |
| ทดสอบสั่งซื้อ end-to-end | ⚠️ | ทดสอบด้วยสคริปต์ pay-flow แล้ว e2e ต้องเขียนใหม่ |
| ทดสอบกลไกการขายเทียบของเดิม | ⚠️ | มี parity audit (`docs/ux/parity-audit.md`) |
| ทดสอบ wishlist, social login, attribution, dataLayer | ⚠️ | wishlist และ login ทำแล้ว attribution/dataLayer ยังไม่มี |
| ตรวจออเดอร์/ใบกำกับไหลเข้าระบบเดิม | ❌ | ใบกำกับภาษียังไม่ทำ |

## ช่วง 4 (ร่วม 5) และช่วง 5 (4)

ทั้งหมด ❌ ยังไม่เริ่ม: โหลดเทสต์, UAT, ทดสอบสั่งซื้อทุกช่องทาง, Canary 5-10%, เกณฑ์ 21 มี.ค., 301 redirects, สลับ routing Cloudflare, มอนิเตอร์ 24-48 ชม., แผนถอยกลับ

## ความเสี่ยง 3 ข้อในรายงาน

| ความเสี่ยง | สถานะ |
|---|---|
| Omise ไม่รองรับ Store API | ลดลงมาก เพราะใช้ Omise ผ่าน Go backend ได้ผลดี |
| SEO ตกหลังย้าย | ยังไม่เริ่ม (ไม่มี mapping/301) |
| ระบบล่มช่วงแฟลชเซล | ยังไม่ได้โหลดเทสต์ (ตะกร้าใน Redis รอวัดด้วย k6) |

## งานที่ทำเกินแผน (ไม่อยู่ในรายงาน)

- Go backend (Omise, session, rate limit) และ plugin WordPress `rea-auth` v1.5.0
- สมัครสมาชิกแบบอีเมลก่อน + ลิงก์ยืนยัน, login modal, ทบทวนความปลอดภัย 2 รอบ
- Vitest 289 เทสต์, กฎ style อัตโนมัติ

## งานค้างก่อนขึ้น production

1. LINE: ขอสิทธิ์ Email address, Facebook เป็น Live, Google consent เป็น In production, เพิ่ม Redirect URI โดเมนจริงทั้ง 3 ราย
2. Omise: key จริง, webhook `https://<backend>/api/omise/webhook`, เปิด gateway `rea_omise`
3. plugin เป็น 1.5.0, ตั้ง `REA_FRONTEND_URL`, `REA_AUTH_SECRET`, HTTPS ตาม X-Forwarded-Proto หลัง Cloudflare
4. SMTP ส่งได้จริง ตรวจ junk
5. ให้คนหรือโมเดลอื่นตรวจโค้ด login ซ้ำ (บังคับ)
6. ตั้ง shipping zone ของร้านจริง

## ลำดับที่แนะนำต่อ

1. GTM dataLayer
2. sitemap + structured data
3. mapping URL + 301 redirects
4. responsive/mobile 360px
5. ตรวจ Home ให้ครบ 10 sections
6. ขอ key จริง + ตั้ง staging + CI/CD
7. โหลดเทสต์ (k6) ก่อนสัปดาห์ 13
