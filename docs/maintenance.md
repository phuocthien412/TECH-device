# Tài liệu Bảo trì Hệ thống (Maintenance Mode)

Tài liệu này mô tả chi tiết cơ chế hoạt động, cấu hình và cách triển khai tính năng **Maintenance Mode (Lockdown)** cho dự án NEXUS CORE.

---

## 1. Cơ chế hoạt động (High-level)

Hệ thống hỗ trợ chế độ **Lockdown**, cho phép quản trị viên tạm thời chặn truy cập từ người dùng vãng lai để xử lý kỹ thuật hoặc cập nhật dữ liệu.

### Chế độ hoạt động:
- **Lockdown OFF (Mặc định):** Hệ thống hoạt động bình thường, tất cả người dùng có thể truy cập các route công khai và riêng tư.
- **Lockdown ON:** Backend sẽ kích hoạt middleware chặn mọi request đến API (trừ các route ngoại lệ). Chỉ những người dùng sau đây mới có thể tiếp tục sử dụng hệ thống:
    1.  Người dùng đã đăng nhập (có JWT token hợp lệ).
    2.  Yêu cầu đến từ các **IP Tin cậy (Trusted IPs)** đã được cấu hình trước.

### Phản ứng phía Frontend:
Khi hệ thống đang ở chế độ Lockdown và người dùng không đủ điều kiện truy cập, Backend sẽ trả về mã lỗi **503 Service Unavailable**. Axios client của Frontend sẽ nhận diện lỗi này và tự động chuyển hướng người dùng đến trang `/503` (Trang thông báo bảo trì).

---

## 2. Triển khai Backend (FastAPI)

### Middleware (`app/main.py`)
Middleware `lockdown_middleware` xử lý mọi request đến `/api/v1/`:
- **Ngoại lệ:** Các route `/auth`, `/health`, và bản thân `/admin/maintenance` luôn được cho phép để admin có thể đăng nhập và tắt chế độ bảo trì.
- **Xác thực:**
    - Kiểm tra IP: Sử dụng header `X-Forwarded-For` để lấy địa chỉ IP thực của client khi đứng sau proxy.
    - Kiểm tra JWT: Xác thực token trong header `Authorization`.
- **Ghi log:** Nếu `logging_enabled` được bật, hệ thống ghi log mọi request bị chặn (`BLOCK`) và các request thành công (`ALLOW`).
- **Debounce:** Các log `ALLOW` được debounce 5 phút (`MAINTENANCE_ALLOW_LOG_DEBOUNCE_SECONDS`) để tránh làm tràn database.

### API Endpoints (`app/routers/maintenance.py`)
Mọi endpoint yêu cầu quyền `maintenance.manage`.

| Method | Endpoint | Mô tả |
| :--- | :--- | :--- |
| **GET** | `/admin/maintenance` | Lấy cấu hình bảo trì hiện tại |
| **PATCH** | `/admin/maintenance` | Cập nhật cấu hình (bật/tắt lockdown, logging) |
| **POST** | `/admin/maintenance/trusted-ips` | Thêm một IP vào danh sách trắng |
| **DELETE** | `/admin/maintenance/trusted-ips/{ip}` | Xóa IP khỏi danh sách trắng |
| **GET** | `/admin/maintenance/logs` | Lấy lịch sử truy cập (hỗ trợ phân trang, lọc theo action) |

---

## 3. Triển khai Frontend (React)

### Xử lý lỗi toàn cục (`src/api/axiosClient.ts`)
Sử dụng interceptor để bắt lỗi 503:
```typescript
if (error.response?.status === 503) {
    if (window.location.pathname !== '/503') {
        window.location.href = '/503';
    }
}
```

### Trang quản trị (`src/modules/admin/MaintenancePage.tsx`)
Cung cấp giao diện cho Super Admin để:
- **System Control:** Gạt switch để bật/tắt Lockdown toàn hệ thống.
- **IP Whitelist:** Quản lý danh sách IP được ưu tiên. Form thêm IP luôn hiển thị theo dạng cột (3 hàng) trên mọi thiết bị.
- **Live Traffic Monitor:** Theo dõi log truy cập thời gian thực, có chế độ tự động làm mới mỗi 1.5 giây.

### Responsive Design
Hệ thống UI được tinh chỉnh đặc biệt cho thiết bị di động:
- Ẩn các cột ít quan trọng trên mobile (Method, Route, Reason) để bảng Log không bị tràn.
- Sidebar Dashboard tự động chuyển về dạng tĩnh (bỏ `sticky`) trên Tablet/Mobile.
- Các button và form input được tối ưu Full-width trên màn hình nhỏ.

---

## 4. Cấu trúc Dữ liệu (MongoDB)

### Collection: `system_configs`
Lưu document với `key: "maintenance"`:
```json
{
  "key": "maintenance",
  "lockdown_enabled": boolean,
  "lockdown_enabled_at": datetime,
  "lockdown_enabled_by": string (email),
  "trusted_ips": [
    { "ip": string, "label": string, "added_at": datetime, "added_by": string }
  ],
  "logging_enabled": boolean,
  "log_max_size_mb": number,
  "log_max_archives": number
}
```

### Collection: `maintenance_logs`
Lưu trữ lịch sử truy cập:
```json
{
  "ts": datetime,
  "action": "BLOCK" | "ALLOW",
  "ip": string,
  "method": string,
  "route": string,
  "user": string | null,
  "reason": string
}
```

---

## 5. Checklist Triển khai / Reuse

1. **Backend:**
   - [ ] Đảm bảo `lockdown_middleware` được đăng ký trong `app/main.py`.
   - [ ] Kiểm tra biến môi trường `MAINTENANCE_ALLOW_LOG_DEBOUNCE_SECONDS` trong `.env`.
   - [ ] Cấu hình quyền `maintenance.manage` cho Role Admin.

2. **Frontend:**
   - [ ] Thêm route `/503` trỏ tới `ServiceUnavailable` trong `App.tsx`.
   - [ ] Thêm route quản trị `/admin/settings/maintenance` trong `AdminLayout`.
   - [ ] Kiểm tra Axios client đã xử lý redirect khi gặp mã lỗi 503.

3. **Database:**
   - [ ] (Tùy chọn) Chèn bản ghi mặc định vào `system_configs` nếu không muốn hệ thống tự khởi tạo khi gọi API lần đầu.