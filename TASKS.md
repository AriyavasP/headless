# งานต่อสำหรับ AI agent (DeepSeek)

เขียนเมื่อ 2026-12-07 จาก branch `main` ที่ commit `ab55d0a`

## 1. โปรเจกต์นี้คืออะไร

หน้าร้าน headless ของ 1577shop.co.th: Next.js 16 -> backend Go (`backend/`) -> WooCommerce Store API
ตอนนี้ใช้ข้อมูลจำลอง ยังไม่มีตะกร้า ชำระเงิน และ login

อ่านก่อนเริ่ม ตามลำดับ:
1. `README.md` และ `backend/README.md`
2. `AGENTS.md` (Next.js รุ่นนี้ต่างจากเดิม ให้อ่านคู่มือใน `node_modules/next/dist/docs/` ก่อนเขียนโค้ด)
3. `.agent/project.md` (ข้อตกลง ข้อจำกัด และการตัดสินใจของเจ้าของ)
4. `docs/design/DESIGN.md` (เมื่อแตะ UI)

**เอกสารบางส่วนล้าสมัย ถ้าขัดกับโค้ด ให้ยึดโค้ด:**
- `.agent/project.md` บอกว่าไม่มี backend, database และ git remote แต่ตอนนี้มี Go, Redis, Postgres และ `origin` แล้ว
- `.agent/state.md` ยังชี้ที่ feature `landing-page` เก่า
- `docs/features/landing-page-redesign/p02-product-sections/` เป็นสเปกก่อนที่หน้าแรกจะถูกปรับตามเว็บจริง **ห้ามเขียนหน้าแรกใหม่ตามสเปกนี้**

## 2. กฎที่ห้ามฝ่า

- ห้ามอ่านหรือแสดงค่าใน `.env` และ `../wordpress/wp-config.php` ใช้ `.env.example` แทน
- ห้ามแก้อะไรใน `../wordpress`
- ห้ามเรียก WooCommerce ของ production ใช้ข้อมูลจำลองเท่านั้น
- ห้ามเพิ่ม dependency ใหม่โดยไม่ถามเจ้าของ
- หน้าร้านห้ามคำนวณราคา ส่วนลด หรือคูปองเอง แสดงตามที่ WooCommerce ส่งมา
- ห้ามแก้ `src/` เพื่อให้ spec เก่าผ่าน
- ห้ามหยุดเซิร์ฟเวอร์ที่พอร์ต 3000 (ของเจ้าของ) และห้ามใช้ `git stash`
- `next dev` และ `next build` อาจแก้ `next-env.d.ts` ให้คืนด้วย `git checkout -- next-env.d.ts` ก่อน commit
- ทำงานบน branch ใหม่จาก `main` ใช้ Conventional Commits และห้าม push หรือ merge ถ้าเจ้าของไม่ได้สั่ง
- `.agent/`, `docs/`, `.claude/` และ `package-lock.json` อยู่ใน `.gitignore` ห้าม `git add -f`

## 3. สถานะที่ตรวจแล้ว (2026-12-07)

| คำสั่ง | ผล |
|---|---|
| `npm run typecheck` | ผ่าน |
| `npm test` | ผ่าน 152/152 (19 ไฟล์) |
| `cd backend && go test ./...` | ผ่าน |
| `npx playwright test` | **ยังไม่รู้ผล** ล้มทั้ง 257 ข้อ (ข้าม 3) เพราะยังไม่ได้ติดตั้งเบราว์เซอร์ |
| `npm run build` | ไม่ได้รันแยก |

## 4. งาน (ทำตามลำดับ)

### T1: ทำให้ e2e รันได้ และเก็บผลจริง
- รัน `npx playwright install chromium`
- รัน `npx playwright test` โดยไม่ให้ต่อ production:
  `WOOCOMMERCE_BASE_URL= REDIS_URL= DATABASE_URL= BACKEND_API_KEY= npx playwright test`
- ถ้ามีโปรเซสค้างที่พอร์ต 8080 หรือ 3100 ให้ตรวจก่อน เพราะ Playwright จะใช้ตัวเก่า
- **เสร็จเมื่อ:** มีรายการ spec ที่ล้ม แยกเป็น (ก) spec เก่าตาม README (`shell-bar*`, `shell-header`, `shell-menu*`, `home*`, `design-shell`, `home-carousels`) และ (ข) อื่นๆ พร้อมสาเหตุของแต่ละข้อ

### T2: แก้ spec เก่าให้ตรงกับ UI ปัจจุบัน
- ต้องทำ T1 ก่อน
- แก้เฉพาะใน `e2e/` ให้ตรวจ header, เมนู, แถบประกาศ และหน้าแรกตามที่เป็นอยู่
- เลือก element ด้วย role, ข้อความ หรือ `data-testid` ห้ามใช้ class ของ Tailwind
- assertion ทุกข้อต้องล้มได้จริง ห้ามลบหรือ skip เทสต์เพื่อให้เขียว ถ้าฟีเจอร์ถูกถอดไปแล้วให้ลบพร้อมระบุเหตุผลใน commit
- ถ้าพบว่าเป็นบั๊กของ `src/` ให้รายงานเจ้าของ อย่าแก้เทสต์ให้ยอมรับบั๊ก
- **เสร็จเมื่อ:** `npx playwright test` ผ่าน หรือเหลือเฉพาะข้อที่รายงานเป็นบั๊กแล้ว และแก้ข้อความเรื่อง spec เก่าใน `README.md` กับ `.agent/project.md`

### T3: แก้เอกสารให้ตรงกับโค้ด
- `backend/README.md` บอกว่าใช้ standard library อย่างเดียว แต่มี `go-redis` และ `pgx` และบอกว่า mock อยู่ใน `mock/*.json` แต่จริงอยู่ที่ `internal/mock/data/`
- `.agent/project.md` ส่วน Stack, Git และคำสั่ง migrate
- **เสร็จเมื่อ:** ทุกคำสั่งและ path ในเอกสารที่แก้ตรวจแล้วว่ามีจริง

## 5. ต้องถามเจ้าของก่อน (ห้ามตัดสินใจเอง)

1. **คูปองหน้าแรก** ใน `src/config/home.ts` หมดอายุ 31 ธ.ค. 26 หลังจากนั้นจะใช้ค่าอะไร หรือให้ซ่อน
2. **ข้อความส่งฟรีและการชำระเงิน** (FAQ และ why-us) ยืนยันว่าตรงกับบริการจริงหรือไม่
3. **production แบบอ่านอย่างเดียว** `README.md` แนะนำให้ต่อได้ แต่ `.agent/project.md` ห้าม ให้ยึดข้อไหน

**ฟีเจอร์ถัดไป:** ตะกร้าและ login ดู `TASKS-cart-login.md` ทำหลัง T1 (T2 และ T3 ทำทีหลังได้)

## 6. รายงานเมื่อจบแต่ละงาน

บอกสิ่งที่แก้, คำสั่งที่รันพร้อมผลจริง, สิ่งที่ข้ามหรือยังไม่ได้ตรวจ และคำถามที่ค้าง
