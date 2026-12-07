# Progress

อัปเดต 2026-12-07 | branch `feat/cart` (แตกจาก `main` @ `ab55d0a`) | **ยังไม่ได้ commit**

## เสร็จแล้ว: ตะกร้า (C1-C3 ใน `TASKS-cart-login.md`)
- C1 backend: `backend/internal/{api,woo,mock}/cart.go`
- C2 ข้อมูลและ cookie: `src/lib/woocommerce/cart-*.ts`, `src/app/cart/actions.ts`
- C3 UI: `src/app/cart/`, `src/components/cart/`, `src/components/shell/CartLink.tsx`, ปุ่มหยิบใส่ตะกร้าในการ์ดและหน้าสินค้า

## ผลตรวจ
- `go vet`, `go test ./...` ผ่าน | typecheck, build ผ่าน | Vitest 165/165
- e2e บนข้อมูลจำลอง: mobile 12/12, desktop 244 ผ่าน 3 ล้ม 3 ข้าม ทั้ง 3 ข้อผ่านเมื่อรันแยก
  (เทสต์ skeleton และ first screen ผลไม่คงที่ระหว่างรอบ น่าจะเกี่ยวกับ fetch cache ใน `.next/cache` ยังไม่ได้ยืนยัน)

## ยังไม่ได้ตรวจ
- เจ้าของจะทดสอบ UX เอง
- ยังไม่ได้ลองกับ WooCommerce จริง
- สินค้าแบบมีตัวเลือก (variable) ยังไม่รองรับ
- ตะกร้าหมดอายุ: รู้ได้ตอนแก้หรือลบรายการ (invalid key) เท่านั้น ไม่มีข้อความตอนเปิดหน้า

## ถัดไป
1. เจ้าของทดสอบตะกร้า แล้ว commit
2. Login L0 -> L5 ใน `TASKS-cart-login.md` (L0 = plugin WordPress `rea-auth`)

## วิธีทำงานรอบนี้
- Claude สั่ง DeepSeek ผ่าน Ollama API (`localhost:11434`, `deepseek-v4.1-flash:cloud`) ส่งเฉพาะไฟล์ที่เกี่ยว แล้ว Claude ตรวจ แก้ และรันเทสต์ (เจ้าของอนุญาตให้ส่งโค้ดไป ollama.com สำหรับงานนี้ ไม่ส่ง `.env`)
- e2e บนเครื่องนี้: Playwright ติดตั้ง Chromium บน macOS 13 ไม่ได้ ให้ใช้ `channel: "chrome"` ใน config ชั่วคราว และใช้พอร์ตอื่นถ้าเจ้าของเปิด dev server อยู่
