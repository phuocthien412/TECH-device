# Tổng quan Hệ thống TECH-device

Tài liệu này tóm tắt kiến trúc kỹ thuật và cách vận hành của hệ thống TECH-device để phục vụ việc bàn giao và phát triển kế nhiệm.

---

## 1. Hệ thống Máy chủ (Backend - BE)

Hệ thống Backend (BE) được xây dựng rất bài bản và hiện đại. Dưới đây là tóm tắt chi tiết về kiến trúc và cách vận hành để bạn có thể bàn giao cho người code tiếp theo:

### 1.1. Công nghệ cốt lõi (Tech Stack)
*   **Ngôn ngữ**: Python 3.11.
*   **Framework**: **FastAPI** (Asynchronous) - giúp xử lý đồng thời nhiều request với hiệu suất cực cao.
*   **Web Server**: **Uvicorn** (chạy bên trong Docker).
*   **Cơ sở dữ liệu**: **MongoDB** (NoSQL), sử dụng thư viện `motor` để kết nối bất đồng bộ (Async). Cấu hình database nằm tại `app/core/database.py`.

### 1.2. Cấu trúc thư mục (backend/app/)
Mã nguồn được tổ chức theo module, rất dễ mở rộng:
*   **`main.py`**: Điểm khởi đầu của ứng dụng. Nơi cấu hình Middleware (CORS, Rate Limit, Maintenance), quản lý vòng đời ứng dụng (Lifespan) và đăng ký các Router.
*   **`core/`**: Chứa các cấu hình cốt lõi như `database.py` (quản lý kết nối và tạo Index), `config.py` (đọc biến môi trường), và `security.py` (xử lý JWT Token).
*   **`routers/`**: Chia các API theo nhóm chức năng (Ví dụ: auth, users, cmp, srl...).
*   **`services/`**: Chứa logic nghiệp vụ phức tạp (Business Logic) để giữ cho Router sạch sẽ (Ví dụ: Gửi email cảnh báo hết hạn).
*   **`models/` & `schemas/`**: Định nghĩa cấu trúc dữ liệu và xác thực đầu vào/đầu ra (sử dụng Pydantic).
*   **`prompts/`**: Chứa các mẫu prompt AI dùng cho tính năng "Nhập thông minh" (Smart Import).

### 1.3. Các tính năng hệ thống đặc biệt
*   **Hệ thống Lockdown (Bảo trì)**: Middleware kiểm tra cấu hình trong DB. Nếu bật chế độ bảo trì, chỉ các IP tin cậy hoặc người dùng đã đăng nhập mới có thể truy cập API.
*   **Rate Limiting**: Giới hạn số lượng request từ một IP để chống spam/tấn công brute-force.
*   **Quản lý tệp tin**: Chia làm 2 thư mục `static/` (file tĩnh hệ thống) và `uploads/` (file người dùng tải lên).
*   **Hệ thống Cảnh báo**: Có một scheduler chạy ngầm để quét và gửi email thông báo thiết bị sắp hết hạn.

### 1.4. Build & Deployment (Đóng gói và Triển khai)
*   **Docker**: Hệ thống đã được Docker hóa hoàn toàn qua `Dockerfile`.
*   **Base image**: `python:3.11-slim`. Port mặc định: `8000`.
*   **Dependencies**: Quản lý qua file `requirements.txt`.
*   **Biến môi trường**: Cấu hình file `.env` dựa trên `env example` (bao gồm URL MongoDB, Secret Key, cấu hình Mail...).

### 1.5. Ghi chú cho người kế nhiệm
*   **Database**: Khi thêm model mới, nên cập nhật Index trong `app/core/database.py` để đảm bảo tốc độ tìm kiếm.
*   **API Documentation**: FastAPI tự động tạo tài liệu API tại đường dẫn `/docs` (Swagger UI).
*   **Maintenance**: Nếu muốn sửa logic chặn IP hoặc cho phép truy cập khi bảo trì, hãy xem `lockdown_middleware` trong `main.py`.

---

## 2. Giao diện Người dùng (Frontend - FE)

### Công nghệ & Thư viện chủ chốt
*   **Core**: **React 19** + **TypeScript** + **Vite**.
*   **Quản lý Trạng thái & Data Fetching**:
    *   **TanStack Query (React Query) v5**: Xử lý gọi API, cache dữ liệu và đồng bộ hóa trạng thái server-client.
    *   **Zustand**: Quản lý state toàn cục siêu nhẹ cho thông tin người dùng và cấu hình ứng dụng.
*   **Giao diện & UI (Design System)**:
    *   **Custom UI System**: Hệ thống component (Button, Modal, Input, Card...) được xây dựng tùy chỉnh trong `src/components/ui/`, theo phong cách hiện đại và tối ưu hiệu suất.
    *   **Lucide React**: Bộ icon vector dạng SVG sắc nét.
    *   **SweetAlert2**: Xử lý các thông báo xác nhận và alert chuyên nghiệp.
    *   **Recharts**: Thư viện biểu đồ mạnh mẽ cho các trang báo cáo và dashboard.
*   **Xử lý Dữ liệu**:
    *   **TanStack Table v8**: Xử lý các bảng dữ liệu lớn, hỗ trợ ẩn hiện cột, sắp xếp và lọc.
    *   **ExcelJS & File-saver**: Xuất và xử lý dữ liệu file Excel trực tiếp tại trình duyệt.
    *   **Dayjs**: Thư viện xử lý thời gian nhẹ và chuẩn xác.
*   **Tiện ích khác**:
    *   **Axios**: HTTP Client với hệ thống Interceptors tự động xử lý Token và lỗi hệ thống.
    *   **i18next**: Hỗ trợ đa ngôn ngữ (Localization) toàn diện.
    *   **Dnd-kit**: Xử lý kéo thả (Drag & Drop) cho các tính năng sắp xếp.

### Tính năng kỹ thuật nổi bật
*   **Axios Client Thông minh**:
    *   **Auto Refresh Token**: Tự động gia hạn phiên làm việc khi token 401.
    *   **Maintenance Detection**: Tự động chuyển hướng sang trang 503 khi server bảo trì.
    *   **Request Deduplication**: Gộp các yêu cầu trùng lặp để tiết kiệm tài nguyên.
*   **Cấu trúc Module**: Chia rõ ràng thành `admin/` (Quản trị), `client/` (Khách hàng), và `auth/` (Xác thực).
*   **LocalStorage Persistence**: Ghi nhớ tùy chỉnh của người dùng (ví dụ: các cột được chọn trong bảng) để duy trì trải nghiệm qua các phiên làm việc.
*   **Xử lý Bất đồng bộ (Promise & Async/Await)**: Toàn bộ các thao tác gọi API và xử lý dữ liệu nặng đều được thực hiện bất đồng bộ. Điều này giúp giao diện luôn mượt mà (non-blocking), không bị treo trong lúc chờ phản hồi từ server.

---

## 3. Quy trình Triển khai & Bàn giao

1.  **Cài đặt**: Cần cài đặt Docker và Docker Compose.
2.  **Cấu hình**: Sao chép file `env example` thành `.env` ở cả thư mục `backend/` và `frontend/`.
3.  **Khởi chạy**: Dùng lệnh `docker-compose up --build`.

