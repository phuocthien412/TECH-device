````markdown
# 🛡️ NEXUS CORE: Tài liệu Tổng thể Dự án v3.0

> **Mã ngữ cảnh (Context ID):** PROJECT_NEXUS_2025
> **Trạng thái:** Đang phát triển (Giai đoạn 2: Hoàn thiện Module)
> **Mục đích:** Tài liệu này là **Nguồn thông tin xác thực duy nhất (Single Source of Truth)** cho toàn bộ dự án. Nó kết hợp tất cả các file README trước đó thành một hướng dẫn tổng thể. Mọi lập trình viên và AI tham gia dự án phải tuân thủ các tiêu chuẩn và kiến trúc được nêu ở đây.

---

## 1. 📖 Triết lý & Tiêu chuẩn ("Military Standard")

Dự án này tuân thủ nghiêm ngặt **"Tiêu chuẩn Quân đội" (Military Standard)** trong phát triển, ưu tiên sự ổn định, rõ ràng và khả năng bảo trì.

*   **Bền bỉ (Robustness):** Hệ thống phải có khả năng chống lỗi (fail-safe). Mọi exception phải được bắt và đóng gói trong một cấu trúc JSON được tiêu chuẩn hóa. Ứng dụng không bao giờ được sập do lỗi không được xử lý.
*   **Typing Chặt chẽ (Strict Typing):** Backend **bắt buộc** phải sử dụng Python Type Hints và Pydantic Models. Việc sử dụng `Any` cần được hạn chế tối đa. Frontend nên sử dụng TypeScript.
*   **Truy vết (Traceability):**
    *   **Đóng băng phiên bản (Dependency Freezing):** Mọi thay đổi về thư viện phải được "đóng băng" và commit vào file `requirements.txt` bằng lệnh `pip freeze`.
    *   **Versioning trên file:** Mỗi file code (backend và frontend) phải có một comment chứa phiên bản ở đầu file.
*   **Mở rộng (Scalability):** Kiến trúc database là Schemaless (MongoDB) để hỗ trợ bản chất năng động của các module CMP (So sánh) và HRM (Quản lý Nhân sự).

---

## 2. 🛠️ Ngăn xếp Công nghệ (Full Tech Stack)

### 2.1. Backend (Dịch vụ API)
*   **Ngôn ngữ:** **Python 3.12+**.
*   **Framework:** **FastAPI** (vì khả năng bất đồng bộ và hiệu năng cao).
*   **Database:** **MongoDB** (được chọn vì cấu trúc linh hoạt, dựa trên document).
*   **ODM/Driver:** **Motor** (driver bất đồng bộ cho MongoDB).
*   **Kiểm tra Dữ liệu:** **Pydantic** (để xác thực model request/response và quản lý cấu hình).
*   **Bảo mật:** JWT (Access/Refresh Tokens) thông qua OAuth2 Password Bearer, với mật khẩu được băm bằng Bcrypt.

### 2.2. Frontend (Giao diện Client & Admin)
*   **Runtime:** **Node.js v25** (theo yêu cầu).
*   **Framework:** **ReactJS** (sử dụng **Vite** làm công cụ build).
*   **Ngôn ngữ:** **TypeScript**.
*   **Quản lý Trạng thái:** **Zustand** hoặc **Redux Toolkit**.
*   **Thư viện UI:** **Ant Design** hoặc **TailwindCSS + HeadlessUI**.
*   **HTTP Client:** **Axios** (với interceptors để xử lý token JWT tự động).

---

## 3. 📦 Nghiệp vụ Cốt lõi (Core Business Modules)

### 3.1. Module HRM (Quản lý Nhân sự) - `✅ Đã hoàn thiện`
Một hệ thống quản lý nhân viên có khả năng tùy biến cao.
*   **Tính năng lõi - Trường động (Dynamic Fields):** Cho phép quản trị viên thêm các trường dữ liệu tùy chỉnh cho nhân viên ngay trên giao diện người dùng mà không cần sửa code hay thay đổi cấu trúc database.
*   **Hồ sơ nhân viên:** Quản lý thông tin cơ bản, hợp đồng, lịch sử làm việc, v.v.
*   **Kiểm soát Truy cập (RBAC):** Phân quyền dựa trên vai trò để phân biệt quyền hạn giữa Admin, Manager và Staff.
*   **Trạng thái API:** Đã hoàn thiện đầy đủ chức năng CRUD, bao gồm cả xóa mềm (soft-deletes).

