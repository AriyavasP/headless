# Deploy staging (เริ่มที่นี่)

อัปเดต 2026-12-30

Deploy เฉพาะเมื่อเจ้าของสั่ง (กดรันเองเท่านั้น ไม่มี auto deploy)

เอกสารที่เกี่ยวข้อง: `ci/DEPLOY-DEV-STACK.md` (หน้าตา server และการแก้ด้วยมือ), `ci/README.md` (ตั้งค่า Jenkins), `PROGRESS.md` (สถานะล่าสุดและงานค้าง)

ทุกคำสั่งรันจากโฟลเดอร์ `REA/`

แต่ละ shell call อาจเป็น shell ใหม่ ให้ define function และ DS ใหม่ก่อนใช้:

```bash
staging() { ssh -i "$HOME/webdev.pem" -o IdentitiesOnly=yes -o BatchMode=yes webdev@cicd.1577shop.net "$@" </dev/null; }
DS='STACK_ROOT=/home/webdev/rea/dev-stack /home/webdev/rea/dev-stack/dev-stack.sh'
```

ใช้ `staging` ไม่ใช้ตัวแปร `H` เพราะ zsh ไม่ split words ในตัวแปร

## ปลายทาง

- storefront: https://dev.1577shop.net
- WordPress: https://wp.1577shop.net
- Jenkins: http://localhost:8085 (user `admin`, password file `~/.rea-ci/jenkins_admin_password`)
- SSH: `webdev@cicd.1577shop.net` ใช้กุญแจ `~/webdev.pem`
- `STACK_ROOT=/home/webdev/rea/dev-stack`

## อะไรขึ้นด้วยวิธีไหน

| ส่วน | วิธี |
| --- | --- |
| backend + storefront | Jenkins job `rea-staging` (เขียนทับ `docker-compose.app.yml` บน server ด้วย `ci/dev-stack/docker-compose.app.yml` ของ commit นั้น ถ้าเคยแก้บน server ให้เทียบก่อน) |
| plugin rea-auth (whole folder `wordpress-plugin/rea-auth`) | same job with `DEPLOY_PLUGIN=true` |
| pricing plugin (Advanced Dynamic Pricing), its rules and settings, gift/redeem products, coupons | `scripts/promo-migrate.sh` |
| `wordpress-plugin/mu-plugins`, `ci/dev-stack` files other than `docker-compose.app.yml` (`docker-compose.yml`, override, `nginx.conf`, `uploads.ini`, `wp-config.php`), `app.env`, theme, other plugins | ทำด้วยมือ job ไม่แตะ |

## 0. เตรียมเครื่อง Mac (ทุกครั้ง)

ถ้าเป็น shell ใหม่ ให้ define `staging()` และ `DS` จากด้านบนก่อนใช้

```bash
colima status || colima start
docker context use colima
docker ps --format '{{.Names}} {{.Status}}' | grep -E 'rea-jenkins|wordpress-1577shop'
# ถ้าไม่มี rea-jenkins:
(cd ci/jenkins && docker compose up -d --build)
staging 'echo ok'
```

- SSH ไป host นี้ผ่าน ProxyCommand ใน `~/.ssh/config`: `docker run --rm -i cloudflare/cloudflared:latest access ssh --hostname %h` ดังนั้น Docker ต้องรันอยู่
- Jenkins credential `staging-deploy-ssh` และ `~/.rea-ci/staging_known_hosts` มีอยู่แล้ว (first time setup อยู่ใน `ci/README.md`)
- local WordPress containers (`http://localhost:8081`) ต้องใช้เฉพาะตอน `promo-migrate`

## 1. เตรียมโค้ด

- commit ให้ครบก่อน เพราะ job อ่าน repo ในเครื่อง (เห็นเฉพาะงานที่ commit แล้ว ไม่ต้อง push)
- ย้าย commit เข้า `dev` โดยไม่ checkout (fast-forward เท่านั้น ถ้าถูกปฏิเสธให้หยุดและถามเจ้าของ)

