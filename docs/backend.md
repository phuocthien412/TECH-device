# Kiến trúc Backend

**Framework:** FastAPI (Python) | **DB:** MongoDB (Motor async) | **Port:** 55001

## Tổng quan Công nghệ

### Core Technologies
- **FastAPI**: Web framework async-first cho APIs hiệu năng cao
- **Motor**: Async MongoDB driver cho Python (không blocking)
- **Pydantic v2**: Validation & serialization dữ liệu nhập/xuất
- **JWT (python-jose)**: Token-based authentication với signing
- **bcrypt**: Mã hóa password 1 chiều an toàn
- **Python 3.x**: Ngôn ngữ lập trình, hỗ trợ asyncio

### Lợi ích kiến trúc
- **Non-blocking I/O**: Async/await cho database queries và HTTP calls
- **Type-safe**: TypeScript trên Frontend + Pydantic trên Backend
- **Scalable**: Có thể handle nhiều concurrent connections
- **Pythonic**: Code dễ đọc, maintain

---

## Cấu trúc thư mục

```
backend/
├── app/
│   ├── main.py              # Entry point, middleware, router registration
│   ├── core/
│   │   ├── config.py        # Settings từ .env (validation + defaults)
│   │   ├── database.py      # MongoDB connection manager (Motor)
│   │   ├── security.py      # Mã hóa password, JWT creation, rate limiting
│   │   ├── auth.py          # Dependency injection cho xác thực
│   │   ├── response.py      # Chuẩn hóa API response (generic wrapper)
│   │   ├── exceptions.py    # Custom exceptions
│   │   ├── error_tracking.py # Security spike detection
│   │   └── utils.py         # Helper functions
│   ├── models/              # Pydantic models để serialize dữ liệu từ MongoDB
│   ├── schemas/             # Request/response validation schemas
│   ├── routers/             # API endpoint handlers (đang chia thành modules)
│   ├── services/            # Business logic (email, notification, export, etc)
│   ├── prompts/             # AI prompt templates
│   ├── templates/           # Email HTML templates
│   └── scripts/             # Admin/setup scripts
├── requirements.txt         # Python dependencies
├── Dockerfile
├── pytest.ini              # Test configuration
└── .env                    # Environment variables (không commit)
```

---

## Luồng xử lý Request Chi tiết

```
1. HTTP Request (kèm Cookie HttpOnly)
   ↓
2. Middleware Stack (CORS, Lockdown, Rate Limit)
   ├─ CORS Middleware: Kiểm tra CORS policy (dev mode vs production)
   ├─ Lockdown Middleware: Kiểm tra maintenance mode & logging
   └─ Rate Limiter: Kiểm tra API rate limit cho IP
   ↓
3. Router Dispatcher (theo path prefix /api/v1/...)
   ↓
4. Dependency Injection:
   ├─ get_current_user() → Nếu route cần auth, decode JWT từ cookie
   ├─ Verify token type == "access"
   ├─ Query DB: kiểm tra user tồn tại + is_active
   └─ Inject user object vào route handler
   ↓
5. Business Logic (routers/*.py)
   ├─ Validate input (Pydantic schemas)
   ├─ Query MongoDB (Motor async)
   └─ Apply business rules
   ↓
6. Response Wrapper (APIResponse generic)
   └─ Format: { success: bool, message, data, error_code }
   ↓
7. Exception Handler (nếu lỗi):
   ├─ Validation Error (422) → Format lỗi field
   ├─ HTTPException (4xx/5xx) → Log + structured error
   ├─ Generic Exception → Log + hide details
   └─ Track error spike (để detection)
   ↓
8. JSON Response + Headers (Set-Cookie nếu cần)
```

---

## Security Architecture

### 1. Xác thực (Authentication) - JWT + HttpOnly Cookie

#### Token Structure
Token được tạo từ `python-jose`:
```json
{
  "exp": 1234567890,           // Expiration time (Unix timestamp)
  "sub": "user_email@example.com",  // Subject (user identifier)
  "type": "access" | "refresh",     // Token type (quan trọng!)
  "jti": "uuid-v4-string"      // JWT ID (chỉ refresh token có)
}
```

#### Token Types
| Token | Thời hạn | Mục đích | Công dụng |
|-------|----------|---------|-----------|
| **Access Token** | 15 phút (default) hoặc 1 ngày (remember_me) | Gọi API | Chứng minh quyền truy cập |
| **Refresh Token** | 1 ngày (default) hoặc 7 ngày (remember_me) | Lấy access token mới | Dùng khi access token hết hạn |

