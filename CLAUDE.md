# KeToanHKD

Web ứng dụng kế toán cho hộ kinh doanh (HKD).

> **Trạng thái:** Khởi tạo. Chưa có đặc tả — mọi thư mục đang để rỗng.
> Chưa chọn tech stack. Không tự ý scaffold framework hay viết code nghiệp vụ khi chưa có đặc tả trong `docs/specs/`.

## Cấu trúc thư mục

```
.
├── CLAUDE.md              # Hướng dẫn cho Claude (file này)
├── .claude/
│   ├── settings.json      # Cấu hình dự án dùng chung (commit)
│   ├── settings.local.json# Cấu hình cá nhân (KHÔNG commit)
│   ├── commands/          # Slash command riêng của dự án (*.md)
│   ├── agents/            # Subagent riêng của dự án (*.md)
│   ├── skills/            # Skill riêng của dự án (<tên>/SKILL.md)
│   └── hooks/             # Script hook được gọi từ settings.json
├── docs/
│   ├── specs/             # Đặc tả nghiệp vụ / chức năng
│   └── decisions/         # Ghi chép quyết định kiến trúc (ADR)
├── src/                   # Mã nguồn ứng dụng
├── public/                # Tài nguyên tĩnh
├── tests/                 # Kiểm thử
└── scripts/               # Script tiện ích (build, seed, migrate...)
```

## Quy tắc làm việc

- Ngôn ngữ trao đổi và tài liệu: **tiếng Việt**. Tên biến, hàm, file trong code: tiếng Anh.
- Đọc `docs/specs/` trước khi làm bất kỳ tính năng nào; nếu đặc tả thiếu hoặc mâu thuẫn, hỏi lại thay vì tự giả định.
- Quyết định kiến trúc quan trọng (chọn stack, CSDL, cách xác thực...) ghi thành một file trong `docs/decisions/` (`NNNN-tieu-de.md`).
- Không commit bí mật (`.env`, khóa API, `.claude/settings.local.json`).

## Nghiệp vụ (cần bổ sung)

<!-- Điền khi có đặc tả: phạm vi sổ sách HKD, phương pháp tính thuế, mẫu biểu, báo cáo... -->

## Tech stack (cần bổ sung)

<!-- Điền khi đã chọn: framework, CSDL, hosting... -->

## Lệnh thường dùng (cần bổ sung)

<!-- Ví dụ: cài đặt, chạy dev, build, test, lint -->
