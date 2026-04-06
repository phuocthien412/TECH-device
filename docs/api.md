# API Endpoints

**Base URL:** `http://localhost:55001/api/v1`

> Tất cả response đều theo format: `{"success": true/false, "data": ..., "message": "..."}`

## Auth (`/auth`)

| Method | Endpoint | Mô tả | Auth |
|--------|----------|-------|------|
| POST | `/auth/register` | Đăng ký tài khoản | Public |
| POST | `/auth/login` | Đăng nhập, set cookie | Public |
| POST | `/auth/logout` | Đăng xuất, clear cookie | Required |
| POST | `/auth/refresh` | Refresh access token | Cookie |
| GET | `/auth/verify` | Verify token hiện tại | Required |
| GET | `/auth/me` | Lấy thông tin user hiện tại | Required |

## Users (`/users`)

| Method | Endpoint | Mô tả | Role |
|--------|----------|-------|------|
| GET | `/users` | Danh sách users | Admin |
| GET | `/users/{id}` | Chi tiết user | Admin |
| PUT | `/users/{id}` | Cập nhật user | Admin |
| DELETE | `/users/{id}` | Xóa user | Admin |

## SRL - Devices (`/srl`)

| Method | Endpoint | Mô tả | Role |
|--------|----------|-------|------|
| GET | `/srl/devices` | Danh sách thiết bị | Auth |
| POST | `/srl/devices` | Tạo thiết bị mới | Manager+ |
| GET | `/srl/devices/{id}` | Chi tiết thiết bị | Auth |
| PUT | `/srl/devices/{id}` | Cập nhật thiết bị | Manager+ |
| DELETE | `/srl/devices/{id}` | Xóa thiết bị | Admin |

## Brands (`/brands`)

| Method | Endpoint | Mô tả | Role |
|--------|----------|-------|------|
| GET | `/brands` | Danh sách brand | Auth |
| POST | `/brands` | Tạo brand | Manager+ |
| PUT | `/brands/{id}` | Cập nhật brand | Manager+ |
| DELETE | `/brands/{id}` | Xóa brand | Admin |

## Categories (`/categories`)

| Method | Endpoint | Mô tả | Role |
|--------|----------|-------|------|
| GET | `/categories` | Danh sách category | Auth |
| POST | `/categories` | Tạo category | Manager+ |
| PUT | `/categories/{id}` | Cập nhật | Manager+ |
| DELETE | `/categories/{id}` | Xóa | Admin |

## CMP (`/cmp`)

| Method | Endpoint | Mô tả | Role |
|--------|----------|-------|------|
| GET | `/cmp/brands` | Danh sách CMP brand | Auth |
| POST | `/cmp/brands` | Tạo CMP brand | Manager+ |
| GET | `/cmp/categories` | Danh sách CMP category | Auth |
| POST | `/cmp/categories` | Tạo CMP category | Manager+ |
| GET | `/cmp/devices` | Danh sách CMP device | Auth |
| POST | `/cmp/devices` | Tạo CMP device | Manager+ |
| PUT | `/cmp/devices/{id}` | Cập nhật CMP device | Manager+ |
| DELETE | `/cmp/devices/{id}` | Xóa CMP device | Admin |

## Comparisons (`/comparisons`)

| Method | Endpoint | Mô tả | Role |
|--------|----------|-------|------|
| GET | `/comparisons` | Ma trận so sánh | Auth |
| POST | `/comparisons` | Tạo so sánh mới | Auth |

## Employees (`/employees`)

| Method | Endpoint | Mô tả | Role |
|--------|----------|-------|------|
| GET | `/employees` | Danh sách nhân viên | Manager+ |
| POST | `/employees` | Thêm nhân viên | Manager+ |
| GET | `/employees/{id}` | Chi tiết nhân viên | Manager+ |
| PUT | `/employees/{id}` | Cập nhật nhân viên | Manager+ |
| DELETE | `/employees/{id}` | Xóa nhân viên | Admin |

## Departments (`/departments`)

| Method | Endpoint | Mô tả | Role |
|--------|----------|-------|------|
| GET | `/departments` | Danh sách phòng ban | Auth |
| POST | `/departments` | Tạo phòng ban | Admin |
| PUT | `/departments/{id}` | Cập nhật | Admin |
| DELETE | `/departments/{id}` | Xóa | Admin |

## Roles (`/roles`)

| Method | Endpoint | Mô tả | Role |
|--------|----------|-------|------|
| GET | `/roles` | Danh sách roles | Admin |
| POST | `/roles` | Tạo role | Admin |
| PUT | `/roles/{id}` | Cập nhật quyền | Admin |
| DELETE | `/roles/{id}` | Xóa role | Admin |

## Notifications (`/notifications`)

| Method | Endpoint | Mô tả | Role |
|--------|----------|-------|------|
| GET | `/notifications` | Danh sách thông báo | Auth |
| PUT | `/notifications/{id}/read` | Đánh dấu đã đọc | Auth |
| PUT | `/notifications/read-all` | Đọc tất cả | Auth |
| DELETE | `/notifications/{id}` | Xóa thông báo | Auth |

## Admin (`/admin`)

| Method | Endpoint | Mô tả | Role |
|--------|----------|-------|------|
| GET | `/admin/dashboard` | Thống kê dashboard | Admin |
| GET | `/admin/users` | Quản lý users | Admin |
| GET | `/admin/smtp-config` | Lấy cấu hình SMTP | `smtp.manage` |
| PUT | `/admin/smtp-config` | Cập nhật cấu hình SMTP | `smtp.manage` |
| POST | `/admin/smtp-config/test` | Test SMTP | `smtp.manage` |
| GET | `/admin/smtp-email-history` | Lịch sử gửi email SMTP | `smtp.manage` |
| POST | `/admin/expiry-email/run` | Chạy tay gửi email sắp hết hạn | `smtp.manage` |
| POST | `/admin/expiry-email/send` | Gửi tay email thông báo thiết bị đến danh sách email nhập vào | `smtp.manage` |

## Uploads (`/uploads`)

| Method | Endpoint | Mô tả | Role |
|--------|----------|-------|------|
| POST | `/uploads/image` | Upload ảnh | Auth |
| POST | `/uploads/file` | Upload file | Auth |

## Health (`/health`)

| Method | Endpoint | Mô tả |
|--------|----------|-------|
| GET | `/health` | Kiểm tra trạng thái server |