#### HttpOnly Cookie Strategy
- **Vì sao HttpOnly?** JavaScript không thể đọc → chống XSS attacks
- **Vì sao Cookie?** Gửi tự động với mỗi request (khác Authorization header)
- **secure flag**: `True` khi không DEBUG_MODE (tức HTTPS production)
- **SameSite=Lax**: Chống CSRF ở một mức độ cơ bản

Luồng:
```
POST /api/v1/auth/login { email, password, remember_me }
  ┌─ Backend tạo JWT access + refresh token
  ├─ Set Cookie: Set-Cookie: access_token=<JWT>; HttpOnly; Secure; SameSite=Lax; Path=/
  ├─ Set Cookie: Set-Cookie: refresh_token=<JWT>; HttpOnly; Secure; SameSite=Lax; Path=/
  └─ Response: { success: true, data: { user: {...} } }

Frontend:
  ├─ Nhận cookie tự động (withCredentials: true trong axios)
  ├─ localStorage.setItem('isLoggedIn', 'true')
  └─ Redirect to dashboard
```

#### Frontend Session Sync (Logout/Login)

Để tránh trạng thái cũ sau khi logout từ admin làm ảnh hưởng phiên đăng nhập mới, frontend hiện đồng bộ theo một `auth_session_id` duy nhất và reset state auth khi đổi phiên. Giá trị này được lưu trong `sessionStorage`.

Mục tiêu của cơ chế này là tránh lỗi “logout từ admin rồi login lại lần đầu bị trắng/mất quyền” do request hoặc cache cũ quay lại chạm vào session mới.

#### Token Rotation (Refresh Flow)
Mỗi lần refresh, token cũ bị **blacklist**. Giúp ngăn token reuse:
```
Access Token hết hạn → 401
  ↓
Interceptor bắt 401 → POST /api/v1/auth/refresh
  ↓
Backend:
  1. Decode refresh token (check jti)
  2. Kiểm tra jti xem đã bị blacklist chưa (collection: revoked_tokens)
  3. Nếu user inactive → reject
  4. Insert jti cũ vào revoked_tokens (blacklist)
  5. Tạo refresh token MỚI (có jti mới)
  6. Tạo access token MỚI
  7. Set Cookie mới
  ↓
Frontend retry request gốc với token mới
```

#### Blacklist (revoked_tokens Collection)
```json
{
  "_id": ObjectId,
  "jti": "uuid-v4-string",
  "expires_at": ISODate  // TTL index → MongoDB tự xóa sau hết hạn
}
```

**TTL Index**: MongoDB sẽ tự động xóa document khi `expires_at` vượt quá thời gian hiện tại (không cần manual cleanup).

### 2. Phân quyền (RBAC - Role Based Access Control)

Roles được định nghĩa trong MongoDB collection `roles`:
```json
{
  "_id": ObjectId,
  "key": "admin",           // Unique identifier
  "name": "Quản trị viên",
  "permissions": [          // Array của permission strings
    "users.read",
    "users.write",
    "admin.*"
  ],
  "department_id": null     // null = system role, hoặc ObjectId = department-specific
}
```

**Predefined Roles:**
- `admin`: Toàn quyền (`admin.*`)
- `manager`: Quản lý thiết bị/nhân viên (`devices.*`, `employees.*`)
- `staff`: Thao tác cơ bản
- `client`: Chỉ xem portal (`client.*`)

**Permission Checking:**
```python
# Dependency: require_permission("devices.read")
async def get_current_user_with_permission(
    permission: str,
    current_user = Depends(get_current_user)
):
    user_role = await db["roles"].find_one({"key": current_user.role})
    # Check wildcard: "admin.*" match "admin.anything"
    if not has_permission(user_role.permissions, permission):
        raise HTTPException(403, "Insufficient permissions")
    return current_user
```

#### Role & Permission Assignment Policy (April 2026)

**Current Policy:** Chỉ **admin role** có quyền phân quyền (assign/manage roles).

**Access Control:**

