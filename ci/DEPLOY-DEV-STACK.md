# Deploy dev server แบบ Docker (WordPress + DB + Redis + FE/BE)

> **จะ deploy ให้เริ่มที่ `DEPLOY-STAGING.md`** ไฟล์นี้อธิบายหน้าตา server และการแก้ด้วยมือ

สถานะ: ใช้งานครั้งแรก 2026-12-24 แทนวิธีใน `DEPLOY-DEV-MANUAL.md` (PM2 ไม่มี Docker) ไฟล์นี้ไม่มีค่าลับ
ค่าจริงอยู่ที่ Mac `~/.rea-ci/dev-stack.env`, `~/.rea-ci/dev-app.env` และบน server ใน `dev-stack/.env`, `dev-stack/app.env` (chmod 600)

## หน้าตาของ server

- ssh `webdev@cicd.1577shop.net` (ผ่าน Cloudflare Tunnel) จะเข้าไปอยู่ใน container `ci-cd-web-ssh-1` (Ubuntu 24.04, sudo ได้)
- คำสั่ง `docker` ใช้ Docker ของเครื่องแม่ผ่าน `/var/run/docker.sock` จึงมีสิทธิ์เต็ม ห้าม `docker system prune` และห้ามแตะ project `ci-cd` (ssh และ tunnel อยู่ในนั้น)
- โฟลเดอร์เดียวที่เครื่องแม่เห็นด้วย: container `/home` = เครื่องแม่ `/www/dk_project/compose/ci-cd/data/home`
  - `STACK_ROOT=/home/webdev/rea/dev-stack` (path ใน container)
  - `HOST_STACK_ROOT=/www/dk_project/compose/ci-cd/data/home/webdev/rea/dev-stack` (path เดียวกันจากเครื่องแม่ ใช้กับ bind mount)
- network ร่วม `ci-cd_tunnel-net` (cloudflared อยู่ในนี้) ตั้งเป็น `SHARED_NET` ใน `.env`
- RAM 3.8 GB, ดิสก์ว่างราว 13 GB

## ส่วนประกอบ

| compose project | ไฟล์ | service | ชื่อบน `ci-cd_tunnel-net` |
|---|---|---|---|
| `rea-dev` | `docker-compose.yml` + `docker-compose.override.yml` | db (MariaDB), wordpress (php-fpm), web (nginx), wp-cli (cron), redis, postgres, mailpit | `rea-dev-web`, `rea-dev-redis`, `rea-dev-postgres`, `rea-dev-mailpit` |
| `rea-dev-app` | `docker-compose.app.yml` | backend (Go), frontend (Next) | `rea-dev-backend`, `rea-dev-frontend` |

- ข้าม stack/tunnel ให้ใช้ชื่อ `rea-dev-*` เสมอ ห้ามใช้ชื่อสั้น (`web`, `redis`) เพราะ project อื่นบน network เดียวกันใช้ชื่อซ้ำได้
- `docker-compose.override.yml` ถูกโหลดเองเมื่อรัน `docker compose` ในโฟลเดอร์ ไม่ต้องใส่ `-f`
- `docker compose down` ได้ แต่ **ห้าม `-v`** (ลบข้อมูล)
- Redis ตัวเดียว: backend ใช้ DB 0, WordPress object cache ใช้ DB 1
- **WordPress บน staging ส่งเมลจริง** ผ่าน plugin `easy-wp-smtp` (ตรวจพบ 2026-12-30) อย่าคาดว่าเมลจะไปจบที่ Mailpit

## Cloudflare Tunnel (จัดการใน dashboard, cloudflared ใช้ `TUNNEL_TOKEN`)

| Hostname | Path | Service |
|---|---|---|
| `wp.1577shop.net` | | `http://rea-dev-web:80` |
| `dev.1577shop.net` | `^/ws/` (อยู่เหนือแถวล่าง) | `http://rea-dev-backend:8080` |
| `dev.1577shop.net` | | `http://rea-dev-frontend:3000` |

ตรวจว่า cloudflared ได้ค่าใหม่: `docker logs ci-cd-cloudflared-1 2>&1 | grep "Updated to new configuration" | tail -1`
ห้ามแก้แถว `cicd.1577shop.net` / `sync.1577shop.net` (`ssh://web-ssh`)

## deploy FE/BE (ทุกครั้งที่โค้ดเปลี่ยน)

บน Mac (ต้อง commit ก่อน เพราะ build จาก commit):

```
SITE_URL=https://dev.1577shop.net scripts/app-package.sh      # -> dist/rea-app-<commit>.tar.gz + SHA256
H=webdev@cicd.1577shop.net; N=rea-app-<commit>
scp dist/$N.tar.gz $H:/home/webdev/rea/
ssh $H "sha256sum /home/webdev/rea/$N.tar.gz"                 # ต้องตรงกับบน Mac
ssh $H "cd /home/webdev/rea && tar xzf $N.tar.gz $N/dev-stack.sh && cp $N/dev-stack.sh dev-stack/ && STACK_ROOT=/home/webdev/rea/dev-stack dev-stack/dev-stack.sh app-install /home/webdev/rea/$N.tar.gz"
```

