# Database Schema (MongoDB)

**Database:** MongoDB | **Driver:** Motor (async Python) | **Port:** 27018

> MongoDB không có schema cứng — đây là cấu trúc document thực tế của từng collection.

## Collections

### `users`
Tài khoản người dùng hệ thống.

```json
{
  "_id": "ObjectId",
  "email": "string (unique)",
  "hashed_password": "string",
  "full_name": "string",
  "role": "admin | manager | staff | client",
  "avatar": "string (URL)",
  "created_at": "datetime",
  "updated_at": "datetime"
}
```

### `employees`
Hồ sơ nhân viên (liên kết với users qua email).

```json
{
  "_id": "ObjectId",
  "employee_code": "string (unique)",
  "email": "string",
  "role": "string",
  "department": "string (department code)",
  "position": "string",
  "profile_data": {
    "phone": "string",
    "address": "string",
    "...": "..."
  }
}
```

### `departments`
Phòng ban tổ chức.

```json
{
  "_id": "ObjectId",
  "code": "string (unique)",
  "name": "string",
  "description": "string"
}
```

### `roles`
Vai trò động với danh sách quyền.

```json
{
  "_id": "ObjectId",
  "key": "string (unique, e.g. 'admin')",
  "name": "string",
  "permissions": ["string"],
  "department_id": "ObjectId | null"
}
```

### `cmp_brands`
Thương hiệu trong module CMP.

```json
{
  "_id": "ObjectId",
  "name": "string",
  "slug": "string (unique)",
  "logo": "string (URL)",
  "is_active": "boolean",
  "created_at": "datetime"
}
```

### `cmp_categories`
Danh mục sản phẩm (có thể lồng nhau qua parent_id).

```json
{
  "_id": "ObjectId",
  "brand_id": "ObjectId → cmp_brands",
  "parent_id": "ObjectId | null → cmp_categories",
  "name": "string",
  "slug": "string",
  "highlight_keys": ["string"]
}
```

### `cmp_devices`
Thiết bị trong module so sánh.

```json
{
  "_id": "ObjectId",
  "brand_id": "ObjectId → cmp_brands",
  "category_id": "ObjectId → cmp_categories",
  "name": "string",
  "display": {
    "key": "value"
  },
  "spec_order": ["string"],
  "filter": {
    "key": "value"
  },
  "images": ["string (URL)"],
  "created_at": "datetime",
  "updated_at": "datetime"
}
```

### `devices` (SRL)
Thiết bị quản lý nội bộ (SRL module).

```json
{
  "_id": "ObjectId",
  "name": "string",
  "brand": "string",
  "category": "string",
  "serial_number": "string",
  "status": "active | maintenance | expired",
  "assigned_to": "ObjectId → employees",
  "contract_start": "datetime",
  "contract_end": "datetime",
  "images": ["string"],
  "specs": { "key": "value" },
  "created_at": "datetime",
  "updated_at": "datetime"
}
```

### `notifications`
Thông báo hệ thống.

```json
{
  "_id": "ObjectId",
  "type": "string (e.g. 'info', 'warning')",
  "action": "string (e.g. 'created', 'updated')",
  "module": "string (e.g. 'srl', 'hrm')",
  "title": "string",
  "message": "string",
  "is_read": "boolean",
  "user_id": "ObjectId → users",
  "created_at": "datetime"
}
```

### `service_actions`
Theo dõi dịch vụ/bảo trì thiết bị.

```json
{
  "_id": "ObjectId",
  "device_id": "ObjectId → devices",
  "status": "string",
  "start_date": "datetime",
  "end_date": "datetime",
  "notes": "string",
  "created_by": "ObjectId → users"
}
```

## Quan hệ dữ liệu

```
users ──────────────── notifications (1:N)
users ──────────────── employees (1:1, via email)
employees ──────────── departments (N:1)
cmp_brands ─────────── cmp_categories (1:N)
cmp_brands ─────────── cmp_devices (1:N)
cmp_categories ──────── cmp_devices (1:N)
cmp_categories ──────── cmp_categories (self-ref, parent_id)
devices ─────────────── service_actions (1:N)
employees ──────────── devices (1:N, assigned_to)
```

> MongoDB không enforce foreign key — references là ObjectId và được resolve trong application layer.
