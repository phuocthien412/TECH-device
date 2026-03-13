# Kiến trúc Frontend

**Framework:** React 19 + Vite + TypeScript | **Styling:** TailwindCSS | **Port:** 44001

## Cấu trúc thư mục

```
frontend/src/
├── main.tsx                  # Entry point
├── App.tsx                   # Router setup (lazy-loaded routes)
├── api/
│   ├── axiosClient.ts        # Axios instance, interceptors (401 → auto refresh)
│   ├── departmentApi.ts
│   └── notificationApi.ts
├── types/                    # TypeScript type definitions
│   ├── auth.ts               # User, UserRole, AuthResponse
│   ├── device.ts             # DeviceRecord, ServiceStatus, SpecAttribute
│   ├── brand.ts, category.ts
│   ├── cmp.ts                # CMP types
│   ├── employee.ts, customer.ts, client.ts
│   └── admin.ts
├── store/
│   └── useAppStore.ts        # Zustand: theme, language, user, notifications
├── components/
│   ├── ui/                   # Button, Modal, Input, Card, Badge, Select, ...
│   ├── auth/                 # ProtectedRoute, AdminProtectedRoute, ManagerProtectedRoute
│   ├── layout/               # AdminLayout, ClientLayout, Sidebar, Footer, Breadcrumb
│   ├── common/               # ConfirmPopup, Toast, ImageUploader, SearchInput, ...
│   ├── chart/                # CustomerPieChart, DeviceGrowthChart, StatusPieChart
│   ├── comparison/           # SharedComparisonMatrix
│   ├── guards/               # AdminRouteGuard
│   └── context/              # SearchContext (React Context API)
├── modules/                  # Feature pages
│   ├── admin/                # Dashboard, UserList, RolePermissions, ...
│   ├── client/               # ClientDashboard, ClientProductList, ClientComparison, ...
│   ├── auth/                 # LoginPage, RegisterPage
│   ├── srl/                  # DeviceList, DeviceDetail, DeviceEdit, ManualDeviceForm
│   ├── cmp/                  # BrandManager, CategoryManager, ComparisonMatrix, ...
│   └── hrm/                  # EmployeeList, DepartmentList
├── hooks/
│   ├── useNotify.ts          # Toast notification hook
│   └── usePermissions.ts     # Kiểm tra quyền theo role
├── services/
│   └── notificationService.ts
├── i18n/
│   ├── config.ts
│   └── locales/
│       ├── en.json           # English
│       └── vi.json           # Tiếng Việt
└── styles/
    ├── ui-components.css
    └── ui.css
```

## State Management (Zustand)

`useAppStore.ts` quản lý global state:

```ts
{
  theme: 'light' | 'dark',
  language: 'en' | 'vi',
  user: User | null,
  notifications: Notification[],
  // actions: setTheme, setLanguage, setUser, ...
}
```

## Routing (React Router v7)

- Routes được **lazy-load** với `React.lazy()` + `Suspense` để code-splitting
- Route guards theo role:
  - `ProtectedRoute` — yêu cầu đăng nhập
  - `AdminProtectedRoute` — chỉ admin
  - `ManagerProtectedRoute` — admin hoặc manager

## HTTP Client (Axios)

`axiosClient.ts` cấu hình:
- Base URL từ `VITE_FILE_BASE_URL`
- `withCredentials: true` (gửi cookie)
- Interceptor tự động refresh token khi nhận 401
- Interceptor chuẩn hóa error response

## Modules chi tiết

### Admin Module (`modules/admin/`)
| File | Chức năng |
|------|-----------|
| `Dashboard.tsx` | Thống kê tổng quan |
| `UserList.tsx` | Quản lý người dùng |
| `RolePermissions.tsx` | Cấu hình quyền theo role |
| `NotificationList.tsx` | Quản lý thông báo |
| `PromptManager.tsx` | Quản lý AI prompts |
| `SystemReport.tsx` | Báo cáo tổng hợp + xuất Excel/CSV/JSON |
| `ExpiringDevices.tsx` | Thiết bị sắp hết hạn |
| `ServiceCalendar.tsx` | Lịch dịch vụ |
| `AdminContractOverview.tsx` | Tổng quan hợp đồng |

### Client Module (`modules/client/`)
| File | Chức năng |
|------|-----------|
| `ClientDashboard.tsx` | Dashboard khách hàng |
| `ClientProductList.tsx` | Danh sách sản phẩm |
| `ClientDeviceDetail.tsx` | Chi tiết thiết bị |
| `ClientComparison.tsx` | So sánh thiết bị |
| `ClientContractOverview.tsx` | Xem hợp đồng |

### SRL Module (`modules/srl/`)
Quản lý thiết bị: list, detail, edit, tạo thủ công.

### CMP Module (`modules/cmp/`)
So sánh sản phẩm: quản lý brand, category, device, ma trận so sánh.

### HRM Module (`modules/hrm/`)
Quản lý nhân sự: danh sách nhân viên, phòng ban.

## Libraries

| Library | Mục đích |
|---------|----------|
| React Router v7 | Client-side routing |
| Zustand | State management |
| Axios | HTTP requests |
| TanStack Table v8 | Data tables |
| Recharts | Charts & graphs |
| i18next | Đa ngôn ngữ (EN/VI) |
| Lucide React | Icons |
| ExcelJS | Export Excel |
| DnD Kit | Drag & drop |
| Day.js | Xử lý ngày giờ |
| SweetAlert2 | Alerts & modals |
| TailwindCSS | Utility-first CSS |

## Kiểm thử (Testing)

Hiện tại Front-end chủ yếu được kiểm thử thủ công và thông qua API logs.

- **Authentication**: Kiểm tra mã `access_token` và `refresh_token` trong Cookie.
- **RBAC**: Kiểm tra UI visibility dựa trên permissions.

Xem chi tiết tại [Hướng dẫn Kiểm thử](testing.md).
