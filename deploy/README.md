# Triển khai KT HKD lên VPS

Trang chạy: https://kthkd.ketoan.net.vn. VPS dùng chung với các ứng dụng khác (Ubuntu 22.04, Docker).

| Thành phần | Vị trí |
|---|---|
| Thư mục ứng dụng | `/opt/ketoanhkd` (`docker-compose.yml`, `.env` chmod 600) |
| Container | `ketoanhkd-web` (127.0.0.1:8098), `ketoanhkd-db` (Postgres 17, 127.0.0.1:5435), `ketoanhkd-cron` |
| Dữ liệu | volume `ketoanhkd-pgdata` — **không** chạy `docker compose down -v` |
| HTTPS | Caddy dùng chung `/opt/caddy/Caddyfile`, khối `kthkd.ketoan.net.vn` |
| Email nhắc | `ketoanhkd-cron` gọi `/api/cron/reminders` lúc 8:00 giờ VN mỗi ngày |

Đăng nhập máy chủ bằng khóa SSH: `ssh -i ~/.ssh/kthkd_vps root@42.96.2.64`.

## Cập nhật phiên bản mới

VPS ít RAM (2 GB, 1 CPU) nên build image trên máy cá nhân rồi chuyển lên:

```bash
docker build --platform linux/amd64 -t ketoanhkd-web:latest .
docker save ketoanhkd-web:latest | gzip -1 | ssh -i ~/.ssh/kthkd_vps root@42.96.2.64 'gunzip | docker load'
ssh -i ~/.ssh/kthkd_vps root@42.96.2.64 'cd /opt/ketoanhkd && docker compose up -d web'
```

Migration CSDL tự chạy khi web khởi động. Nếu sửa `deploy/docker-compose.yml`, chép lại lên `/opt/ketoanhkd/` trước khi `up -d`.

## Bật gửi email thật / đọc PDF bằng AI

Thêm vào `/opt/ketoanhkd/.env` rồi chạy `docker compose up -d web`:

```
SMTP_HOST=...
SMTP_PORT=587
SMTP_USER=...
SMTP_PASS=...
MAIL_FROM=KT HKD <no-reply@ketoan.net.vn>
AI_GATEWAY_API_KEY=...
```

Chưa có `SMTP_HOST` thì email nhắc chỉ ghi nhật ký, không gửi.

## Sao lưu

```bash
ssh -i ~/.ssh/kthkd_vps root@42.96.2.64 'docker exec ketoanhkd-db pg_dump -U ketoanhkd ketoanhkd | gzip' > ketoanhkd-$(date +%F).sql.gz
```
