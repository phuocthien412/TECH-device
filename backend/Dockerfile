# backend/Dockerfile
# Version: 1.0 - Init Backend Docker Environment

# Sử dụng Python 3.11 chính thức
FROM python:3.11-slim

# Thiết lập thư mục làm việc
WORKDIR /app

# Copy file dependencies trước để tận dụng Docker Cache
COPY requirements.txt .

# Cài đặt thư viện
# --no-cache-dir giúp giảm dung lượng image
RUN pip install --no-cache-dir -r requirements.txt

# Copy toàn bộ source code vào
COPY . .

# Mở port 8000
EXPOSE 8000

# Chạy server với chế độ reload (cho Dev)
CMD ["uvicorn", "app.main:app", "--host", "0.0.0.0", "--port", "8000", "--reload"]