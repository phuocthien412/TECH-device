# JWT Secret Rotation Runbook

Tài liệu này mô tả cách xoay `SECRET_KEY` an toàn mà không làm ngắt phiên người dùng ngay lập tức.

## 1. Mục tiêu

- Tạo `SECRET_KEY` đủ mạnh, không hardcode trong repo.
- Cho phép verify token cũ trong một thời gian chuyển tiếp.
- Giữ `SMTP_ENCRYPTION_KEY` ổn định để không làm hỏng dữ liệu SMTP đã mã hóa.

## 2. Biến môi trường liên quan

- `SECRET_KEY`: key hiện tại dùng để ký JWT mới.
- `SECRET_KEY_PREVIOUS_KEYS`: danh sách key cũ, phân tách bằng dấu phẩy, chỉ dùng để verify token trong giai đoạn chuyển tiếp.
- `SMTP_ENCRYPTION_KEY`: key riêng cho mã hóa SMTP at rest.

## 3. Chu kỳ rotate khuyến nghị

- 60 đến 90 ngày một lần.
- Giữ key cũ trong `SECRET_KEY_PREVIOUS_KEYS` ít nhất bằng vòng đời refresh token dài nhất.
- Với cấu hình hiện tại, nên giữ key cũ tối thiểu 7 ngày trước khi xóa.

## 4. Quy trình rotate

### Bước 1: Sinh secret mới

Chạy:

```powershell
python backend/scripts/generate_secrets.py
```

Nếu muốn điền sẵn key cũ vào output:

```powershell
python backend/scripts/generate_secrets.py --previous-key "<old-secret-key>"
```

### Bước 2: Cập nhật `.env`

- Đặt `SECRET_KEY` = giá trị mới.
- Đặt `SECRET_KEY_PREVIOUS_KEYS` = `SECRET_KEY` cũ.
- Giữ `SMTP_ENCRYPTION_KEY` nguyên nếu không có nhu cầu re-encrypt SMTP secrets.

Ví dụ:

```dotenv
SECRET_KEY=<new-secret>
SECRET_KEY_PREVIOUS_KEYS=<old-secret>
SMTP_ENCRYPTION_KEY=<stable-smtp-key>
```

### Bước 3: Deploy

- Restart backend sau khi cập nhật env.
- Kiểm tra login, refresh token, logout, và các route auth chính.

### Bước 4: Chờ hết token cũ

- Chờ hết vòng đời refresh token tối đa.
- Với cấu hình hiện tại là 7 ngày, nên giữ key cũ ít nhất 7 ngày.

### Bước 5: Dọn key cũ

- Xóa key cũ khỏi `SECRET_KEY_PREVIOUS_KEYS`.
- Deploy lại backend.

## 5. Checklist an toàn

- Không commit secret thật lên git.
- Không dùng chung `SECRET_KEY` cho mục đích khác ngoài JWT.
- Không rotate `SMTP_ENCRYPTION_KEY` cùng lúc với `SECRET_KEY` nếu chưa có kế hoạch re-encrypt dữ liệu SMTP.
- Lưu lịch rotate vào changelog hoặc ticket vận hành.

## 6. Gợi ý triển khai thực tế

- Dev/local: dùng secret khác nhau cho từng máy.
- VPS/production: lưu secret trong secret manager hoặc biến môi trường của Docker/Compose, không để trong file mẫu.
- Nếu dùng CI/CD, lưu key mới vào secret storage trước khi deploy.
