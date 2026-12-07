# Backend (Go)

บริการตัวกลางระหว่าง Next.js กับ WooCommerce Store API ใช้ standard library อย่างเดียว ไม่มี dependency ภายนอก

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

ถ้าไม่ตั้ง `WOOCOMMERCE_BASE_URL` backend จะตอบด้วย mock data ที่ฝังอยู่ใน `mock/*.json` โดยจำลอง Store API ในโปรเซสเดียวกัน ชั้น handler, cache และ envelope ทำงานเหมือนของจริงทุกอย่าง

Next.js เรียก `http://localhost:8080` เป็นค่าเริ่มต้น เปลี่ยนได้ด้วย `BACKEND_URL` ใน `.env.local`

## Environment

| ตัวแปร | ค่าเริ่มต้น | ความหมาย |
| --- | --- | --- |
| `WOOCOMMERCE_BASE_URL` | ว่าง = mock | root ของเว็บ WordPress |
| `PORT` | `8080` | พอร์ตที่ฟัง |
| `CACHE_TTL` | `60s` | ระยะเวลาที่ cache ถือว่าสด |
| `CACHE_STALE_TTL` | `10m` | ถ้า WordPress ล่ม ยังตอบ cache เก่าได้อีกเท่านี้ |
| `UPSTREAM_TIMEOUT` | `8s` | timeout ต่อ request ไป WordPress |
| `BACKEND_API_KEY` | ว่าง | ถ้าตั้ง ต้องส่ง `Authorization: Bearer <key>` (ยกเว้น `/healthz`) |

## Endpoints

| Path | ผลลัพธ์ |
| --- | --- |
| `GET /healthz` | `ok` |
| `GET /api/products?category=&brand=&page=&per_page=&orderby=&order=` | `{items, total, totalPages}` (category และ brand เป็น slug) |
| `GET /api/products/{slug}` | สินค้า 1 ชิ้น หรือ 404 |
| `GET /api/best-sellers?limit=` | `{items, total, totalPages}` เรียงตามความนิยม |
| `GET /api/categories` | รายการหมวดหมู่ |
| `GET /api/categories/{slug}` | หมวดหมู่เดียว หรือ 404 |

`items` เป็น JSON ของ Store API แบบเดิม ไม่แปลงรูป ให้ `src/lib/woocommerce/mappers.ts` ฝั่ง Next.js จัดการต่อ

## พฤติกรรม

- cache ในหน่วยความจำ รวม request ที่ซ้ำกันขณะที่กำลังดึง (coalescing) และตอบ cache เก่าเมื่อ WordPress error
- `per_page` จำกัดที่ 100 และ `orderby` รับเฉพาะค่าที่อนุญาต
- category หรือ brand ที่ไม่มี จะได้รายการว่าง (ไม่ใช่ error)
- upstream ล้มเหลวจะตอบ 502 และไม่ส่งรายละเอียดภายในออกไป

## ทดสอบและ build

```bash
go vet ./... && go test ./...
docker build -t rea-backend .
```