| Thao tác | Route | Required Permission | Ai có thể |
|----------|-------|-------------------|-----------|
| **Xem danh sách role** | `GET /api/v1/roles` | Authenticated | Tất cả user đã đăng nhập |
| **Tạo role** | `POST /api/v1/roles` | `roles.manage` | Admin |
| **Sửa role & permissions** | `PUT /api/v1/roles/{key}` | `roles.manage` | Admin |
| **Xóa role** | `DELETE /api/v1/roles/{key}` | `roles.manage` | Admin |

**Backend Implementation:**

```python
# File: app/core/auth.py
DEFAULT_ROLE_PERMS = {
    "admin": [
        "roles.manage",  # Only admin has this
        "configs.manage",
        "users.manage",
        "devices.manage",
        "cmp.devices.manage",
        # ... other permissions
    ],
    "manager": [
        # Does NOT have "roles.manage"
        "devices.manage",
        "employees.manage",
        # ... but no role assignment
    ],
    "staff": [
        # Does NOT have "roles.manage"
        "devices.manage",
        # ... limited permissions
    ],
    "client": [
        # Does NOT have "roles.manage"
        "client.overview.view",
        # ... client-only permissions
    ],
}

# File: app/routers/roles.py
@router.put("/{role_key}", response_model=APIResponse[dict])
async def update_role(
    role_key: str,
    payload: RoleUpdate,
    db = Depends(get_database),
    current_user = Depends(require_permissions(["roles.manage"]))  # ← Enforced here
) -> Any:
    # Only users with "roles.manage" permission can reach this point
    # In practice: admin bypass (line 166 in auth.py) + admin has "roles.manage"
    # Result: Only admin can modify roles
    ...
```

**Client Portal Read Access Hardening (April 2026)**

- Gỡ trùng nguồn quyền client: `CLIENT_PORTAL_READ_PERMISSIONS` lấy trực tiếp từ `DEFAULT_ROLE_PERMS["client"]` để tránh lệch danh sách khi cập nhật role mặc định.
- Tăng độ chặt helper quyền đọc: `require_client_portal_read_access(additional_permissions=...)` cho phép bổ sung quyền manage theo module, thay vì hardcode nhiều nhánh logic ở router.
- Ràng buộc backend cho cả client và admin/manager:
  - SRL read routes dùng `require_client_portal_read_access(["devices.manage"])`.
  - CMP read routes dùng `require_client_portal_read_access(["cmp.devices.manage"])`.
- Ý nghĩa bảo mật: frontend có thể bị sửa (bypass UI/menu), nhưng backend vẫn là lớp kiểm soát cuối cùng và trả `403` nếu thiếu quyền.
- Trạng thái kiểm tra: không có lỗi compile/lint trên các file backend đã cập nhật (`auth.py`, `srl.py`, `cmp.py`).

**Frontend Restrictions:**

- Menu "Quản lý Quyền" chỉ hiển thị cho admin role (`usePermissions` hook kiểm tra `hasPermission('roles.manage')`)
- `/admin/settings/roles` route chỉ accessible khi có `roles.manage` permission
- UI không cho phép manager/staff/client truy cập role editor

**Why This Policy?**

1. **Security**: Tránh privilege escalation - manager không thể tự thêm quyền cho nhân viên
2. **Clarity**: Quyền phân bổ rõ ràng - không có role trung gian có quyền "phân quyền" một phần
3. **Audit**: Admin tập trung - dễ track ai thay đổi quyền của ai
4. **Simplicity**: Không cần tinh chỉnh permission matrix phức tạp

**To Change This Policy (Future):**

Nếu muốn cho phép manager phân quyền:
1. Thêm `"roles.manage"` vào `manager` permissions trong `DEFAULT_ROLE_PERMS`
2. Thêm `{ pattern: /^\/admin\/settings\/roles/, permission: 'roles.manage' }` vào frontend route rules
3. Backend/Frontend sẽ tự động cho phép manager truy cập

### 3. Rate Limiting

#### Global API Rate Limiter
Implemented trong `middleware → api_rate_limiter`:

```python
# From core/config.py
API_RATE_LIMIT_ENABLED: bool = True
API_RATE_LIMIT_MAX_REQUESTS: int = 300        # 300 requests
API_RATE_LIMIT_WINDOW_SECONDS: int = 60       # per 60 seconds = 5 req/sec
```

**Algorithm**: Sliding window (in-memory, per IP)
- Track: `timestamps per IP`
- Nếu timestamps trong window >= limit → reject với 429 + Retry-After header
- Cleanup stale IPs sau mỗi check

