#!/bin/sh
# Khôi phục CSDL KT HKD từ một bản sao lưu. Chạy trên VPS trong /opt/ketoanhkd:
#   sh khoi-phuc.sh backups/ngay/ketoanhkd_YYYYMMDD-HHMM.dump
# Trước khi ghi đè, tự sao lưu hiện trạng vào backups/truoc-khoi-phuc-*.dump.
set -eu
cd "$(dirname "$0")"
FILE="${1:?Cách dùng: sh khoi-phuc.sh backups/ngay/ketoanhkd_YYYYMMDD-HHMM.dump}"
[ -f "$FILE" ] || { echo "Không thấy file $FILE"; exit 1; }
docker exec ketoanhkd-db pg_restore -l "/backups/${FILE#backups/}" >/dev/null || { echo "File sao lưu hỏng"; exit 1; }
printf "Ghi đè toàn bộ dữ liệu hiện tại bằng %s? Gõ CO để tiếp tục: " "$FILE"; read -r ok
[ "$ok" = "CO" ] || { echo "Đã hủy."; exit 1; }
SAFE="backups/truoc-khoi-phuc-$(date +%Y%m%d-%H%M%S).dump"
docker exec ketoanhkd-db pg_dump -U ketoanhkd -Fc -f "/backups/${SAFE#backups/}" ketoanhkd
echo "Đã sao lưu hiện trạng: $SAFE"
docker compose stop web
docker exec ketoanhkd-db pg_restore -U ketoanhkd -d ketoanhkd --clean --if-exists --no-owner "/backups/${FILE#backups/}"
docker compose start web
echo "Khôi phục xong từ $FILE"
