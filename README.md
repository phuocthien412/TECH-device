# 🛡️ NEXUS CORE: Modern Tech Project (ReactJS + Python FastAPI)

> **Version**: 4.3
> **Last Updated**: 2026-01-19
> **Docker Support**: Full Docker Compose Stack

> **Context ID:** PROJECT_NEXUS_2025
> **Status:** Active Development (Phase 1: Core Foundation)
> **Legacy Migration:** Chuyển đổi từ nền tảng PHP cũ sang kiến trúc **Headless Microservices** hiện đại.
> **AI Instruction:** Tài liệu này là "Single Source of Truth". Mọi AI Agent tham gia dự án cần đọc kỹ để hiểu nghiệp vụ CMP/HRM và tuân thủ quy tắc "Military Standard".

---

## 1. 📖 Triết lý & Tiêu chuẩn (Philosophy & Standards)

Dự án tuân thủ tuyệt đối tiêu chuẩn **"Military Standard"** (Tiêu chuẩn quân sự):
* **Robustness (Bền bỉ):** Hệ thống không bao giờ được crash (Fail-safe). Mọi Exception phải được bắt và wrap trong JSON chuẩn.
* **Strict Typing (Chặt chẽ):** Backend bắt buộc dùng Python Type Hints và Pydantic Models (No `Any`).
* **Traceability (Truy vết):** Mọi thay đổi thư viện phải được đóng băng (Freeze). Mọi file code phải có Header Version.
* **Scalability (Mở rộng):** Cấu trúc Database Schemaless (MongoDB) để phục vụ các trường động của Module so sánh (CMP) và Nhân sự (HRM).

---

## 2. 🛠️ Ngăn xếp Công nghệ (Tech Stack)

### 2.1. Backend (API Service)
* **Language:** **Python 3.12+** (Bắt buộc).
* **Framework:** **FastAPI** (Async, High Performance).
* **Database:** **MongoDB** (NoSQL - Document Store).
* **ODM:** **Beanie** (Asynchronous ODM based on Motor & Pydantic).
* **Security:** JWT (Access/Refresh Token), Bcrypt, OAuth2 Password Bearer.
* **Config:** `pydantic-settings` (Quản lý biến môi trường .env).

### 2.2. Frontend (Client & Admin Dashboard)
* **Runtime:** **Node.js v25** (Bleeding Edge - Theo yêu cầu).
* **Framework:** ReactJS (Vite Build Tool).
* **Language:** TypeScript (Khuyên dùng).
* **State Management:** Zustand hoặc Redux Toolkit.
* **UI Library:** Ant Design hoặc TailwindCSS + HeadlessUI.

---

## 3. 📦 Nghiệp vụ Cốt lõi (Core Business Modules)

### 3.1. Module CMP - *Isolated*
Module phức tạp nhất, thiết kế tách biệt để dễ bảo trì.
* **Smart Import Engine:** Upload hàng loạt file CSV/Excel. Backend dùng `Pandas` để làm sạch dữ liệu, tự động detect cấu trúc phân cấp (Indent) và mapping field.
* **Dual Mode Editor:**
    * *Visual Mode:* Sửa thông số trên giao diện form.
    * *Raw Mode:* Sửa trực tiếp cấu trúc JSON (Dành cho Power User).
* **Dynamic Attributes:** Không giới hạn số lượng trường thông số kỹ thuật (Schemaless).

### 3.2. Module HRM (Human Resource - Quản lý Nhân viên)
Hệ thống quản lý nhân sự với khả năng tùy biến cao.
* **Dynamic Fields (Tính năng lõi):** Cho phép Admin thêm các trường tùy biến cho nhân viên ngay trên UI (VD: Thêm trường "Chứng chỉ AWS", "Kỹ năng mềm") mà không cần sửa Code hay cấu trúc DB (tận dụng sức mạnh MongoDB).
* **Hồ sơ nhân sự:** Quản lý thông tin cơ bản, hợp đồng, lịch sử làm việc.
* **RBAC (Role-Based Access Control):** Phân quyền chi tiết (Admin, Manager, Staff).

### 3.3. Module Auth & System
* Authentication: Đăng nhập/Đăng ký/Refresh Token.
* Category Tree: Quản lý danh mục đa cấp.
* Brand Management: Quản lý thương hiệu.

---

## 4. 📂 Cấu trúc Thư mục (Project Structure)

Backend được tổ chức theo kiến trúc **Domain-Driven Design (DDD)** lai **Clean Architecture**.

