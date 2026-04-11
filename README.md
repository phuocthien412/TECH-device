Set-ExecutionPolicy -ExecutionPolicy RemoteSigned -Scope CurrentUser

# 1.1 Tạo môi trường venv và chạy BE

py -m venv venv

.\venv\Scripts\Activate

pip install -r requirements.txt

uvicorn app.main:app --reload --port 55001

# 1.2 Chạy FE

npm install

npm run dev

## 2. 🐳 Hướng dẫn Chạy Docker (Khuyên Dùng)

_(Chạy toàn bộ hệ thống bằng 1 lệnh duy nhất)_

### 2.1. Khởi động hệ thống

```bash
docker compose up --build -d
```

- `--build`: Build lại image nếu có thay đổi trong Dockerfile.
- `-d`: Chạy ngầm (Detached mode).

### 2.2. Các Port truy cập

Sau khi khởi động thành công:

1.  **Backend API**: [http://localhost:8801](http://localhost:8801) (Swagger Docs: `/docs`)
2.  **Frontend Website**: [http://localhost:3000](http://localhost:3000)
3.  **MongoDB Local**: `localhost:27017` (Mặc định).

### 2.3. Xem Log (Debug)

Để xem log của các service đang chạy:

- **Xem toàn bộ log**:
  ```bash
  docker-compose logs -f
  ```
- **Xem riêng Backend**:
  ```bash
  docker logs -f backend
  ```
- **Xem riêng Database**:
  ```bash
  docker logs -f mongodb
  ```
- **Xem Frontend (Nginx)**:
  `bash
    docker logs -f frontend
    `
  _(Bấm `Ctrl + C` để thoát chế độ xem log)_

### 2.4. Tắt hệ thống

```bash
docker-compose down
```

### 2.5. Reset/Sửa lỗi

Nếu gặp lỗi lạ, thử xóa volume và chạy lại (⚠️ Cẩn thận mất dữ liệu nếu chưa backup):

```bash
docker-compose down -v
docker-compose up --build -d
```

## 3. 📂 Cấu Trúc Dự Án (Project Structure)

Dưới đây là sơ đồ tóm tắt cấu trúc thư mục để bạn dễ dàng nắm bắt:

```plaintext
TECH-DEVICE/
├── backend/                # 🧠 Server (Python/FastAPI)
│   ├── app/                # Source code chính
│   │   ├── main.py         # File khởi chạy server
│   │   ├── core/           # Cấu hình cốt lõi (Database, Config, Security)
│   │   ├── routers/        # Định nghĩa các API Endpoint (Controller)
│   │   ├── models/         # Cấu trúc dữ liệu trong Database (MongoDB)
│   │   ├── schemas/        # Kiểm tra dữ liệu đầu vào/ra (Pydantic)
│   │   └── services/       # Logic nghiệp vụ chi tiết
│   ├── uploads/            # Thư mục chứa file tải lên
│   ├── Dockerfile          # Công thức đóng gói Backend
│   └── requirements.txt    # Danh sách thư viện Python cần dùng
│
├── frontend/               # 💻 Client (React/Vite/TypeScript)
│   ├── src/                # Source code giao diện
│   │   ├── components/     # Các block UI tái sử dụng (Button, Table...)
│   │   ├── pages/          # Các màn hình chính (Dashboard, Login...)
│   │   ├── services/       # API Service (kết nối Backend)
│   │   └── App.tsx         # Component gốc
│   ├── nginx/              # Cấu hình Web Server cho Production
│   ├── Dockerfile          # Công thức đóng gói Frontend
│   └── package.json        # Danh sách thư viện JS/TS
│
└── docker-compose.yml      # 🐳 File nhạc trưởng: Điều phối chạy cả hệ thống
```