### 3.2. Module CMP (So sánh) - `✅ Hoàn thiện một phần`
Một module phức tạp để so sánh thông số kỹ thuật của thiết bị, được thiết kế tách biệt để dễ bảo trì.
*   **Tính năng lõi - Smart Import Engine:**
    *   **Trạng thái:** `✅ Đã hoàn thiện`.
    *   **Chức năng:** Cho phép tải lên file CSV/Excel. Backend sử dụng `pandas` để làm sạch dữ liệu và tự động cập nhật hoặc thêm mới (bulk upsert) các thiết bị vào database dựa trên tên thiết bị.
*   **Thuộc tính động (Dynamic Attributes):** Hỗ trợ không giới hạn số lượng thông số kỹ thuật cho mỗi thiết bị.
*   **Trình chỉnh sửa hai chế độ (Dual Mode Editor):** Một tính năng được lên kế hoạch để chỉnh sửa dữ liệu thiết bị thông qua form (Chế độ Trực quan) hoặc trực tiếp dưới dạng đối tượng JSON (Chế độ Thô).
*   **Ma trận so sánh (Comparison Matrix):** Một tính năng được lên kế hoạch với thuật toán gộp thông minh để hiển thị bảng so sánh song song nhiều thiết bị.
*   **Trạng thái API:** API CRUD cơ bản và endpoint Smart Import (`/upload`) đã hoạt động.

### 3.3. Module Auth & Hệ thống
*   **Xác thực:** Chức năng Đăng nhập, Đăng ký, Refresh Token.
*   **Tính năng Hệ thống:** Bao gồm quản lý Danh mục đa cấp và Thương hiệu.

---

## 4. 📂 Cấu trúc Dự án (Monorepo Structure)

Dự án được tổ chức theo mô hình monorepo chứa các ứng dụng `backend` và `frontend` riêng biệt.

```text
PROJECT_ROOT/
├── backend/                   # PYTHON FASTAPI
│   ├── app/
│   │   ├── core/              # Config, Security, DB Connection, Exceptions
│   │   ├── models/            # Database Models (User, Employee, Device)
│   │   ├── routers/           # API Endpoints (auth.py, employees.py, cmp.py)
│   │   ├── schemas/           # Pydantic Schemas (Request/Response DTOs)
│   │   ├── services/          # Logic nghiệp vụ phức tạp (e.g., importer.py)
│   │   └── main.py            # Entry Point của FastAPI
│   ├── scripts/               # Các script chạy độc lập (e.g., create_admin.py)
│   ├── .env                   # Biến môi trường (Bị GitIgnore)
│   ├── requirements.txt       # Các thư viện Python (Đã đóng băng)
│   └── Dockerfile
│
├── frontend/                  # REACTJS (VITE)
│   ├── src/
│   │   ├── assets/
│   │   ├── components/        # Các component UI dùng chung
│   │   ├── context/           # Trạng thái toàn cục (e.g., AuthContext)
│   │   ├── hooks/             # Các hook tùy chỉnh (e.g., useNotify)
│   │   ├── layouts/           # Bố cục trang (AdminLayout, etc.)
│   │   ├── modules/           # Component theo tính năng (CMP, HRM, Auth)
│   │   ├── pages/             # Các trang để routing
│   │   └── services/          # Gọi API bằng Axios
│   ├── package.json
│   └── vite.config.js
│
└── README/                    # Tài liệu dự án
    ├── README_3.md            # Tài liệu tổng thể này
    └── ...
```

---

## 5. 📜 Quy tắc Phát triển (Bắt buộc)

### 5.1. Quản lý Thư viện (Dependency Management)
Sau khi cài đặt một gói Python mới (`pip install package`), bạn **BẮT BUỘC** phải chạy lệnh sau để đóng băng các thư viện của dự án:
```bash
pip freeze > requirements.txt
```