**Excluded routes**:
- `/api/v1/auth` (login, refresh không rate limit)
- `/api/v1/health` (health check không rate limit)

#### Public Lookup Rate Limiter
Endpoint `/api/v1/public/lookup` có riêng rate limiter với ban mechanism:

```python
# From core/config.py
LOOKUP_RATE_LIMIT_MAX: int = 20               # 20 requests
LOOKUP_RATE_LIMIT_WINDOW: int = 60            # per 60 seconds
LOOKUP_BAN_DURATION: int = 1800               # ban 30 phút nếu exceed 3 lần
```

Ban logic:
- 429 lần thứ 1, 2: Trả retry-after
- Lần thứ 3: Ban IP đó cho 30 phút (403)

#### Lookup Query Validation
```python
LOOKUP_QUERY_MAX_LEN: int = 300               # Tối đa 300 chars
LOOKUP_MAX_TERMS: int = 20                    # Tối đa 20 từ khóa
LOOKUP_MAX_TERM_LEN: int = 100                # Mỗi term max 100 chars
```

Query phải match regex: `^[\w\s\-\./:\(\)\+]+$` (alphanumeric, space, hyphens, etc)

### 4. CORS Policy

```python
if DEBUG_MODE:
    # Development: Allow tất cả origins
    allow_origin_regex = ".*"
else:
    # Production: Chỉ allow whitelisted origins
    allow_origins = settings.BACKEND_CORS_ORIGINS  # từ .env
```

Cấu hình `.env`:
```env
BACKEND_CORS_ORIGINS=["https://app.example.com", "https://admin.example.com"]
VITE_BASE_URL=https://app.example.com  # Tự động thêm vào allow list
```

### 5. Other Security Measures
- **Error Spike Detection**: Track 401/403/429/5xx errors per IP từ `error_tracking.py`
- **Maintenance Lockdown**: Trusted IP whitelist + trusted auth token
- **Password Hashing**: bcrypt với salt (không plaintext)
- **Secret Key Rotation**: `SECRET_KEY_PREVIOUS_KEYS` cho verification khi rotate

---

## Database Architecture (MongoDB)

### Connection Management
```python
# core/database.py
class DatabaseManager:
    def __init__(self, mongodb_url):
        self.client = AsyncClient(mongodb_url)
        self.db = self.client[DB_NAME]
    
    async def connect(self):
        await self.client.admin.command('ping')  # Kiểm tra kết nối
        await self._setup_indexes()
    
    async def _setup_indexes(self):
        # Tạo indexes tự động khi app start
        await self.db["revoked_tokens"].create_index("expires_at", expireAfterSeconds=0)
        # ... other indexes
```

**Motor Advantages:**
- Non-blocking: `await db.collection.find_one()` không lock event loop
- Pooling tự động: Tái sử dụng connections
- Compatible với asyncio nhất

### Collections & Indexes

| Collection | Key Indexes | TTL? |
|-----------|-------------|------|
| `users` | `{email: 1}` unique | - |
| `revoked_tokens` | `{expires_at: 1}` | Yes (TTL) |
| `roles` | `{key: 1}` unique | - |
| `cmp_brands` | `{slug: 1}` unique | - |
| `cmp_categories` | `{brand_id: 1, parent_id: 1}` compound | - |
| `cmp_devices` | `{brand_id: 1, category_id: 1}` compound | - |
| `maintenance_logs` | `{ts: 1}` | - |
| `system_configs` | `{key: 1}` unique | - |

### Query Patterns

#### Paginated Query (SRL Devices)
```python
skip = (page - 1) * limit
result = await db["devices"].find(filters).skip(skip).limit(limit).to_list(length=limit)
```

#### Text Search
```python
# Nếu có text index
result = await db["devices"].find({"$text": {"$search": "server"}}).to_list(length=100)
```

#### Aggregation (Complex Queries)
```python
pipeline = [
    {"$match": {"brand_id": ObjectId(...)}},
    {"$group": {"_id": "$category", "count": {"$sum": 1}}},
    {"$sort": {"count": -1}}
]
result = await db["devices"].aggregate(pipeline).to_list(length=None)
```

---

## Configuration Management

### Environment Variables (.env)

**Security:**
```env
SECRET_KEY=<very-long-random-string>          # JWT signing key
SECRET_KEY_PREVIOUS_KEYS=<old-key>,<older-key>  # Untuk rotation
SMTP_ENCRYPTION_KEY=<random-key>              # Para enkripsi SMTP password
ALGORITHM=HS256                               # JWT algorithm
DEBUG_MODE=False                              # Affects CORS, secure cookie, etc
```

