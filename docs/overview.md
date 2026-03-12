# Tổng quan Dự án

## Mô tả

**TECH-device** là ứng dụng web full-stack để quản lý thiết bị kỹ thuật, hỗ trợ nhiều vai trò người dùng (Admin, Manager, Staff, Client), tính năng so sánh sản phẩm, quản lý nhân sự, thông báo và theo dõi hợp đồng/dịch vụ.

## Tech Stack

### Backend
| Thành phần | Công nghệ |
|-----------|-----------|
| Language | Python 3.x |
| Framework | FastAPI (async) |
| Database | MongoDB (via Motor - async driver) |
| Auth | JWT (Cookie-based, Access + Refresh token) |
| Validation | Pydantic v2 |
| Containerization | Docker |

### Frontend
| Thành phần | Công nghệ |
|-----------|-----------|
| Framework | React 19.2.0 |
| Build tool | Vite |
| Language | TypeScript |
| Styling | TailwindCSS |
| State | Zustand |
| HTTP | Axios |
| Routing | React Router v7 |
| i18n | i18next (Tiếng Anh + Tiếng Việt) |

## Triển khai (Docker)

```yaml
Services:
  mongodb:   port 27018
  backend:   port 55001
  frontend:  port 44001
```

Tất cả services được orchestrate qua `docker-compose.yml`.

## Modules chính

| Module | Mô tả |
|--------|-------|
| **Auth** | Đăng ký, đăng nhập, refresh token, phân quyền |
| **SRL** | Quản lý thiết bị (device list, detail, edit) |
| **CMP** | So sánh sản phẩm (brand, category, device matrix) |
| **HRM** | Quản lý nhân sự (employee, department) |
| **Admin** | Dashboard, user management, role permissions |
| **Client** | Portal khách hàng (xem sản phẩm, so sánh, hợp đồng) |
| **Notification** | Hệ thống thông báo real-time |

## Vai trò người dùng

| Role | Quyền |
|------|-------|
| `admin` | Toàn quyền hệ thống |
| `manager` | Quản lý thiết bị, nhân viên |
| `staff` | Thao tác cơ bản |
| `client` | Chỉ xem portal khách hàng |