### 5.2. Header Versioning trên File
Mỗi file code (Python, JS/TS) phải bắt đầu bằng một comment header để theo dõi lịch sử.
*   **Ví dụ Backend (`app/routers/cmp.py`):**
    ```python
    # app/routers/cmp.py
    # Version: 1.1 - Add Smart Import Endpoint
    ```
*   **Ví dụ Frontend (`src/modules/cmp/DeviceList.jsx`):**
    ```javascript
    // src/modules/cmp/DeviceList.jsx
    // Version: 1.0 - Initial Component
    ```

### 5.3. Cấu trúc API Response Thống nhất
Tất cả các API response **BẮT BUỘC** phải tuân theo cấu trúc JSON sau:
```json
{
  "success": true,
  "message": "Một thông điệp mô tả kết quả.",
  "data": { ... } || [ ... ],  // Dữ liệu chính (object hoặc array)
  "error_code": null           // Một mã lỗi dạng chuỗi nếu success là false
}
```

### 5.4. Quy tắc UI/UX
*   **Thông báo:** Sử dụng một hook `useNotify` toàn cục cho mọi phản hồi đến người dùng (thành công, lỗi, thông tin). Không sử dụng `alert()` gốc.
*   **Trạng thái tải (Loading):** Luôn hiển thị một chỉ báo tải (Skeleton, Spinner) trong khi dữ liệu đang được tìm nạp.

---

## 6. ✅ Tình trạng Hiện tại (Current Achievements)

Phần này tóm tắt các tính năng đã được triển khai tính đến bản cập nhật cuối cùng.

*   **Nền tảng Backend:**
    *   Cấu trúc dự án đã được thiết lập hoàn chỉnh theo nguyên tắc Clean Architecture.
    *   Ứng dụng FastAPI đang chạy với CORS, các trình xử lý exception toàn cục và vòng đời kết nối database.
*   **Module HRM:**
    *   API tại `/api/v1/employees` cung cấp đầy đủ chức năng CRUD.
    *   Chức năng xóa mềm (cờ `is_active`) đã được triển khai.
    *   Model database và schema API hỗ trợ các trường tùy chỉnh, động thông qua thuộc tính `profile_data`.
*   **Module CMP:**
    *   API tại `/api/v1/cmp` cung cấp chức năng CRUD cơ bản cho thiết bị.
    *   **Smart Import Engine** đã hoạt động thông qua `POST /api/v1/cmp/upload`. Nó xử lý thành công các file CSV/Excel và thực hiện bulk upsert dữ liệu thiết bị vào database.

---

## 7. 🚀 Hướng dẫn Cài đặt & Chạy

### Bước 1: Database (MongoDB)
Đảm bảo bạn có một instance MongoDB đang chạy, có thể là trên máy local hoặc trên một dịch vụ đám mây như Atlas.

### Bước 2: Backend (FastAPI)
```bash
# Di chuyển đến thư mục backend
cd backend

# Tạo và kích hoạt môi trường ảo
python -m venv venv
# Trên Windows:
.\venv\Scripts\activate
# Trên macOS/Linux:
source venv/bin/activate

# Tạo file .env từ file mẫu và thêm MONGODB_URL của bạn
# Ví dụ: MONGODB_URL=mongodb://localhost:27017

# Cài đặt các thư viện
pip install -r requirements.txt

# (Chỉ lần đầu tiên) Tạo người dùng admin ban đầu
# Trước tiên, hãy đặt các biến môi trường cho người dùng admin
# $env:INITIAL_ADMIN_EMAIL="admin@example.com"
# $env:INITIAL_ADMIN_PASSWORD="strongpassword123"
# python ./scripts/create_admin.py

# Chạy server
uvicorn app.main:app --reload
# Tài liệu API sẽ có tại: http://127.0.0.1:8000/docs
```

### Bước 3: Frontend (React)
```bash
# Di chuyển đến thư mục frontend
cd frontend

# Cài đặt các thư viện
npm install

# Chạy server development
npm run dev
# Ứng dụng sẽ chạy tại: http://localhost:3000 (hoặc một cổng khác nếu 3000 đã bận)
```
````