**Database:**
```env
MONGODB_URL=mongodb://user:pass@host:27017/db_name
DB_NAME=tech_device
```

**Security Limits:**
```env
ACCESS_TOKEN_EXPIRE_MINUTES=15
ACCESS_TOKEN_REMEMBER_ME_MINUTES=1440         # 1 ngày
REFRESH_TOKEN_EXPIRE_DAYS=7
REFRESH_TOKEN_SHORT_EXPIRE_DAYS=1
LOGIN_MAX_ATTEMPTS=5                          # Sai password 5 lần → lockout
LOGIN_LOCKOUT_MINUTES=5                       # Khóa 5 phút
```

**API Rate Limit:**
```env
API_RATE_LIMIT_ENABLED=True
API_RATE_LIMIT_MAX_REQUESTS=300
API_RATE_LIMIT_WINDOW_SECONDS=60
```

**Timezone:**
```env
EXPIRY_EMAIL_TIMEZONE=Asia/Ho_Chi_Minh        # UTC+7 Business time
```

**Email (SMTP):**
```env
EXPIRY_EMAIL_ENABLED=True
EXPIRY_EMAIL_RECIPIENTS=admin@example.com,ops@example.com
EXPIRY_EMAIL_DAILY_HOUR=8                     # Gửi lúc 8h sáng
```

Tất cả cấu hình đều **không hardcode** trong code, mà load từ `.env` qua Pydantic `BaseSettings`.

---

## Response Format

Tất cả API response đều đồng nhất:

```json
// Success case
{
  "success": true,
  "message": "Thao tác thành công",
  "data": {
    "id": "...",
    "name": "Device Name",
    "...": "..."
  },
  "error_code": null
}

// Error case
{
  "success": false,
  "message": "User not found or incorrect password",
  "data": null,
  "error_code": "AUTH_FAILED"
}

// Validation error
{
  "success": false,
  "message": "email: invalid email format; password: field required",
  "data": null,
  "error_code": "VALIDATION_ERROR"
}
```

Defined in `core/response.py`:
```python
class APIResponse(BaseModel, Generic[T]):
    success: bool
    message: str
    data: Optional[T] = None
    error_code: Optional[str] = None
```

---

## Error Handling & Tracking

### Exception Handlers (app/main.py)

```python
@app.exception_handler(RequestValidationError)
async def validation_exception_handler(request, exc):
    # Pydantic validation lỗi → 422 với chi tiết từng field
    
@app.exception_handler(HTTPException)
async def http_exception_handler(request, exc):
    # Custom HTTPException → track error + return structured response
    
@app.exception_handler(Exception)
async def general_exception_handler(request, exc):
    # Catch-all → log + return 500 generic message (không lộ stack trace)
```

### Security Spike Detection (error_tracking.py)

Track errors per IP:
```python
# Theo dõi: 401, 403, 429, 500+ từ IP cụ thể
ERROR_SPIKE_THRESHOLD_COUNT = 10          # 10 lỗi
ERROR_SPIKE_WINDOW_SECONDS = 60           # trong 60 giây = spike!
ERROR_SPIKE_ALERT_COOLDOWN_SECONDS = 120  # Alert max 1 lần/2 phút
```

Khi detect spike:
- Log trong database (`error_spikes` collection)
- Có thể trigger webhook/email alert cho ops team

---

## File Upload & Storage

### Image Upload Handler (routers/uploads.py)

**Constraints:**
```python
MAX_FILE_SIZE = 20 * 1024 * 1024  # 20MB
ALLOWED_TYPES = ["image/jpeg", "image/png", "image/gif", "image/webp"]
```

**Storage Organization:**
```
uploads/
├── admin/profile/2026/04/13/
│   └── 1712973900_a1b2c3d4_avatar_user.png
├── srl/device/2026/04/13/
│   └── 1712973901_b2c3d4e5_server_specs.jpg
└── cmp/brand/2026/04/13/
    └── 1712973902_c3d4e5f6_logo_dell.png
```

**Filename Format:**
```
{timestamp}_{short_uuid}_{safe_name}.{ext}
1712973900_a1b2c3d4_avatar_user.png
```

