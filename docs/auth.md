# Hệ thống Xác thực & Phân quyền

## Tổng quan

Hệ thống dùng **JWT (JSON Web Token)** lưu trong **HTTP Cookie** (không dùng Authorization header).

## Luồng xác thực

### Đăng nhập
```
POST /api/v1/auth/login
    → Xác thực email + password (bcrypt)
    → Tạo Access Token (ngắn hạn) + Refresh Token (dài hạn)
    → Set cookies: access_token, refresh_token (HttpOnly)
    → Trả về user info
```

### Gọi API (authenticated)
```
Request với cookie
    → FastAPI dependency: get_current_user()
    → Verify access_token từ cookie
    → Inject user object vào route handler
```

### Refresh Token
```
Access token hết hạn → 401 response
    → Frontend interceptor (axiosClient.ts) bắt 401
    → Tự động gọi POST /api/v1/auth/refresh
    → Backend verify refresh_token, cấp access_token mới
    → Retry request gốc
```

### Đăng xuất
```
POST /api/v1/auth/logout
    → Clear cookies access_token, refresh_token
    → Frontend reset Zustand store
```

## JWT Token

| Loại | Thời hạn | Lưu ở |
|------|----------|-------|
| Access Token | 30m - 1d | Cookie HttpOnly |
| Refresh Token | 7 ngày | Cookie HttpOnly |

> [!NOTE]
> Thời hạn của **Access Token** phụ thuộc vào tùy chọn **"Remember Me"** khi đăng nhập:
> - Không chọn: 30 phút.
> - Có chọn: 1 ngày (24 giờ).
>
> Xem chi tiết tại [Hướng dẫn Kiểm thử](testing.md).

Cookie dùng `HttpOnly` → không thể đọc bằng JavaScript (bảo vệ XSS).

## Phân quyền (RBAC)

### Roles hệ thống

| Role | Mô tả |
|------|-------|
| `admin` | Toàn quyền — quản lý users, roles, tất cả modules |
| `manager` | Quản lý thiết bị, nhân viên; không quản lý system |
| `staff` | Thao tác cơ bản, xem và cập nhật giới hạn |
| `client` | Chỉ truy cập Client Portal |

### Kiểm tra quyền (Backend)

FastAPI Dependency Injection:

```python
# Yêu cầu đăng nhập
async def get_current_user(token: str = Cookie(...)) -> User

# Chỉ admin
async def require_admin(user: User = Depends(get_current_user))

# Admin hoặc manager
async def require_manager(user: User = Depends(get_current_user))
```

### Kiểm tra quyền (Frontend)

```ts
// hooks/usePermissions.ts
const { isAdmin, isManager, canEdit, canDelete } = usePermissions()

// components/auth/
<ProtectedRoute />          // yêu cầu đăng nhập
<AdminProtectedRoute />     // chỉ admin
<ManagerProtectedRoute />   // admin hoặc manager
```

## Roles động

Ngoài roles mặc định, system hỗ trợ tạo roles tùy chỉnh trong collection `roles` với danh sách `permissions` linh hoạt. Endpoint `/api/v1/roles` cho phép Admin cấu hình quyền chi tiết cho từng role.

## Security Notes

- Passwords hash bằng **bcrypt** (không lưu plaintext)
- Cookie dùng `HttpOnly` + `SameSite` để ngăn XSS/CSRF
- CORS cấu hình whitelist domain cụ thể trong `core/config.py`
- Refresh token không được lưu trong DB (stateless) — có thể revoke bằng cách đổi JWT secret
