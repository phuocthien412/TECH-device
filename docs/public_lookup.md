# Public Device Lookup Module (Hệ thống tra cứu thiết bị công khai)

Tài liệu này hướng dẫn về tính năng Tra cứu thiết bị không cần đăng nhập dành cho bộ phận kỹ thuật (Technical staff).

## 1. Tổng quan (Overview)

Tính năng này cho phép nhân viên tra cứu nhanh thông tin cơ bản của thiết bị thông qua Serial Number hoặc Tên thiết bị mà không cần thực hiện quy trình đăng nhập phức tạp.

- **URL truy cập**: `/lookup`
- **Mục tiêu**: Tốc độ (Speed), Đơn giản (Simplicity), Bảo mật (Security).
- **Thông tin hiển thị**: Serial Number, Tên thiết bị, Ngày bàn giao (Start Date).

### 1.1 Phạm vi Public vs Protected

- Public (không cần đăng nhập):
  - `https://warranty.aitc-jsc.com/lookup`
  - `GET /api/v1/srl/public/lookup/session`
  - `GET /api/v1/srl/public/lookup`
- Protected (giữ nguyên như cũ, cần đăng nhập/quyền tương ứng):
  - Toàn bộ route `/admin/*`
  - Toàn bộ route `/client/*`
  - Các API nội bộ khác ngoài nhóm `srl/public/lookup`

Ghi chú: Chính sách public chỉ áp dụng cho đúng trang tra cứu nhanh và 2 API của nó, không mở rộng sang các module khác.

## 2. Thiết kế (Design & UI)

Giao diện được thiết kế theo phong cách **Light Premium Theme (Indigo Accent)**:
- Nền sáng với gradient tinh tế.
- Sử dụng font **Inter** hiện đại.
- Hiệu ứng **Dark/Light Glassmorphism** nhẹ nhàng trên bảng và thanh tìm kiếm.
- **Animations**:
  - Fade-down cho tiêu đề.
  - Staggered Fade-up (hiệu ứng so le) cho từng hàng trong kết quả tìm kiếm.
  - Pulse hiệu ứng cho badge trạng thái hệ thống.

## 3. Bảo mật (Security Hardening)

Do đây là trang công khai (No Authentication), hệ thống đã triển khai 5 lớp bảo mật tuyệt đối để chống Spam và Scrapping dữ liệu:

### A. Rate Limiting & IP Ban (Giới hạn tần suất)
- **Cơ chế**: Sliding-window theo IP.
- **Giới hạn**: Tối đa **20 requests / 60 giây**.
- **IP Ban**: Nếu một IP vi phạm giới hạn này quá 3 lần, hệ thống sẽ tự động chặn (Ban) IP đó trong **30 phút**.

### B. HttpOnly Lookup Session Cookie
- Khi mở trang `/lookup`, frontend sẽ xin một session ngắn hạn từ backend qua endpoint `GET /api/v1/srl/public/lookup/session`.
- Backend phát cookie `lookup_session` dạng `HttpOnly`, `Secure` và `SameSite` phù hợp môi trường triển khai.
- Cookie này không xuất hiện trong JavaScript bundle, không thể đọc trực tiếp bằng JS và không cần nhúng secret vào frontend.
- Backend chỉ chấp nhận yêu cầu lookup khi cookie session còn hạn.

### C. Honey Pot (Bẫy Bot/Crawl)
- Một ô nhập liệu ẩn tên là `email` được thêm vào giao diện. Người dùng bình thường sẽ không thấy, nhưng các bot tự động thường sẽ điền vào mọi ô chúng tìm thấy. Nếu ô này có dữ liệu, Backend sẽ từ chối request ngay lập tức (Error 403).

### D. Query Sanitization (Lọc từ khóa)
- Chỉ chấp nhận các ký tự an toàn: Chữ cái, số, dấu gạch ngang, dấu chấm, dấu hai chấm, **dấu ngoặc đơn `()`**, và **dấu cộng `+`**.
- Giới hạn độ dài:
  - Tổng chuỗi tìm kiếm: Tối đa **300 ký tự** (Cấu hình qua `LOOKUP_QUERY_MAX_LEN`).
  - Số lượng từ: Tối đa **20 từ** (Cấu hình qua `LOOKUP_MAX_TERMS`).
  - Độ dài mỗi từ: Tối đa **100 ký tự** (Cấu hình qua `LOOKUP_MAX_TERM_LEN`).

### E. Result Capping (Giới hạn kết quả)
- Hệ thống chỉ trả về tối đa **50 kết quả** cho mỗi lần tìm kiếm. Điều này ngăn chặn việc "dump" toàn bộ database ra ngoài.

## 4. Hướng dẫn kỹ thuật (Technical Info)

### Frontend
- **Component**: `src/modules/public/PublicLookupPage.tsx`
- **Styling**: `src/styles/public-lookup.css`
- **Security**: Frontend khởi tạo session qua endpoint `/api/v1/srl/public/lookup/session` và gọi lookup với `withCredentials`.

### Backend
- **Router**: `app/routers/srl.py`
- **Core Security**: `app/core/security.py` chứa logic xử lý Rate Limit và Sanitizer dùng chung.
- **Config**: `app/core/config.py` định nghĩa các tham số bảo mật.

## 5. Hướng dẫn triển khai VPS (Deployment Guide)

Để đưa tính năng này ra môi trường Public VPS an toàn, cần thực hiện các cấu hình sau:

### A. Cấu hình Biến môi trường (.env)

**Backend (.env)**:
- Cấu hình thời hạn session lookup: `LOOKUP_SESSION_TTL_MINUTES=30`
- Cấu hình các giới hạn tìm kiếm: `LOOKUP_QUERY_MAX_LEN=300`, `LOOKUP_MAX_TERMS=20`, `LOOKUP_MAX_TERM_LEN=100`.
- Cập nhật `BACKEND_CORS_ORIGINS` bao gồm domain của Frontend.
- Đảm bảo `DEBUG_MODE=False`.

**Frontend (.env)**:
- Cấu hình API URL: `VITE_FILE_BASE_URL=https://api.yourdomain.com`
- Không cần cấu hình `VITE_LOOKUP_TOKEN` nữa.

### B. Cấu hình Nginx (Reverse Proxy)

Bắt buộc phải cấu hình Nginx để gửi đúng địa chỉ IP thực của người dùng cho Backend (giúp bộ lọc Rate Limit hoạt động chính xác).

```nginx
location /api/v1/srl/public/ {
    proxy_pass http://localhost:55001; # Port nội bộ Backend
    proxy_set_header Host $host;
    proxy_set_header X-Real-IP $remote_addr;
    proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
    proxy_set_header X-Forwarded-Proto $scheme;
}
```

### C. SSL / HTTPS (Quan trọng nhất)

- **Bắt buộc**: Phải cài đặt SSL (vd: Let's Encrypt) để mã hóa dữ liệu.
- Nếu không có HTTPS, cookie `Secure` sẽ không hoạt động đúng và phiên tra cứu sẽ kém an toàn.

### D. Giới hạn IP (Tùy chọn)

Nếu trang này chỉ dành cho nhân viên kỹ thuật từ xa cố định, có thể cấu hình Nginx để chỉ cho phép các dải IP được phép (Whitelist) truy cập vào URL `/lookup`.

---
*Cập nhật lần cuối: 02/04/2026*
