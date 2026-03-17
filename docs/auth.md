# Hệ thống Xác thực (Auth)

> Cập nhật lần cuối: 2026-03-16

## Tổng quan

Hệ thống dùng **JWT** lưu trong **HttpOnly Cookie** (không dùng Authorization header), kết hợp **Refresh Token Rotation** và **Token Blacklist** trên MongoDB.

---

## Luồng hoàn chỉnh

### 1. Đăng nhập

```
POST /api/v1/auth/login  { email, password, remember_me }

1. Kiểm tra lockout (`LOGIN_MAX_ATTEMPTS` lần sai → khóa `LOGIN_LOCKOUT_MINUTES` phút)
2. Xác thực password bằng bcrypt
3. Kiểm tra is_active
4. Tạo token theo remember_me:
   - remember_me=false → access: 15 phút, refresh: 1 ngày
   - remember_me=true  → access: 1 ngày,   refresh: 7 ngày
5. Set 2 HttpOnly cookie: access_token, refresh_token
6. Ghi activity log
7. Frontend: localStorage.setItem('isLoggedIn', 'true')
```

### 2. Gọi API (authenticated)

```
Request kèm cookie tự động (withCredentials: true)
  → dependencies.get_current_user()
  → Decode JWT, kiểm tra type === "access"  ← quan trọng
  → Query DB kiểm tra user tồn tại + is_active
  → Inject user vào route handler
```

### 3. Refresh Token (tự động)

```
Access token hết hạn → BE trả 401
  → Interceptor (axiosClient.ts) bắt 401
  → Singleton: chỉ 1 request refresh tại 1 thời điểm
  → POST /api/v1/auth/refresh:
      a. Decode refresh token
      b. Kiểm tra jti trong revoked_tokens (blacklist)
      c. Query DB: user tồn tại + is_active
      d. Blacklist jti cũ → cấp refresh token MỚI (rotate)
      e. Cấp access token mới
  → Retry toàn bộ request đang chờ
```

### 4. Đăng xuất

```
POST /api/v1/auth/logout
  → Decode refresh token, insert jti vào revoked_tokens
  → Delete cookie access_token + refresh_token
  → Frontend: xóa localStorage, navigate /login
```

### 5. Trở lại sau khi token hết hạn

```
Không remember_me, sau >1 ngày:
  → access_token cookie: hết hạn
  → refresh_token cookie: hết hạn
  → ProtectedRoute gọi /users/me → 401
  → Interceptor thử /auth/refresh → 401 (cookie hết)
  → Interceptor catch: xóa localStorage → window.location.href = '/login'
  → Redirect về trang login ✅
```

---

## Token

| | Không Remember me | Remember me |
|---|---|---|
| Access token | `ACCESS_TOKEN_EXPIRE_MINUTES` | `ACCESS_TOKEN_REMEMBER_ME_MINUTES` |
| Refresh token | `REFRESH_TOKEN_SHORT_EXPIRE_DAYS` ngày | `REFRESH_TOKEN_EXPIRE_DAYS` ngày |
| Lưu ở | HttpOnly Cookie | HttpOnly Cookie |
| `secure` flag | `not DEBUG_MODE` | `not DEBUG_MODE` |

Giá trị mặc định trong `.env`:

```env
ACCESS_TOKEN_EXPIRE_MINUTES=15        # Không remember_me
ACCESS_TOKEN_REMEMBER_ME_MINUTES=1440 # Remember_me (1 ngày)
REFRESH_TOKEN_SHORT_EXPIRE_DAYS=1     # Không remember_me
REFRESH_TOKEN_EXPIRE_DAYS=7           # Remember_me
DEBUG_MODE=False                      # False → secure=True (HTTPS)
LOGIN_MAX_ATTEMPTS=5                  # Số lần sai tối đa
LOGIN_LOCKOUT_MINUTES=5               # Thời gian khóa (phút)
```

> Tất cả thông số token đều cấu hình qua `.env`, không hardcode trong code.

---

## Blacklist (revoked_tokens)

Collection MongoDB lưu refresh token đã bị vô hiệu hóa:

```json
{
  "jti": "uuid-v4-string",
  "expires_at": "ISODate"
}
```

- TTL index trên `expires_at` → MongoDB tự xóa document sau khi token hết hạn
- Token bị blacklist khi: **logout** hoặc **rotate** (mỗi lần refresh)
- Tạo index tự động khi app khởi động (`database._setup_indexes()`)

---

## Bảo mật đã implement

| Cơ chế | Mô tả |
|---|---|
| HttpOnly Cookie | JS không đọc được token → chống XSS |
| SameSite=Lax | Chống CSRF cơ bản |
| `secure` flag dynamic | HTTP dev / HTTPS production tự động |
| Refresh Token Rotation | Mỗi lần refresh → token cũ bị blacklist, cấp token mới |
| Token Blacklist (MongoDB TTL) | Logout thật sự, token không tái sử dụng được |
| Token type check | Refresh token **không thể** dùng thay access token |
| User active check on refresh | User bị deactivate → refresh thất bại ngay |
| Singleton refresh | Nhiều request cùng 401 → chỉ gọi refresh 1 lần |
| Lockout configurable | Sai password `LOGIN_MAX_ATTEMPTS` lần → khóa `LOGIN_LOCKOUT_MINUTES` phút |
| HTTP status đúng chuẩn | 401 Unauthorized / 403 Forbidden / không lộ "user not found" |
| bcrypt password hash | Không lưu plaintext |
| CORS whitelist | Chỉ allow origins cụ thể (không dùng wildcard) |
| Null check `error.config` | Tránh crash khi network error |
| Clear subscribers on fail | Tránh memory leak khi refresh thất bại |

---

## Phân quyền (RBAC)

### Roles

| Role | Mô tả |
|---|---|
| `admin` | Toàn quyền |
| `manager` | Quản lý thiết bị, nhân viên |
| `staff` | Thao tác cơ bản |
| `client` | Chỉ Client Portal |

### Backend — Dependency Injection

```python
# Yêu cầu đăng nhập
Depends(get_current_user)

# Yêu cầu quyền cụ thể
Depends(require_permissions(["devices.manage"]))

# Chỉ admin
Depends(get_admin_only_user)
```

### Frontend — Route Guards

```tsx
<ProtectedRoute />          // yêu cầu đăng nhập (mọi role)
<ManagerProtectedRoute />   // admin hoặc manager
<AdminProtectedRoute />     // chỉ admin
```

---

## Lưu ý vận hành

- **Đổi `SECRET_KEY`** → invalidate toàn bộ token đang active → mọi user bị logout ngay
- **`DEBUG_MODE`** kiểm soát `secure` flag trên cookie:
  - `True` → `secure=False` → cookie gửi qua HTTP (nội bộ, LAN, localhost)
  - `False` → `secure=True` → cookie chỉ gửi qua HTTPS (bắt buộc nếu có SSL)
- **Docker nội bộ HTTP** (không có SSL): `DEBUG_MODE=True` — CORS allow mọi origin (bảo mật đã do Docker bridge network + LAN kiểm soát), cookie không cần HTTPS, không cần cấu hình `VITE_BASE_URL`
- **Docker có HTTPS** (nginx/traefik với SSL): `DEBUG_MODE=False` — CORS strict theo `VITE_BASE_URL`, cookie chỉ gửi qua HTTPS
- **`VITE_BASE_URL`** chỉ cần thiết khi `DEBUG_MODE=False`
- Collection `revoked_tokens` tự tạo và tự dọn bởi MongoDB TTL index, không cần can thiệp thủ công
- Muốn đổi thời gian token: chỉ sửa `.env`, không cần đụng code
