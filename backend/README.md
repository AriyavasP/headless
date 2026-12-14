# Backend (Go)

บริการตัวกลางระหว่าง Next.js กับ WooCommerce Store API ใช้ Go 1.24 พร้อม dependency ภายนอก (go-redis/v9, pgx/v5; miniredis เฉพาะเทสต์)

```
Browser -> Next.js (server) -> backend (Go) -> WordPress /wp-json/wc/store/v1
```

## รัน

```bash
cd backend
go run ./cmd/server                                              # mock data ในตัว
WOOCOMMERCE_BASE_URL=http://localhost:8081 go run ./cmd/server   # WordPress ในเครื่อง (docker ใน ../wordpress)
WOOCOMMERCE_BASE_URL=https://www.1577shop.co.th go run ./cmd/server  # production (อ่านอย่างเดียว)
```

ถ้าไม่ตั้ง `WOOCOMMERCE_BASE_URL` backend จะตอบด้วย mock data ที่ฝังอยู่ใน `backend/internal/mock/data/*.json` โดยจำลอง Store API ในโปรเซสเดียวกัน ชั้น handler, cache และ envelope ทำงานเหมือนของจริงทุกอย่าง

Next.js เรียก `http://localhost:8080` เป็นค่าเริ่มต้น เปลี่ยนได้ด้วย `BACKEND_URL` ใน `.env.local`

## Environment

อ่านจาก environment variable และไฟล์ `.env` เมื่อรันในเครื่องพัฒนา (`backend/.env` ก่อน แล้วใน root `.env`) ลำดับความสำคัญ: environment variable จริง > `backend/.env` > root `.env` บน production ให้ตั้ง environment variable จริงแทนไฟล์

| ตัวแปร | ค่าเริ่มต้น | ความหมาย |
| --- | --- | --- |
| `WOOCOMMERCE_BASE_URL` | ว่าง = mock | root ของเว็บ WordPress |
| `PORT` | `8080` | พอร์ตที่ฟัง |
| `CACHE_TTL` | `60s` | ระยะเวลาที่ cache ถือว่าสด |
| `CACHE_STALE_TTL` | `10m` | ถ้า WordPress ล่ม ยังตอบ cache เก่าได้อีกเท่านี้ |
| `UPSTREAM_TIMEOUT` | `8s` | timeout ต่อ request ไป WordPress |
| `BACKEND_API_KEY` | ว่าง | ถ้าตั้ง ต้องส่ง `Authorization: Bearer <key>` (ยกเว้น `/healthz` และ `/readyz`) |
| `REDIS_URL` | ว่าง | ถ้าตั้ง ใช้ Redis เป็น cache กลางต่อจาก cache ในหน่วยความจำ ล่มแล้วข้ามไปใช้หน่วยความจำ (ไม่ทำให้ request ช้าหรือพัง) |
| `DATABASE_URL` | ว่าง | ถ้าตั้ง เชื่อม Postgres และรัน migration ตอนเริ่ม ต่อไม่ได้ = ไม่เริ่ม |

## Endpoints

| Path | ผลลัพธ์ |
| --- | --- |
| `GET /healthz` | `ok` (liveness) |
| `GET /readyz` | สถานะ `redis` และ `postgres` Postgres ล่ม = 503, Redis ล่ม = 200 พร้อม `degraded` |
| `GET /api/products?category=&brand=&page=&per_page=&orderby=&order=` | `{items, total, totalPages}` (category และ brand เป็น slug) |
| `GET /api/products/{slug}` | สินค้า 1 ชิ้น หรือ 404 |
| `GET /api/best-sellers?limit=` | `{items, total, totalPages}` เรียงตามความนิยม |
| `GET /api/categories` | รายการหมวดหมู่ |
| `GET /api/categories/{slug}` | หมวดหมู่เดียว หรือ 404 |
| `GET /api/coupons` | `{items:[{id,code,name,discountType,amount,minSpend,expiresAt}]}` คูปองที่ร้านเปิดให้ทุกคน  มาจาก plugin `rea-auth` (`/wp-json/rea/v1/coupons`) ถ้าไม่ได้ติดตั้ง plugin จะได้ `items: []` |
| `GET /api/cart` | ตะกร้าของ header `Cart-Token` (ไม่ส่งมา = ตะกร้าใหม่) response ส่ง `Cart-Token` กลับ |
| `POST /api/cart/add-item` | `{id, quantity}` |
| `POST /api/cart/update-item` | `{key, quantity}` |
| `POST /api/cart/remove-item` | `{key}` |
| `POST /api/cart/apply-coupon`, `/remove-coupon` | `{code}` (mock รับเฉพาะ `MOCK10`) |
| `GET /api/account/orders?page=&per_page=` | `{items, total, totalPages}` คำสั่งซื้อของบัญชี (ต้องล็อกอิน) |
| `GET /api/account/orders/{id}` | รายละเอียดคำสั่งซื้อ หรือ 404 |
| `GET /api/account/addresses` | `{billing, shipping}` |
| `PUT /api/account/addresses/{kind}` | บันทึกที่อยู่ (`billing` หรือ `shipping`) |
| `GET /api/account/profile` | ข้อมูลโปรไฟล์ |
| `PUT /api/account/profile` | แก้ไขโปรไฟล์ |

ตะกร้าไม่ถูก cache ข้อผิดพลาดที่ผู้ใช้ต้องรู้ตอบเป็น `{"error": "<รหัสของ Woo>"}`

`items` เป็น JSON ของ Store API แบบเดิม ไม่แปลงรูป ให้ `src/lib/woocommerce/mappers.ts` ฝั่ง Next.js จัดการต่อ

## Redis และ Postgres

- **cache** (`internal/cache`): memory เป็นชั้นแรก Redis เป็นชั้นที่สอง key ขึ้นต้นด้วย `rea:cache:<upstream>:` เพื่อไม่ให้ข้อมูล mock, local และ production ปนกัน ถ้า Redis error จะข้ามไป 10 วินาทีก่อนลองใหม่
- **migration** (`internal/db/migrations/NNNN_ชื่อ.sql`): ฝังในไบนารี รันตามลำดับ ครั้งละ 1 transaction และใช้ advisory lock กันหลาย instance รันซ้อนกัน บันทึกใน `rea_schema_migrations`
- ตาราง `rea_identities` (migration 0001) เก็บแค่ `provider`, `subject`, `wp_user_id` ไม่ก๊อปข้อมูลลูกค้าจาก WooCommerce

## พฤติกรรม

- cache ในหน่วยความจำ รวม request ที่ซ้ำกันขณะที่กำลังดึง (coalescing) และตอบ cache เก่าเมื่อ WordPress error
- `per_page` จำกัดที่ 100 และ `orderby` รับเฉพาะค่าที่อนุญาต
- category หรือ brand ที่ไม่มี จะได้รายการว่าง (ไม่ใช่ error)
- upstream ล้มเหลวจะตอบ 502 และไม่ส่งรายละเอียดภายในออกไป

## ทดสอบและ build

```bash
go vet ./... && go test ./...
docker build -t rea-backend .