```text
backend/
├── app/
│   ├── core/                  # HẠ TẦNG CỐT LÕI (Infrastructure)
│   │   ├── config.py          # Load .env (Pydantic Settings)
│   │   ├── security.py        # Logic Hash Pass & JWT
│   │   ├── response.py        # Wrapper API Response chuẩn (Generic)
│   │   └── exceptions.py      # Global Exception Handlers (Tấm chắn lỗi)
│   │
│   ├── models/                # DATABASE SCHEMAS (Beanie Documents)
│   │   ├── user.py            # User Model & Roles
│   │   ├── employee.py        # HRM Models
│   │   └── device.py          # CMP Models
│   │
│   ├── routers/               # API ENDPOINTS (Controllers)
│   │   ├── auth.py            # Login/Register
│   │   ├── employees.py       # API Nhân sự
│   │   └── cmp.py             # API So sánh & Import
│   │
│   ├── services/              # BUSINESS LOGIC (Xử lý phức tạp)
│   │   ├── importer.py        # Logic Pandas xử lý Excel/CSV
│   │ 
│   │
│   ├── schemas/               # Pydantic DTOs (Request/Response Model)
│   │   └── ...
│   │
│   ├── main.py                # Entry Point
│   └── __init__.py
│
├── .env                       # Biến môi trường (GitIgnore)
├── requirements.txt           # Danh sách thư viện (Frozen)
└── Dockerfile                 # Deployment Config
```

---

## 5. 📜 Quy tắc Phát triển (Development Rules) - BẮT BUỘC

### 5.1. Quy tắc Quản lý Thư viện (Dependency Management)
Để đảm bảo sự đồng nhất giữa môi trường Dev và Docker/Production:
* Sau khi cài bất kỳ thư viện mới nào (`pip install package`), **BẮT BUỘC** chạy lệnh sau để chốt version:
    ```bash
    pip freeze > requirements.txt
    ```

### 5.2. Quy tắc Versioning (Header)
Mọi file code (Backend & Frontend) phải có Header:
```python
# app/routers/cmp.py
```

### 5.3. Quy tắc API Response (Unified Schema)
Mọi API phải trả về JSON theo format Generic `APIResponse`:
```json
{
  "success": true,
  "message": "Thao tác thành công",
  "data": { ... },       // Object hoặc Array
  "error_code": null     // String mã lỗi nếu success = false
}
```

### 5.4. Quy tắc UI/UX
* **Notifications:** Dùng Hook `useNotify`. Không dùng `alert()`.
* **Loading:** Luôn hiển thị Skeleton/Spinner khi fetch data.

---

## 6. 🚀 Hướng dẫn Cài đặt (Setup Guide) - Local Machine
*(Dành cho lập trình viên muốn chạy thủ công từng phần)*

### Bước 1: Backend Setup
```bash
cd backend
# 1. Tạo môi trường ảo (Windows)
py -m venv venv
.\venv\Scripts\Activate

# 2. Cài đặt thư viện
pip install -r requirements.txt

# 3. Cấu hình .env (Tạo file .env từ template)
# MONGODB_URL=mongodb://admin_core:SecurePassword123!@localhost:27017
```

### Bước 2: Database Setup
* **Option A (Docker - Recommended):**
    ```bash
    docker run -d -p 27017:27017 --name mongodb mongo:latest
    ```
* **Option B (Local Service):** Cài MongoDB Community Server.
* **Lưu ý:** Tạo User/Pass cho DB để bảo mật (xem phần script tạo user trong tài liệu nội bộ).

### Bước 3: Run Server
```bash
uvicorn app.main:app --reload
# Docs: http://localhost:8000/docs
```

---

## 7. 🐳 Hướng dẫn Chạy Docker (Khuyên Dùng)
*(Chạy toàn bộ hệ thống bằng 1 lệnh duy nhất)*

### 7.1. Khởi động hệ thống
```bash
docker-compose up --build -d
```
*   `--build`: Build lại image nếu có thay đổi trong Dockerfile.
*   `-d`: Chạy ngầm (Detached mode).

### 7.2. Các Port truy cập
Sau khi khởi động thành công:
1.  **Backend API**: [http://localhost:8801](http://localhost:8801) (Swagger Docs: `/docs`)
2.  **Frontend Website**: [http://localhost:3000](http://localhost:3000)
3.  **MongoDB Local**: `localhost:27017` (Mặc định).

### 7.3. Xem Log (Debug)
Để xem log của các service đang chạy:
*   **Xem toàn bộ log**:
    ```bash
    docker-compose logs -f
    ```
*   **Xem riêng Backend**:
    ```bash
    docker logs -f backend
    ```
*   **Xem riêng Database**:
    ```bash
    docker logs -f mongodb
    ```
*   **Xem Frontend (Nginx)**:
    ```bash
    docker logs -f frontend
    ```
*(Bấm `Ctrl + C` để thoát chế độ xem log)*

### 7.4. Tắt hệ thống
```bash
docker-compose down
```

### 7.5. Reset/Sửa lỗi
Nếu gặp lỗi lạ, thử xóa volume và chạy lại (⚠️ Cẩn thận mất dữ liệu nếu chưa backup):
```bash
docker-compose down -v
docker-compose up --build -d
```