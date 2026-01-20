
# 1.1 Tạo môi trường venv và chạy BE
py -m venv venv

.\venv\Scripts\Activate

pip install -r requirements.txt

uvicorn app.main:app --reload

# 1.2 Chạy FE
npm install

npm run dev


## 2. 🐳 Hướng dẫn Chạy Docker (Khuyên Dùng)
*(Chạy toàn bộ hệ thống bằng 1 lệnh duy nhất)*

### 2.1. Khởi động hệ thống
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