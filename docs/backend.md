# Kiến trúc Backend

**Framework:** FastAPI (Python) | **DB:** MongoDB (Motor async) | **Port:** 55001

## Cấu trúc thư mục

```
backend/
├── app/
│   ├── main.py              # Khởi tạo FastAPI app, middleware, đăng ký routers
│   ├── core/
│   │   ├── config.py        # Settings từ .env (MongoDB URL, JWT secret, CORS)
│   │   ├── database.py      # Kết nối MongoDB (Motor)
│   │   ├── security.py      # Hash password (bcrypt), tạo JWT token
│   │   ├── auth.py          # Logic xác thực, verify token
│   │   ├── response.py      # Chuẩn hóa response (success/fail wrapper)
│   │   ├── exceptions.py    # Custom exceptions
│   │   └── utils.py         # Helper functions
│   ├── models/              # Pydantic models (MongoDB documents)
│   ├── schemas/             # Pydantic schemas (request/response validation)
│   ├── routers/             # API route handlers
│   ├── prompts/             # AI prompt templates
│   └── scripts/             # Utility scripts
├── requirements.txt
├── Dockerfile
└── .env
```

## Luồng xử lý Request

```
HTTP Request
    → Middleware (CORS, Cookie)
    → Router (routers/*.py)
    → Dependency Injection (auth, db)
    → Business Logic
    → MongoDB (Motor async)
    → Response wrapper (core/response.py)
    → JSON Response
```

## Models (MongoDB Documents)

### `user.py`
```
UserInDB:
  _id, email, hashed_password, full_name,
  role, avatar, created_at, updated_at
```

### `device.py`
```
DeviceInDB:
  _id, name, brand, category,
  display (dict), spec_order (list),
  filter (dict), images (list),
  created_at, updated_at
```

### `employee.py`
```
EmployeeInDB:
  _id, employee_code, email, role,
  department, profile_data (dict)
```

### `notification.py`
```
NotificationInDB:
  _id, type, action, module,
  title, message, is_read,
  user_id, created_at
```

### `role.py`
```
Role:
  _id, key, name, permissions (list),
  department_id
```

### `cmp.py`
```
BrandInDB:    _id, name, slug, logo, is_active
CategoryInDB: _id, brand_id, parent_id, name, slug, highlight_keys
DeviceInDB:   _id, brand_id, category_id, name, display, spec_order, filter, images
```

## Routers (API Endpoints)

| File | Prefix | Mô tả |
|------|--------|-------|
| `auth.py` | `/api/v1/auth` | Đăng ký, đăng nhập, refresh, logout |
| `users.py` | `/api/v1/users` | CRUD người dùng |
| `srl.py` | `/api/v1/srl` | Quản lý thiết bị SRL |
| `brands.py` | `/api/v1/brands` | Quản lý thương hiệu |
| `categories.py` | `/api/v1/categories` | Quản lý danh mục |
| `cmp.py` | `/api/v1/cmp` | CMP device operations |
| `comparisons.py` | `/api/v1/comparisons` | Logic so sánh thiết bị |
| `employees.py` | `/api/v1/employees` | CRUD nhân viên |
| `departments.py` | `/api/v1/departments` | CRUD phòng ban |
| `roles.py` | `/api/v1/roles` | Quản lý vai trò |
| `notifications.py` | `/api/v1/notifications` | Hệ thống thông báo |
| `admin.py` | `/api/v1/admin` | Admin-only operations |
| `uploads.py` | `/api/v1/uploads` | Upload file/ảnh |
| `prompts.py` | `/api/v1/prompts` | Quản lý AI prompts |
| `health.py` | `/api/v1/health` | Health check |

## Dependencies chính

```
fastapi
motor              # Async MongoDB driver
pydantic           # Data validation
python-jose        # JWT tokens
bcrypt             # Password hashing
python-multipart   # File upload
```

## Conventions

- ObjectId MongoDB được serialize sang string khi trả về JSON

## Kiểm thử (Testing)

Hệ thống cung cấp bộ test suite tự động và các script kiểm tra thủ công.

- **Vị trí**: `backend/test/`
- **Bộ Test Suite (Pytest)**: Kiểm tra Auth, Users, Brands, Categories, và các modules khác.
- **Script Smoke Test**: `test/portable_smoke_test.py` dùng để kiểm tra nhanh các endpoint core.

Xem chi tiết hướng dẫn tại [Hướng dẫn Kiểm thử](testing.md).
