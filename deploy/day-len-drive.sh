#!/bin/sh
# Đẩy bản sao lưu KT HKD lên Google Drive (container ketoanhkd-offsite, image rclone/rclone).
# - Chạy ngay khi khởi động, sau đó vào 00:30, 06:30, 12:30, 18:30 giờ VN (sau mỗi lần sao lưu).
# - "copy" (không "sync"): xóa trên VPS không làm mất bản trên Drive.
# - Trên Drive giữ bản 6 giờ 90 ngày (ngay/), bản hằng tháng giữ vĩnh viễn (thang/).
# - Cấu hình/khóa Google: /config/rclone.conf (quyền drive.file: chỉ thấy file rclone tạo).
set -u
DEST="gdrive:KTHKD-SaoLuu"

push() {
  if rclone copy /backups "$DEST" --include "ngay/**" --include "thang/**" --include "lan-cuoi-thanh-cong.txt" \
       --drive-use-trash=false --log-level NOTICE; then
    rclone delete "$DEST/ngay" --min-age 90d --drive-use-trash=false --log-level NOTICE
    date '+%F %T' > /config/lan-cuoi-day-len.txt
    echo "$(date '+%F %T') đã đẩy lên Google Drive ($DEST)"
  else
    echo "$(date '+%F %T') LỖI đẩy lên Google Drive" >&2
  fi
}

push
while true; do
  now=$(date +%s)
  off=$(( (now + 7 * 3600) % 86400 ))          # số giây kể từ 00:00 giờ VN
  next=1800                                     # 00:30, 06:30, 12:30, 18:30, 00:30 hôm sau
  while [ "$next" -le "$off" ]; do next=$(( next + 6 * 3600 )); done
  sleep $(( next - off ))
  push
done