```bash
git fetch . <branch>:dev
git log --oneline -1 dev
```

- อย่า checkout branch อื่น: `next dev` (พอร์ต 3000) และ backend (8080) ของเจ้าของรันจาก `REA/` และ branch เก่าที่ยัง track `docs/` จะเขียนทับ `docs/` ในเครื่อง
- รัน tests ของ repo ตามปกติ (`PROGRESS.md`) job ยังรัน frontend tests, `go vet`, `gofmt`, `go test` กับ Postgres ชั่วคราว, และ php lint

## 2. สำรอง staging

```bash
staging "$DS backup"
```

จำ stamp ที่พิมพ์ออกมา มัน backup MariaDB, Postgres และ uploads ลง `dev-stack/backups` และเก็บเฉพาะ 7 อันใหม่สุดของแต่ละอย่าง อันเก่ากว่าจะถูกลบ

## 3. ตรวจก่อน (ไม่เปลี่ยนอะไรบน server)

```bash
python3 -I scripts/jenkins-staging.py BRANCH=dev CHECK_ONLY=true
```

พิมพ์ tag ที่อยู่บน server ตอนนี้

## 4. Deploy

```bash
python3 -I scripts/jenkins-staging.py BRANCH=dev CHECK_ONLY=false
```

- defaults `DEPLOY_PLUGIN=true` `RUN_TESTS=true` `ALLOW_OLDER=false` ครั้งล่าสุดใช้เวลา 134 วินาที
- ส่ง `BRANCH=dev` (default ของ job คือ `main` ซึ่งอาจตามหลัง `dev` เพราะอัปเดตทีหลังตามข้อ 9)
- คง `ALLOW_OLDER=false` ถ้า fail ด้วย `"is not an ancestor of HEAD"` ให้หยุดและถาม เจ้าของ: การ deploy จะลบ commits ที่อยู่บน server
- app install และ plugin install มี health checks และ restore version ก่อนหน้าเองเมื่อ fail
- จาก web UI แทน: `http://localhost:8085`, job `rea-staging`, `Build with Parameters`

## 5. ข้อมูลโปร (เฉพาะเมื่อต้องย้าย)

```bash
SSH_KEY="$HOME/webdev.pem" scripts/promo-migrate.sh            # dry run, ค่าเริ่มต้น
```

จากนั้นสำรอง staging (ข้อ 2) แล้ว:

```bash
SSH_KEY="$HOME/webdev.pem" scripts/promo-migrate.sh --apply
```

- สิ่งที่ย้ายกำหนดโดย env `PRODUCT_IDS` และ `COUPON_CODES` (defaults อยู่ใน script)
- ติดตั้ง pricing plugin เฉพาะเมื่อไม่มี folder (ไม่ upgrade); copy เฉพาะ upload files ที่ยังไม่มี
- existing products (same id, type and title) และ existing coupons (same code) ถูก skip, NOT updated
- rules ถูก insert เฉพาะเมื่อ rules table ว่าง; identical rules ถูก skip; ถ้า staging rules ต่างจะ abort ดังนั้น rule changes หลังจากนั้นต้องแก้ใน staging wp-admin (หรือ extend script)
- เขียนทับ pricing plugin settings option `wdp_settings` ด้วยของ local
- abort เมื่อ id clash หรือ missing term (missing product tags ถูกสร้าง); database writes เป็น transaction เดียว
- coupon usage history และ customer emails ไม่ถูก copy ย้ายเฉพาะ public coupons, ห้าม coupons ที่ locked to customer emails

## 6. ตรวจหลัง deploy

```bash
for u in https://dev.1577shop.net/ https://dev.1577shop.net/products/ https://dev.1577shop.net/cart/; do curl -s -o /dev/null -m 60 -w "%{http_code} $u\n" "$u"; done
WP_URL=https://wp.1577shop.net PROMO_ALLOW_HOST=wp.1577shop.net python3 -I scripts/promo-cart-check.py
```