**Process:**
1. Validate MIME type
2. Check file size
3. Generate safe filename (slug + timestamp)
4. Save to disk: `uploads/<folder>/YYYY/MM/DD/{filename}`
5. Log to DB: collection `files` với metadata (uploader, MIME, size, etc)
6. Return URL: `/uploads/<folder>/YYYY/MM/DD/{filename}`

**URL handling:**
```python
# Backend serves: GET /uploads/{path} → StaticFiles middleware
# Frontend uses: <img src="/uploads/admin/profile/...">
```

---

## Email Service (SMTP)

### Configuration

SMTP settings lưu trong MongoDB encrypted:
```json
{
  "_id": ObjectId,
  "key": "smtp_config",
  "host": "smtp.gmail.com",
  "port": 587,
  "user": "app@example.com",
  "password_encrypted": "<encrypted-with-SMTP_ENCRYPTION_KEY>",
  "from_email": "noreply@example.com",
  "use_tls": true,
  "enabled": true
}
```

**Password Encryption:**
- Sử dụng `SMTP_ENCRYPTION_KEY` từ `.env`
- Mã hóa khi save, giải mã khi gửi email
- Không lưu plaintext

### Email Templates

Templates trong `app/templates/`:
```
├── account_created.html      # Email tạo tài khoản
├── expiry_digest.html        # Email thống kê thiết bị sắp hết hạn
└── srl_notification.html     # Email thông báo SRL
```

Rendering:
```python
# From app/services/expiry_email_renderer.py
html = render_srl_export_email_html(
    recipient="admin@example.com",
    file_name="devices.xlsx",
    generated_at=datetime.now()  # Đã convert sang business timezone
)
```

### Expiry Email Service

Chạy scheduler background:
```python
async def run_expiry_email_scheduler(stop_event):
    while not stop_event.is_set():
        try:
            await send_expiry_email_digest()
        except Exception as e:
            logger.error(f"Email scheduler error: {e}")
        
        # Sleep 1 minute, check stop signal frequently
        await asyncio.sleep(60)
```

**Schedules:**
- **Daily**: 8h sáng (configurable via `EXPIRY_EMAIL_DAILY_HOUR`)
- **Weekly**: Thứ 2 lúc 8h (configurable)
- **Monthly**: Ngày 1 hàng tháng lúc 8h (configurable)

**Lookahead:**
- `EXPIRY_EMAIL_LOOKAHEAD_DAYS=180`: Gửi email cho thiết bị hết hạn trong 180 ngày tới
- `EXPIRY_EMAIL_CORE_THRESHOLD_DAYS=60`: Thiết bị core (server, firewall) sắp hết hạn trong 60 ngày → highlight

---

## Timezone Handling

**Architecture Principle:** Internal UTC, convert để display.

### Backend Strategy

Database lưu timestamps trong UTC:
```json
{
  "created_at": "2026-04-13T10:30:45Z",
  "updated_at": "2026-04-13T10:30:45Z"
}
```

Khi cần display/email, convert sang business timezone:
```python
from zoneinfo import ZoneInfo

tz = ZoneInfo("Asia/Ho_Chi_Minh")  # UTC+7
now_utc = datetime.now(ZoneInfo("UTC"))
now_vietnam = now_utc.astimezone(tz)
# Result: 2026-04-13T17:30:45+07:00
```

Configurable via `.env`:
```env
EXPIRY_EMAIL_TIMEZONE=Asia/Ho_Chi_Minh
```

### API Response Format

Trả về ISO8601 UTC (engine standardization):
```json
{
  "last_sent_at": "2026-04-13T10:30:45Z",
  "created_at": "2026-04-13T10:30:45Z"
}
```

Frontend có trách nhiệm convert nếu cần display local time.

---

## Validation (Pydantic)

Request schemas trong `app/schemas/`:

```python
# schemas/device.py
class DeviceCreate(BaseModel):
    name: str = Field(..., min_length=1, max_length=100)
    brand_id: str = Field(...)  # ObjectId as string
    category_id: str = Field(...)
    description: str = Field(default="", max_length=1000)
    # Pydantic auto-validates type + constraints

class DeviceUpdate(BaseModel):
    name: Optional[str] = None
    description: Optional[str] = None
    # Partial update
```

Validation errors → 422 + detailed message

---

## Dependencies & Requirements

Main packages từ `requirements.txt`:

