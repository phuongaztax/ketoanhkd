# Triển khai KT HKD lên VPS

Trang chạy: https://kthkd.ketoan.net.vn. VPS dùng chung với các ứng dụng khác (Ubuntu 22.04, Docker).

| Thành phần | Vị trí |
|---|---|
| Thư mục ứng dụng | `/opt/ketoanhkd` (`docker-compose.yml`, `.env` chmod 600) |
| Container | `ketoanhkd-web` (127.0.0.1:8098), `ketoanhkd-db` (Postgres 17, 127.0.0.1:5435), `ketoanhkd-cron`, `ketoanhkd-backup`, `ketoanhkd-offsite` |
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

## Sao lưu tự động

Container `ketoanhkd-backup` (script `sao-luu.sh`) sao lưu CSDL:

- Ngay khi khởi động và vào **00:00, 06:00, 12:00, 18:00** giờ VN → mất tối đa 6 giờ dữ liệu nếu có sự cố.
- Mỗi bản được đọc thử trước khi giữ; bản hỏng bị bỏ và ghi `LỖI` vào log.
- `backups/ngay/`: giữ 30 ngày. `backups/thang/`: bản đầu mỗi tháng, giữ 13 tháng.
- `backups/lan-cuoi-thanh-cong.txt`: thời điểm sao lưu thành công gần nhất.

Kiểm tra: `docker logs ketoanhkd-backup --tail 5` và `cat /opt/ketoanhkd/backups/lan-cuoi-thanh-cong.txt`.

Sao lưu ngay (vd. trước khi cập nhật): `docker restart ketoanhkd-backup`.

Tải một bản về máy:

```bash
scp -i ~/.ssh/kthkd_vps root@42.96.2.64:/opt/ketoanhkd/backups/ngay/ketoanhkd_YYYYMMDD-HHMM.dump .
```

## Bản sao ngoài VPS — Google Drive

Container `ketoanhkd-offsite` (script `day-len-drive.sh`, rclone) đẩy `backups/ngay`, `backups/thang` lên thư mục
**KTHKD-SaoLuu** trong Google Drive lúc 00:30, 06:30, 12:30, 18:30 giờ VN.

- Dùng `copy` (không `sync`): xóa trên VPS không làm mất bản trên Drive. Drive giữ bản 6 giờ 90 ngày, bản tháng giữ mãi.
- Khóa Google ở `/opt/ketoanhkd/rclone/rclone.conf` (chmod 600), quyền `drive.file`: chỉ thấy file rclone tạo.
- Kiểm tra: `docker logs ketoanhkd-offsite --tail 5`, `cat /opt/ketoanhkd/rclone/lan-cuoi-day-len.txt`.
- Nếu log báo lỗi xác thực (khóa hết hạn/bị thu hồi): trên máy cá nhân chạy
  `rclone authorize drive <cấu hình base64url {"scope":"drive.file"}>`, ghi khóa mới vào `rclone.conf`, rồi `docker restart ketoanhkd-offsite`.
- **Trước 01/04/2027**: client_id dùng chung của rclone bị giới hạn mạnh — tạo client_id riêng
  (https://rclone.org/drive/#making-your-own-client-id), thêm `client_id`/`client_secret` vào `rclone.conf` rồi cấp quyền lại.

Khôi phục từ Drive: tải file `.dump` trong thư mục KTHKD-SaoLuu về, chép vào `/opt/ketoanhkd/backups/ngay/` rồi chạy `khoi-phuc.sh`.

## Khôi phục

```bash
cd /opt/ketoanhkd && sh khoi-phuc.sh backups/ngay/ketoanhkd_YYYYMMDD-HHMM.dump
```

Script kiểm tra file, hỏi xác nhận (gõ `CO`), tự sao lưu hiện trạng vào `backups/truoc-khoi-phuc-*.dump`, dừng web, khôi phục rồi bật lại web.
