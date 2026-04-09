# TECH-device — Tài liệu Dự án

Thư mục này chứa tài liệu thiết kế và kiến trúc tổng thể của dự án TECH-device.

## Danh sách tài liệu

| File | Nội dung |
|------|----------|
| [overview.md](overview.md) | Tổng quan dự án, tech stack, triển khai |
| [backend.md](backend.md) | Kiến trúc Backend (FastAPI + MongoDB) |
| [frontend.md](frontend.md) | Kiến trúc Frontend (React + Vite + TypeScript) |
| [database.md](database.md) | Schema MongoDB, collections, quan hệ dữ liệu |
| [api.md](api.md) | Danh sách API endpoints |
| [auth.md](auth.md) | Hệ thống xác thực & phân quyền |
| [secret-rotation.md](secret-rotation.md) | Runbook xoay SECRET_KEY và vận hành an toàn |
| [refactor-admin-modules.md](refactor-admin-modules.md) | Phân tích & kế hoạch refactor admin modules |
| [refactor-device-list-modules.md](refactor-device-list-modules.md) | Refactor CmpDeviceList & SRL DeviceList — tách module theo thư mục |

## Cấu trúc thư mục gốc

```
TECH-device/
├── backend/          # Python FastAPI REST API
├── frontend/         # React + Vite + TypeScript
├── docs/             # Tài liệu dự án (thư mục này)
├── docker-compose.yml
└── README.md
```
