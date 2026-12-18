# Jenkins สำหรับ REA

ชุดนี้ใช้รัน Jenkins controller บน Docker (Colima) สำหรับ build และ deploy โปรเจกต์ REA Jenkins เปิดเฉพาะ localhost พอร์ต 8085

## ไฟล์ลับที่ต้องเตรียมใน REA_CI_DIR

- `jenkins_admin_password` รหัสผ่านผู้ใช้ admin
- `sim_deploy_ed25519` คีย์ SSH ส่วนตัวสำหรับ deploy (deploy)
- `env.prod.sim` ไฟล์ `.env.prod` สำหรับ environment production
- `line_channel_token` อาจเป็นค่าว่างได้ (สคริปต์แจ้งเตือนจะข้ามเมื่อว่าง)
- `line_target_id` อาจเป็นค่าว่างได้

## การเริ่มใช้งาน

```
cp .env.example .env
docker compose up -d --build
```

เปิด http://localhost:8085 เข้าสู่ระบบด้วยผู้ใช้ admin และรหัสผ่านจากไฟล์ `jenkins_admin_password`

## การ reload Configuration as Code

หลังจากแก้ไข `casc/jenkins.yaml` ให้ไปที่ Manage Jenkins > Configuration as Code > Reload

## คำเตือน

- การ mount `docker.sock` ทำให้ Jenkins มีสิทธิ์ควบคุม Docker daemon ใน VM อย่างเต็มรูปแบบ ห้ามรันคำสั่ง `docker system prune` ใน pipeline และต้องลบเฉพาะ image ที่ขึ้นต้นด้วย `rea-*` เท่านั้น
- ไฟล์ credential และ secret ต้องไม่ถูก commit เข้า repository