`app-install` โหลด image, เปิด backend+frontend, เช็ก `/` และ `/readyz` ไม่ผ่านจะย้อนเป็น tag ก่อนหน้าเอง
คำสั่งอื่น (บน server, `export STACK_ROOT=/home/webdev/rea/dev-stack`): `dev-stack.sh app-status | app-logs [service] | app-rollback`
แก้แค่ `app.env` (เช่นคีย์ Omise ถูก revoke ทุกเดือน): scp `~/.rea-ci/dev-app.env` ไปเป็น `dev-stack/app.env` แล้ว `app-install` ไฟล์เดิมซ้ำ ไม่ต้อง build

`SITE_URL` ฝังตอน build (ว่าง = เว็บจริง index ได้ สคริปต์จึงบังคับใส่) ถ้าเปลี่ยนโดเมนหน้าร้านต้อง build ใหม่

## WordPress (นานๆ ครั้ง ข้อมูลบน server จะถูกทับด้วยของ Mac)

```
scripts/wp-dev-package.sh                                      # dump DB + wp-content จาก dev บน Mac -> dist/wp-dev-<เวลา>.tar.gz
scp dist/wp-dev-<เวลา>.tar.gz $H:/home/webdev/rea/
ssh $H "STACK_ROOT=/home/webdev/rea/dev-stack /home/webdev/rea/dev-stack/dev-stack.sh install /home/webdev/rea/wp-dev-<เวลา>.tar.gz --replace"
```

`--replace` สำรอง MariaDB + Postgres + uploads ไว้ที่ `dev-stack/backups/` ก่อนทับ กู้ด้วย `restore-db <ไฟล์>`
install จะเปลี่ยน URL ในฐานข้อมูลจาก `http://localhost:8081` เป็น `WP_PUBLIC_URL` เอง
เปลี่ยน URL ของ WordPress ทีหลัง: แก้ `WP_PUBLIC_URL` ใน `.env` แล้ว `docker compose run --rm --no-deps --entrypoint wp wp-cli --path=/var/www/html search-replace <เดิม> <ใหม่> --all-tables-with-prefix --precise --skip-columns=guid` ตามด้วย `dev-stack.sh up` และ `wp cache flush`
คำสั่งอื่น: `dev-stack.sh status | backup | up | down | logs [service]`

## ค่าที่ต้องสัมพันธ์กัน

- `REA_AUTH_SECRET` ใน `.env` = ใน `app.env` (app-install เช็กให้)
- `app.env`: `DATABASE_URL=...@rea-dev-postgres:5432/rea`, `REDIS_URL=...@rea-dev-redis:6379/0`, `WOOCOMMERCE_BASE_URL=http://rea-dev-web`, `SITE_URL`/`PUBLIC_URL`/`FRONTEND_URL=https://dev.1577shop.net`, `GTM_ID` ว่างเสมอ (PDPA)
- `.env`: `REA_BACKEND_URL=http://rea-dev-backend:8080` (plugin ส่ง webhook แจ้งเตือน), `REA_FRONTEND_URL=https://dev.1577shop.net`
- backend นับชื่อที่ไม่มีจุด (ชื่อ container) เป็นเครือข่ายภายใน จึงเปิด login และ OTP จำลอง (`REA_OTP_MODE=mock`, รหัส 123456) กับ `http://rea-dev-web` ได้ (commit `de75885`) โดเมนจริงยังถูกกัน

## บทเรียนรอบแรก

- path ของ bind mount ต้องเป็น path ของเครื่องแม่ (`HOST_STACK_ROOT`) และพอร์ต `127.0.0.1` ที่ publish อยู่บนเครื่องแม่ container ssh เข้าไม่ถึง จึงใช้ชื่อบน network ร่วมแทน และ health check ทำจากใน container
- `network` ที่ไม่ตั้ง `external: true` compose จะสร้างใหม่ชื่อ `<project>_<ชื่อ>` แทนการใช้ตัวที่มีอยู่
- `command:` ของ compose ที่เป็นข้อความบรรทัดเดียวจะถูกตัดเป็นหลายคำ คำสั่ง `sh -c` ต้องเขียนเป็น list หนึ่งช่อง
- healthcheck.sh ของ MariaDB 10.6.13 ใช้ไม่ได้ (ไม่มี user ให้) ใช้ `mysqladmin ping -h 127.0.0.1`
- rule ใน tunnel ที่ชี้ชื่อสั้น `web` พังเมื่อเปลี่ยนชื่อ service ของแอปเป็น `frontend` (ดูหัวข้อ Cloudflare)
