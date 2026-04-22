# 🚀 TECH-DEVICE Management System

Hệ thống quản lý thiết bị công nghệ hiện đại, cung cấp khả năng phân tách quyền giữa Admin và Client, ứng dụng bộ lọc và so sánh thiết bị phức tạp, bảng điều khiển (Dashboard) tuỳ chỉnh và khả năng kiểm soát tập trung mạnh mẽ.

---

## 🛠 Công nghệ sử dụng (Tech Stack)

### **Frontend (Client/Web)**
- **Framework:** React 18
- **Build Tool:** Vite
- **Ngôn ngữ:** TypeScript
- **State Management:** Zustand
- **Routing:** React Router v6
- **Đa ngôn ngữ (i18n):** react-i18next
- **Kéo thả (DnD):** @dnd-kit (Dùng cho thiết lập Dashboard widgets)
- **Biểu đồ:** Recharts
- **Styling:** CSS thuần + Biến CSS linh hoạt (Module-based styles)

### **Backend (Server)**
- **Framework:** FastAPI
- **Ngôn ngữ:** Python 3.x
- **Database:** MongoDB
- **Xác thực:** JWT (JSON Web Tokens)
- **Logic:** Pydantic (Validate), Uvicorn (Server)

---

## 1. 💻 Hướng dẫn chạy Local (Phát triển / Môi trường Dev)

### 1.1 Tạo môi trường ảo (venv) và chạy Backend

```bash
# Bật quyền khởi chạy script (nếu dùng Windows PowerShell)
Set-ExecutionPolicy -ExecutionPolicy RemoteSigned -Scope CurrentUser

# Chuyển vào thư mục backend
cd backend

# Tạo và kích hoạt môi trường ảo
py -m venv venv
.\venv\Scripts\Activate

# Cài đặt thư viện
pip install -r requirements.txt

# Khởi chạy server FastAPI
uvicorn app.main:app --reload --port 55001
```

### 1.2 Chạy Frontend

Mở một Terminal/Command Prompt mới:

```bash
# Chuyển vào thư mục frontend
cd frontend

# Cài đặt thư viện Node.js
npm install

# Khởi chạy giao diện React/Vite
npm run dev
```

---

## 2. 🐳 Hướng dẫn chạy Docker (Sử dụng phổ thông/Triển khai)

*(Lựa chọn ưu tiên để chạy toàn hệ thống với 1 lệnh duy nhất)*

### 2.1. Khởi động hệ thống

```bash
docker-compose up --build -d
```

- `--build`: Tiến hành build lại các Docker Image nếu có thay đổi.
- `-d`: Chạy ngầm (Detached mode), không bị chiếm màn hình terminal.

### 2.2. Các Port truy cập

Sau khi khởi động thành công, có thể truy cập:

1. **Frontend Website**: [http://localhost:5173](http://localhost:5173)
2. **Backend API**: [http://localhost:55001](http://localhost:55001) (Tài liệu API Swagger: `http://localhost:55001/docs`)
3. **MongoDB Local**: `localhost:27017` (Mặc định).

### 2.3. Xem Log (Gỡ lỗi / Debug)

```bash
# Xem toàn bộ hệ thống
docker-compose logs -f

# Xem riêng Backend
docker logs -f backend

# Xem riêng Database
docker logs -f mongodb

# Xem riêng Frontend (Nginx/React)
docker logs -f frontend
```
*(Bấm `Ctrl + C` để thoát chế độ theo dõi log)*

### 2.4. Tắt hệ thống

```bash
docker-compose down
```

### 2.5. Reset/Sửa lỗi

Nếu gặp các lỗi bất thường trong quá trình sử dụng hệ thống Docker, làm sạch volume và khởi tạo lại (⚠️ **Cảnh báo**: Có thể mất dữ liệu Database đang có sẵn do khởi tạo lại DB mới):

```bash
docker-compose down -v
docker-compose up --build -d
```

---

## 3. 📂 Cấu Trúc Dự Án (Project Structure)

Sơ đồ tổ chức thư mục của dự án theo chuẩn thiết kế Micro-services cơ bản và Feature-based Modules cho Frontend.

```plaintext
TECH-DEVICE/
├── backend/                # 🧠 Server (Python/FastAPI)
│   ├── app/                # Source code chính
│   │   ├── main.py         # Điểm khởi chạy server
│   │   ├── core/           # Cấu hình cốt lõi (Database, Config, Security)
│   │   ├── routers/        # Định nghĩa các API Endpoint (Controllers)
│   │   ├── models/         # Cấu trúc dữ liệu trong Database (MongoDB)
│   │   ├── schemas/        # Giới hạn, kiểm tra dữ liệu đầu vào/ra (Pydantic)
│   │   └── services/       # Nơi tập trung Logic nghiệp vụ
│   ├── uploads/            # Thư mục chứa file hình ảnh/tài liệu tải lên
│   ├── Dockerfile          # Công thức đóng gói Backend
│   └── requirements.txt    # Danh sách thư viện Python
│
├── frontend/               # 💻 Client (React/Vite/TypeScript)
│   ├── src/                # Source code chính của giao diện
│   │   ├── api/            # Cấu hình gọi mạng (Axios instances, interceptors)
│   │   ├── assets/         # Tài nguyên tĩnh (Hình ảnh, Font,...)
│   │   ├── components/     # Các thành phần giao diện chuẩn (Tables, Buttons, Layouts,...)
│   │   ├── constants/      # Khai báo các biến hằng số config
│   │   ├── hooks/          # React Custom Hooks (các function React dùng chung)
│   │   ├── i18n/           # Quản lý Đa ngôn ngữ (Translation)
│   │   ├── modules/        # TRUNG TÂM TÍNH NĂNG (Chia riêng hệ thống admin/ và client/)
│   │   ├── services/       # Lớp giao tiếp gọi API API
│   │   ├── store/          # Quản lý State toàn cục bằng thư viện Zustand
│   │   ├── styles/         # Hệ thống định dạng (CSS thuần)
│   │   ├── theme/          # Logic cấu hình Màu sắc/Giao diện
│   │   ├── types/          # Định nghĩa kiểu dữ liệu của TypeScript
│   │   ├── utils/          # Công cụ format, tính toán bổ trợ tiện ích
│   │   └── App.tsx         # Điểm vào (Root Component) của Frontend
│   ├── nginx/              # Cấu hình Reverse Proxy/Web Server cho Release
│   ├── Dockerfile          # Công thức đóng gói Frontend (Production)
│   └── package.json        # Danh sách thiết lập thư viện Node
│
└── docker-compose.yml      # 🐳 Bộ điều phối tự động kết nối chung Backend, Frontend, MongoDB
```
