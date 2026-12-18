# คู่มือการใช้งาน Jenkins และการ deploy

## ภาพรวม

Jenkins (Docker บน Mac) build บน Mac แล้วส่ง image ขึ้น registry จากนั้น SSH ไป server ให้ pull และรัน compose

ตารางผัง branch:

| Branch | Target | เงื่อนไข |
|--------|--------|----------|
| dev | sim | deploy อัตโนมัติ |
| prod | prod | ต้องกดอนุมัติ |
| main / hotfix/* | - | CI อย่างเดียว |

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

| ID | ชนิด | มาจากไหน |
|----|------|----------|
| `sim-deploy-ssh` | SSH private key | ไฟล์ `~/.rea-ci/sim_deploy_ed25519` |
| `env-prod-sim` | Secret file | ไฟล์ `~/.rea-ci/env.prod.sim` |
| `line-channel-token` | String | ไฟล์ `~/.rea-ci/line_channel_token` |
| `line-target-id` | String | ไฟล์ `~/.rea-ci/line_target_id` |

ที่ต้องเพิ่มเองสำหรับ prod:

| ID | ชนิด | หมายเหตุ |
|----|------|----------|
| `prod-deploy-ssh` | SSH private key | username `deploy` |
| `env-prod` | Secret file | ไฟล์ `.env` ของ prod |
| `ghcr-push` | Username + password | GitHub token (สิทธิ push) |
| `ghcr-pull` | Username + password | GitHub token (สิทธิ pull) |

## ตั้งค่า LINE OA

ใส่ channel access token ลงไฟล์ `~/.rea-ci/line_channel_token` และ user ID ลงไฟล์ `~/.rea-ci/line_target_id` (บรรทัดเดียวไม่มีเว้นวรรค)  
แล้ว reload JCasC (Manage Jenkins > Configuration as Code > Reload หรือ restart container)  
แล้วรัน job `rea-notify-test`  
เปลี่ยน OA = แก้สองไฟล์นี้แล้ว reload  
แก้ใน UI จะถูกเขียนทับเมื่อ reload  
ห้าม commit ไฟล์เหล่านี้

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

- flow `dev -> prod`: push ไป `dev` auto deploy sim, push ไป `prod` ต้องกดอนุมัติ
- hotfix: แตกจาก `prod` -> แก้ -> merge เข้า `prod` -> merge กลับ `dev`
- rollback: job `rea-rollback` เลือก `TARGET` ใส่ `TAG` หรือเว้นว่างเพื่อย้อนไป tag ก่อนหน้า
- e2e: job `rea-e2e` กดรันเองเท่านั้น
- ดูสถานะบน server:  
  `ssh deploy@HOST 'cd rea/<project> && PROJECT=<project> REGISTRY=<registry> ./deploy-remote.sh status'`
- rollback ฉุกเฉินบน server: `./deploy-remote.sh rollback` โดยไม่ต้องใช้ Jenkins

## ข้อควรระวัง

- Mac ต้องเปิดอยู่ตอน deploy
- Jenkins คุม `docker.sock` ได้เต็ม ห้าม `docker system prune`
- ไฟล์ใน `~/.rea-ci` ห้าม commit
- repo เป็น public ห้ามใส่ความลับในไฟล์ใน repo
- Jenkins ดึงจาก `file:///repo` ตอนจำลอง (ตั้งใน `ci/jenkins/.env`: `REA_GIT_URL`, `REA_REPO_DIR`, `JENKINS_EXTRA_JAVA_OPTS`) เปลี่ยนเป็น URL GitHub เมื่อ push
- ใน zsh ใช้ `${var}` เสมอเมื่อต่อ `:` หลังตัวแปร เพราะ `$r:t` จะถูกตีเป็น modifier