- expected `SUMMARY passed=51 failed=1` failure เดียวคือ `one_per_sku_same_sku_rejected` เพราะ test product `202433` มีแค่ local failure อื่นต้อง investigate
- สร้างเฉพาะ guest carts, ไม่มี orders
- ใช้ coupon `MZAKCRHW` ซึ่งหมดอายุ `2027-01-31`; หลังจากนั้น coupon checks และ coupon list check จะ fail ด้วยเหตุนี้
- ไม่มี script ใดตรวจ: login, OTP (staging ใช้ mock OTP `123456`), payment, member gift ด้วย logged in account, การวาง real order, หน้าเว็บหน้าตาเป็นอย่างไร บอกเจ้าของว่าอันไหนยังไม่ได้ตรวจ อย่ารัน Playwright เว้นแต่เจ้าของสั่ง

## 7. ย้อนกลับ (ถามเจ้าของก่อนทำอะไรที่ทำให้ข้อมูลหาย)

- app: `staging "$DS app-rollback"`
- plugin rea-auth: copy ก่อนหน้าคือ `dev-stack/backups/plugin-rea-auth-<stamp>.tar.gz`; reinstall ด้วย `staging "$DS plugin-install /home/webdev/rea/dev-stack/backups/plugin-rea-auth-<stamp>.tar.gz"`
- WordPress database: `staging "YES=1 $DS restore-db /home/webdev/rea/dev-stack/backups/wp-db-<stamp>.sql.gz"` คำสั่งนี้ drop ทุก order, user และการเปลี่ยนแปลงหลัง backup นั้น MariaDB เท่านั้น (ไม่ใช่ Postgres, ไม่ใช่ uploads) ทำเฉพาะเมื่อเจ้าของอนุมัติชัดเจน
- restore points จาก `2026-12-30`: `20261230-032415` (ก่อน deploy จาก Jenkins ครั้งแรก), `20261230-033503` (ก่อนย้ายข้อมูลโปร); จะหายไปเมื่อมี backup ใหม่ 7 อันทับ

## 8. ข้อห้ามและกับดัก

- docker บน server ควบคุมทั้ง host: ห้าม `docker system prune`, ห้ามแตะ compose project `ci-cd`, ห้าม `docker compose down -v`
- ห้าม `dev-stack.sh install --replace` เว้นแต่เจ้าของสั่ง: มันแทนที่ staging database (orders, users, coupons, SMTP settings) ด้วย Mac data และ Mac มี `blog_public=1` ขณะที่ staging ต้องเป็น `0`
- staging WordPress ส่ง email จริง (plugin `easy-wp-smtp`) ใช้ที่อยู่ของคุณเองใน test orders
- job ไม่ส่ง `app.env` อย่า copy `~/.rea-ci/dev-stack.env` ไปทับ `.env` บน server (`WP_PUBLIC_URL` ของมัน stale)
- ห้าม print env values หรือ keys, ห้ามส่ง `.env` ไป Ollama
- ใน script ที่ pipe ไป `ssh ... bash -s` ให้ใส่ `</dev/null` ทุก `docker compose exec/run` ไม่งั้นมันจะกลืน script ที่เหลือ
- known theme bug `wp-content/themes/1577shop/inc/woocommerce/class-custom.php:336`: สร้าง product ตัวที่สองใน request เดียวกันแล้ว fatal
- ใน zsh เขียน `${var}` เมื่อมี `:` ตามหลังตัวแปร

## 9. เสร็จแล้ว

- อัปเดต `PROGRESS.md`: tag ที่ขึ้น, stamp ของ backup, สิ่งที่ยังไม่ได้ตรวจ แล้ว commit
- **เอาเข้า `main` ด้วย** (เจ้าของสั่ง) โดยไม่ checkout: `git fetch . <branch>:dev <branch>:main` (fast-forward เท่านั้น ถ้าถูกปฏิเสธให้หยุดและถามเจ้าของ) ไม่ push เว้นแต่เจ้าของสั่ง
- รายงานเจ้าของเป็นภาษาไทย บอกผลตรวจและสิ่งที่ยังไม่ได้ตรวจ
