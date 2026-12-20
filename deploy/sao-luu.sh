#!/bin/sh
# Sao lưu CSDL KT HKD (chạy trong container ketoanhkd-backup, image postgres:17-alpine).
# - Chạy ngay khi container khởi động, sau đó vào 00:00, 06:00, 12:00, 18:00 giờ VN.
# - Mỗi bản được đọc thử (pg_restore -l) trước khi giữ; bản hỏng bị bỏ và ghi LỖI.
# - Giữ bản 6 giờ trong 30 ngày (ngay/), bản đầu mỗi tháng trong 13 tháng (thang/).
# - Ghi thời điểm thành công gần nhất vào lan-cuoi-thanh-cong.txt.
set -u
DIR=/backups
mkdir -p "$DIR/ngay" "$DIR/thang"

backup() {
  f="$DIR/ngay/ketoanhkd_$(date +%Y%m%d-%H%M).dump"
  if pg_dump -Fc -f "$f.tmp" && pg_restore -l "$f.tmp" >/dev/null && mv "$f.tmp" "$f"; then
    echo "$(date '+%F %T') sao lưu xong $f ($(du -h "$f" | cut -f1))"
    m="$DIR/thang/ketoanhkd_$(date +%Y%m).dump"
    [ -f "$m" ] || cp "$f" "$m"
    date '+%F %T' > "$DIR/lan-cuoi-thanh-cong.txt"
  else
    rm -f "$f.tmp"
    echo "$(date '+%F %T') LỖI sao lưu" >&2
  fi
  find "$DIR/ngay" -name 'ketoanhkd_*.dump' -mtime +30 -delete
  find "$DIR/thang" -name 'ketoanhkd_*.dump' -mtime +400 -delete
}

backup
while true; do
  now=$(date +%s)
  h=$(date +%H | sed 's/^0//')
  next_h=$(( (h / 6 + 1) * 6 ))
  next=$(( $(date -d "$(date +%F) 00:00" +%s) + next_h * 3600 ))
  [ "$next" -le "$now" ] && next=$(( now + 60 ))
  sleep $(( next - now ))
  backup
done
