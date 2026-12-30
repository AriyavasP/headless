# คู่มือการใช้งาน Jenkins และการ deploy

## ภาพรวม

Jenkins (Docker บน Mac) build บน Mac แล้วส่ง image ขึ้น registry จากนั้น SSH ไป server ให้ pull และรัน compose

ตารางผัง branch:

| Branch | Target | เงื่อนไข |
|--------|--------|----------|
| prod | prod | ต้องกดอนุมัติ |
| dev / main / hotfix/* | - | CI อย่างเดียว |

หมายเหตุ: ตอนนี้ไม่มี branch ใด deploy ไป sim ถ้าต้องการให้ deploy กลับไป sim ให้เพิ่ม `"dev": "sim"` กลับใน `ci/targets.json`

ไฟล์ปลายทางทั้งหมดอยู่ที่ `ci/targets.json`

## ไฟล์ในโฟลเดอร์

- `Jenkinsfile` - pipeline หลักสำหรับ build และ deploy
- `Jenkinsfile.rollback` - job สำหรับ rollback
- `Jenkinsfile.e2e` - job รัน e2e (manual)
- `Jenkinsfile.notify-test` - job ทดสอบ LINE notify
- `scripts/deploy-remote.sh` - สคริปต์ deploy บน server
- `docker-compose.server.yml` - compose file สำหรับ server
- `ci/notify-line.sh` - สคริปต์ส่ง LINE push
- `ci/targets.json` - ไฟล์ config targets และ credentials
- `ci/jenkins/*` - Dockerfile, plugins, JCasC, compose

## เริ่ม/หยุดระบบ

```bash
cd ci/jenkins && docker compose up -d --build
```

Jenkins ที่ http://localhost:8085 user `admin` รหัสผ่านในไฟล์ `~/.rea-ci/jenkins_admin_password`

VM จำลอง: `colima start --profile prod-sim` (สร้างด้วย `--cpu 2 --memory 4 --disk 30 --vm-type vz --network-address`)

หลัง `colima start` ให้ตรวจ docker context ให้เป็น colima ด้วย `docker context use colima` เพราะ colima จะสลับ context ไป prod-sim เอง

## registry จำลอง

container `rea-registry` พอร์ต `5050`  
push จาก Jenkins ใช้ `localhost:5050`  
server จำลองดึงผ่าน `192.168.5.2:5050`

## Credentials

credential ทั้งหมดเก็บในหน้า Jenkins (Manage Jenkins > Credentials > System > Global) แบบเข้ารหัสใน volume `jenkins_home`
**ไม่ได้กำหนดใน JCasC และไม่มีไฟล์ความลับบนดิสก์** ยกเว้นรหัสผ่าน admin กับ SSH key ของ VM จำลองใน `~/.rea-ci`

| ID | ชนิด | สถานะ | หมายเหตุ |
|----|------|-------|----------|
| `sim-deploy-ssh` | SSH private key | มีแล้ว | key ของ VM จำลอง (user `deploy`) เก็บสำเนาที่ `~/.rea-ci/sim_deploy_ed25519` |
| `env-prod-sim` | Secret file | **ต้องเพิ่มเอง** | `.env` ของ sim อัปโหลดเข้า Jenkins ต้องมีก่อน deploy ไป sim ได้ |
| `line-channel-token` | Secret text | ต้องเพิ่มเอง (ถ้าจะแจ้ง LINE) | channel access token ของ OA ทดสอบ |
| `line-target-id` | Secret text | ต้องเพิ่มเอง (ถ้าจะแจ้ง LINE) | user ID ปลายทาง (ขึ้นต้นด้วย `U` ยาว 33 ตัว) |

หมายเหตุ: ไฟล์ `.env` ของ sim ถูกคัดลอกไปไว้บน VM จำลองที่ `~deploy/rea/rea-sim/.env` ด้วยทุกครั้งที่ deploy (เพราะ container ต้องใช้) credential จะอยู่ใน volume ของ Jenkins ตราบที่ไม่ลบ volume

ที่ต้องเพิ่มเองสำหรับ prod:

| ID | ชนิด | หมายเหตุ |
|----|------|----------|
| `prod-deploy-ssh` | SSH private key | username `deploy` |
| `env-prod` | Secret file | ไฟล์ `.env` ของ prod |
| `ghcr-push` | Username + password | GitHub token (สิทธิ push) |
| `ghcr-pull` | Username + password | GitHub token (สิทธิ pull) |

## ตั้งค่า LINE OA

เพิ่ม credential ในหน้า Jenkins (Manage Jenkins > Credentials > System > Global > Add Credentials) ชนิด Secret text สองตัว:
- ID `line-channel-token` ค่า = channel access token ของ OA ทดสอบ
- ID `line-target-id` ค่า = user ID ปลายทาง

แล้วรัน job `rea-notify-test` เพื่อทดสอบ (ถ้ายังไม่มีสอง credential นี้ job จะล้ม ส่วน pipeline หลักไม่ล้มเพราะการแจ้งเตือนถูกครอบด้วย try/catch)
เปลี่ยน OA = แก้ค่าของสอง credential นี้ในหน้า Jenkins ไม่ต้องแก้โค้ดหรือ reload
อย่าวางค่าเหล่านี้ในแชท ในไฟล์ใน repo หรือใน git

## เพิ่ม server จริง (prod)

1. บน server สร้าง user `deploy`: `adduser deploy`, `usermod -aG docker deploy` และติดตั้ง Docker + Compose ตรวจ `uname -m` ต้องเป็น `x86_64`
2. บน Mac สร้าง key ใหม่แยกจากของ sim:  
   `ssh-keygen -t ed25519 -f ~/.rea-ci/prod_deploy_ed25519 -C jenkins-prod-deploy`  
   แล้วส่งเฉพาะ `.pub` ให้ผู้ดูแล server ใส่ใน `~deploy/.ssh/authorized_keys`
3. ใส่ private key ใน Jenkins credential id `prod-deploy-ssh` และ `.env` ของ prod เป็น Secret file id `env-prod` และ token GHCR เป็น `ghcr-push`/`ghcr-pull`
4. แก้ `ci/targets.json` ช่อง `targets.prod.host` (และ registry ถ้าไม่ใช้ `ghcr.io/ariyavasp/headless`)
5. ทดสอบด้วย deploy ครั้งแรกจาก branch `prod` (จะหยุดรอกดอนุมัติ)  
   host key ถูกจำครั้งแรก (`accept-new`) ใน `known_hosts` ของ Jenkins  
   การจำลองไม่ครอบคลุม Cloudflare, DNS, HTTPS, WebSocket proxy, Omise webhook

## ใช้งานประจำวัน

- flow `dev -> prod`: push ไป `dev` รัน CI อย่างเดียว, staging deploy ด้วย job `rea-staging`, push ไป `prod` ต้องกดอนุมัติ
- hotfix: แตกจาก `prod` -> แก้ -> merge เข้า `prod` -> merge กลับ `dev`
- rollback: job `rea-rollback` เลือก `TARGET` ใส่ `TAG` หรือเว้นว่างเพื่อย้อนไป tag ก่อนหน้า
- e2e: job `rea-e2e` กดรันเองเท่านั้น
- ดูสถานะบน server:  
  `ssh deploy@HOST 'cd rea/<project> && PROJECT=<project> REGISTRY=<registry> ./deploy-remote.sh status'`
- rollback ฉุกเฉินบน server: `./deploy-remote.sh rollback` โดยไม่ต้องใช้ Jenkins

## deploy ขึ้น staging (กดรันเอง)

ขั้นตอนเต็มอยู่ที่ `ci/DEPLOY-STAGING.md` สั่ง job จาก terminal ได้ด้วย `python3 -I scripts/jenkins-staging.py BRANCH=dev CHECK_ONLY=true`

- Jenkins job `rea-staging` > Build with Parameters
- `BRANCH`: branch ที่จะ deploy (ค่าเริ่มต้น `main`)
- `CHECK_ONLY`: test, build และเชื่อมต่อ โดยไม่เปลี่ยนอะไรบน server
- `DEPLOY_PLUGIN`: deploy plugin `rea-auth` หรือไม่
- `RUN_TESTS`: รัน test หรือไม่
- `ALLOW_OLDER`: อนุญาตให้ deploy แม้ tag บน server ไม่ใช่ ancestor ของ HEAD
- Jenkins อ่าน repo ในเครื่อง (`file:///repo`) จึง deploy ได้เฉพาะงานที่ commit แล้ว ไม่ต้อง push ขึ้น GitHub
- อัปเดตเฉพาะ app (backend + storefront) และ plugin `rea-auth` ไม่แตะ WordPress data หรือ database ข้อมูลเช่น pricing rules และ gift products ต้องย้ายแยกเอง
- ตั้งค่าครั้งแรก: สร้าง Jenkins credential `staging-deploy-ssh` ชนิด SSH username with private key username `webdev` และไฟล์ `~/.rea-ci/staging_known_hosts` ด้วยคำสั่ง:
  ```bash
  ssh-keygen -F cicd.1577shop.net -f ~/.ssh/known_hosts | grep -v '^#' > ~/.rea-ci/staging_known_hosts
  ```
- rollback: app ใช้ `STACK_ROOT=/home/webdev/rea/dev-stack dev-stack/dev-stack.sh app-rollback` บน server ส่วน plugin ตัวก่อนอยู่ใน `dev-stack/backups/plugin-rea-auth-*.tar.gz` (ถ้า health check ล้มจะ restore กลับเอง)

## ข้อควรระวัง

- Mac ต้องเปิดอยู่ตอน deploy
- Jenkins คุม `docker.sock` ได้เต็ม ห้าม `docker system prune`
- ไฟล์ใน `~/.rea-ci` ห้าม commit
- repo เป็น public ห้ามใส่ความลับในไฟล์ใน repo
- Jenkins ดึงจาก `file:///repo` ตอนจำลอง (ตั้งใน `ci/jenkins/.env`: `REA_GIT_URL`, `REA_REPO_DIR`, `JENKINS_EXTRA_JAVA_OPTS`) เปลี่ยนเป็น URL GitHub เมื่อ push
- ใน zsh ใช้ `${var}` เสมอเมื่อต่อ `:` หลังตัวแปร เพราะ `$r:t` จะถูกตีเป็น modifier