```
fastapi==0.110.0
uvicorn[standard]==0.27.0
motor==3.3.2                # Async MongoDB
pydantic==2.6.1             # Validation
python-jose==3.3.0          # JWT
bcrypt==4.1.2               # Password hashing
python-multipart==0.0.6     # File upload
aiosmtplib==3.0.1           # Email sending
jinja2==3.1.2               # Template rendering
pytest==7.4.4               # Testing
httpx==0.25.2               # Async HTTP client (cho tests)
```

---

## Luồng xác thực chi tiết

### 1. Đăng nhập (Login)

```
POST /api/v1/auth/login
{
  "email": "user@example.com",
  "password": "password123",
  "remember_me": false
}

Backend:
1. Validate input (Pydantic)
2. Check if email exists
3. Check if user is_active
4. Check login attempts (lockout prevention):
   - If fail < MAX_ATTEMPTS: increment counter, set expiry
   - If fail >= MAX_ATTEMPTS: check if lockout expired
     - Yes: reset counter
     - No: throw 429 Too Many Attempts
5. Verify password: bcrypt.checkpw(plain, hashed)
6. If password wrong: increment attempt counter, throw 401
7. If password correct:
   - Tạo access token (15 phút hoặc 1 ngày)
   - Tạo refresh token (1 ngày hoặc 7 ngày)
   - Set C cookies (HttpOnly, Secure)
   - Return user object + token expiry times

Response:
{
  "success": true,
  "message": "Login successful",
  "data": {
    "user": {...},
    "access_token_expires_in": 900,    // seconds
    "refresh_token_expires_in": 86400
  }
}
```

### 2. Gọi API (Authenticated Request)

```
GET /api/v1/srl/devices

Browser tự động gửi cookie:
Cookie: access_token=<JWT>; refresh_token=<JWT>

Backend dependency: get_current_user()
1. Extract access_token từ cookie
2. Decode JWT (try current key, then previous keys)
3. Check type == "access" (IMPORTANT: prevent refresh token reuse)
4. Check exp > now
5. Query DB: user tồn tại + is_active
6. Inject User object vào route handler

Route handler xử lý request
Response: { success, data, ... }
```

### 3. Token Refresh (Singleton + Rotation)

```
Interceptor phát hiện 401 → try refresh

POST /api/v1/auth/refresh
(cookie kèm refresh_token)

Backend:
1. isDuplicate = check nếu đã có refresh request in-flight từ client này
   - Nếu yes: return promise nguồn (singleton pattern)
   - Nếu no: proceed
2. Extract refresh_token từ cookie
3. Decode JWT + check type == "refresh"
4. Extract jti
5. Check jti trong revoked_tokens (blacklist):
   - Nếu blacklisted: throw 401 (token bị revoke)
   - Không: proceed
6. Query DB: user tồn tại + is_active
   - Nếu user inactive: throw 401
7. Insert jti cũ vào revoked_tokens (blacklist)
8. Tạo refresh token MỚI (jti mới)
9. Tạo access token MỚI (mới exp time)
10. Set Cookies mới
11. Return success

Response:
{
  "success": true,
  "message": "Token refreshed"
}

Frontend:
- Retry tất cả pending requests với cookie mới
```

### 4. Logout

```
POST /api/v1/auth/logout

Backend:
1. Get refresh_token từ cookie
2. Decode, extract jti
3. Insert jti vào revoked_tokens (blacklist ngay lập tức)
4. Delete cookies: Set-Cookie: access_token=; Max-Age=0; ...
5. Return success

Response: { success: true, message: "Logged out" }

Frontend:
- localStorage.removeItem('isLoggedIn')
- sessionStorage.clear()
- Redirect /login
```

### 5. Trong Session, Access Token Hết Hạn

```
Scenario: User keep browser open > 15 phút (default access token expiry)
API call được gửi → 401 (access token expired)

Interceptor:
1. Check isLoggedIn = localStorage.getItem('isLoggedIn')
   - Nếu false: direct redirect /login (không retry)
   - Nếu true: proceed
2. Check nếu đang isRefreshing từ request khác
   - Nếu yes: queue callback + wait
   - Nếu no: set isRefreshing = true, proceed
3. POST /api/v1/auth/refresh
   - Success: retry gốc request + notify queued subscribers
   - Fail (401): clear localStorage → redirect /login

Nếu user comeback sau > 1 tuần:
- refresh_token cũng hết hạn
- Không thể refresh
- Redirect /login + message "Session expired"
```

---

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
