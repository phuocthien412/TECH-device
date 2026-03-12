# Refactor Plan — Admin Modules

> Phân tích và kế hoạch tối ưu các file trong `frontend/src/modules/admin/`

## Tổng quan

| File | Dòng | Trạng thái | Ưu tiên |
|------|------|-----------|---------|
| `AdminProfile.tsx` | 610 | ✅ Đã refactor | - |
| `RolePermissions.tsx` | 585 | ✅ Đã refactor | - |
| `Dashboard.tsx` | 551 | ✅ Đã refactor | - |
| `NotificationList.tsx` | 542 | ✅ Đã refactor | - |
| `ServiceCalendar.tsx` | 461 | Cần refactor | 🟠 Trung bình |
| `UserList.tsx` | 321 | Tối ưu nhẹ | 🟡 Thấp |
| `ExpiringDevices.tsx` | 256 | Tối ưu nhẹ | 🟡 Thấp |
| `HelpGuide.tsx` | 1 (re-export) | ✅ Đã refactor | - |

---

## Cross-file: Hooks dùng chung

Trước khi refactor từng file, cần tạo các hooks dùng chung tại `frontend/src/hooks/`:

| Hook | Dùng trong | Mục đích |
|------|-----------|---------|
| `useImageUrl.ts` | 5 files | Chuẩn hóa logic `FILE_BASE_URL + path` |
| `usePagination.ts` | NotificationList, UserList, ExpiringDevices | State + helpers phân trang |
| `useBreakpoints.ts` | NotificationList, Dashboard, ServiceCalendar | Responsive detection (hiện định nghĩa trong NotificationList) |

---

## 1. AdminProfile.tsx — 610 dòng 🔴

### Vấn đề

- **Password field lặp 3 lần** (lines 470–582): ~115 dòng markup giống hệt nhau cho old/new/confirm password
- **13 useState rải rác**: loading, submitting, uploadingAvatar, formValues, errors, initialData, isDirty, showPasswordSection, showOld/New/ConfirmPassword, avatarPreview, avatarSize, roleNames, departmentName
- **Inline styles nhiều chỗ** (lines 374, 491–499, 528–536, 565–573)
- **Duplicate `getImageUrl` logic** xuất hiện lại ở nhiều file khác

### Kế hoạch tách

```
modules/admin/AdminProfile/
├── index.tsx                    ← Component chính (~120 dòng)
├── components/
│   ├── AvatarUploader.tsx       ← Avatar display + upload/remove (lines 327–390)
│   ├── PasswordField.tsx        ← Reusable input với toggle (thay 3 block lặp)
│   └── ReadOnlyField.tsx        ← Display-only field (email, department)
└── hooks/
    ├── useProfileForm.ts        ← Tất cả form state + validation + submit
    └── useAvatarResize.ts       ← ResizeObserver cho avatar (lines 113–125)
```

### Nhóm state sau refactor

```typescript
// hooks/useProfileForm.ts
const { formValues, errors, isDirty, handleChange, handleSubmit, submitting } = useProfileForm();

// hooks/useAvatarResize.ts
const { avatarSize, avatarWrapRef } = useAvatarResize();

// Component chính còn lại
const [loading, setLoading] = useState(false);
const [showPasswordSection, setShowPasswordSection] = useState(false);
const [avatarPreview, setAvatarPreview] = useState<string | undefined>();
```

### Ước tính kết quả

| | Trước | Sau |
|-|-------|-----|
| `index.tsx` | 610 dòng | ~120 dòng |
| Files tổng | 1 | 5 |
| PasswordField tái sử dụng | Không | Có (3 lần) |

---

## 2. RolePermissions.tsx — 585 dòng 🔴

### Vấn đề

- **Form state duplicate**: `createForm`/`createErrors` và `editForm`/`editErrors` cùng kiểu, cùng logic validate
- **Permission rendering lặp** (lines 401–469): Admin và client permission groups gần như giống nhau
- **2 modal giống nhau** (create + edit): cùng fields, chỉ khác title + initial values
- **Department select lặp** trong cả 2 modal (lines 510–520, 568–578)

### Kế hoạch tách

```
modules/admin/RolePermissions/
├── index.tsx                    ← Layout chính + state điều phối (~100 dòng)
├── components/
│   ├── RoleList.tsx             ← Danh sách role bên trái (lines 290–365)
│   ├── PermissionPanel.tsx      ← Panel quyền bên phải (lines 367–473)
│   ├── PermissionGroup.tsx      ← Một nhóm quyền (admin/client) — thay lặp
│   └── RoleFormModal.tsx        ← Modal dùng chung cho create + edit (lines 477–580)
└── hooks/
    ├── useRoleForm.ts           ← Form state + validate (dùng cho cả create/edit)
    └── useRoleData.ts           ← Fetch roles, departments, CRUD handlers
```

### Refactor RoleFormModal

```typescript
// Thay vì 2 modal riêng, dùng 1:
<RoleFormModal
  mode="create" | "edit"
  initialValues={editForm}
  open={createModalOpen || editModalOpen}
  onSubmit={mode === 'create' ? handleCreate : handleEdit}
  onClose={handleClose}
/>
```

### Ước tính kết quả

| | Trước | Sau |
|-|-------|-----|
| `index.tsx` | 585 dòng | ~100 dòng |
| Duplicate modal code | ~103 dòng × 2 | 1 file ~80 dòng |

---

## 3. Dashboard.tsx — 551 dòng 🔴

### Vấn đề

- **JSX render block 298 dòng** (lines 250–548): Không thể scan nhanh
- **2 aggregation giống nhau** (lines 149–158, 160–169): `topCategories` và `topBrands` cùng pattern `useMemo`
- **Polling setup** (lines 105–114) trộn lẫn với fetch logic
- **SVG gradient hardcoded trong JSX** (lines 269–280)
- **`getImageUrl` duplicate** — xuất hiện lần thứ n trong codebase

### Kế hoạch tách

```
modules/admin/Dashboard/
├── index.tsx                    ← Layout + hooks wiring (~80 dòng)
├── components/
│   ├── DashboardHeader.tsx      ← Title + live indicator (lines 252–265)
│   ├── StatCard.tsx             ← Card thống kê tái sử dụng (lines 283–326 pattern)
│   ├── ProgressWidget.tsx       ← CPU + Memory circular progress (lines 357–409)
│   ├── TrendBarChart.tsx        ← Monthly trend bars (lines 410–438)
│   ├── RecentDevicesSection.tsx ← Device list với avatars (lines 442–487)
│   └── TaxonomySection.tsx      ← Top categories + brands (lines 488–545)
└── hooks/
    ├── useDashboardData.ts      ← Fetch + polling setup (lines 52–114)
    ├── useResponsiveSizing.ts   ← ResizeObserver (lines 117–144)
    └── useDerivedStats.ts       ← Tất cả useMemo aggregations (lines 146–228)
```

### Ước tính kết quả

| | Trước | Sau |
|-|-------|-----|
| `index.tsx` | 551 dòng | ~80 dòng |
| Files tổng | 1 | 8 |

---

## 4. NotificationList.tsx — 542 dòng 🟠

### Vấn đề

- **`useBreakpoints` hook định nghĩa inline** (lines 36–70) — nên chuyển sang `hooks/useBreakpoints.ts` dùng chung
- **Mỗi action gọi 2 fetch** (fetch list + fetch unread count) — nên gộp vào 1 callback
- **Notification item JSX ~100 dòng** (lines 425–521): 3 cấp nesting
- **Icon/color mapping**: static map + switch statement cho cùng dữ liệu

### Kế hoạch tách

```
modules/admin/NotificationList/
├── index.tsx                    ← Layout + filter + pagination (~120 dòng)
├── components/
│   ├── NotificationItem.tsx     ← Item đơn với actions (lines 425–521)
│   ├── NotificationFilters.tsx  ← Status + module selects (lines 363–400)
│   └── NotificationActions.tsx  ← Header bulk actions (lines 314–359)
└── hooks/
    └── useNotificationActions.ts ← Tất cả CRUD + fetch logic (lines 96–211)
```

### Cần tạo shared hook

```typescript
// frontend/src/hooks/useBreakpoints.ts
// Extract từ lines 36–70 của NotificationList.tsx
// Dùng lại trong Dashboard, ServiceCalendar
```

### Ước tính kết quả

| | Trước | Sau |
|-|-------|-----|
| `index.tsx` | 542 dòng | ~120 dòng |

---

## 5. ServiceCalendar.tsx — 461 dòng 🟠

### Vấn đề

- **15+ inline style objects**: Nên dùng CSS classes hoặc Tailwind
- **Date key logic trùng** (lines 122–135, 140–143): Tính `dateKey` từ Dayjs ở 2 chỗ
- **Calendar cell JSX phức tạp** (lines 299–334): Badges + dots + conditional trong 1 block

### Kế hoạch tách

```
modules/admin/ServiceCalendar/
├── index.tsx                    ← State + wiring (~100 dòng)
├── components/
│   ├── FilterToolbar.tsx        ← Device + status filters (lines 236–263)
│   ├── CalendarGrid.tsx         ← Grid + header (lines 284–336)
│   ├── CalendarCell.tsx         ← Single day cell (lines 291–334)
│   ├── ActionCard.tsx           ← Service action detail card (lines 355–400)
│   └── ActionFormModal.tsx      ← Create action modal (lines 407–456)
├── serviceCalendar.css          ← Extract toàn bộ inline styles
└── hooks/
    ├── useServiceCalendar.ts    ← Fetch devices/actions + filtering
    └── useActionsByDate.ts      ← Group actions by date (memoized)
```

### Ước tính kết quả

| | Trước | Sau |
|-|-------|-----|
| `index.tsx` | 461 dòng | ~100 dòng |
| Inline styles | 15+ chỗ | 0 (CSS file) |

---

## 6. UserList.tsx — 321 dòng 🟡

### Vấn đề (nhẹ)

- `getImageUrl`, `getInitials` nên là shared utils
- Pagination logic đơn giản nhưng có thể dùng `usePagination` hook chung

### Kế hoạch tách (tùy chọn)

```
modules/admin/UserList/
├── index.tsx                ← (~100 dòng)
├── components/
│   ├── UserRow.tsx          ← Single user row (lines 204–273)
│   └── PaginationFooter.tsx ← Pagination controls (lines 285–315)
└── hooks/
    └── useUserList.ts       ← Fetch + role management (lines 44–156)
```

---

## 7. ExpiringDevices.tsx — 256 dòng 🟡

### Vấn đề (nhẹ)

- Magic numbers `10` và `90` (days thresholds) nên là constants
- `parseDateSafe`, `getDaysRemaining` nên chuyển vào `utils/dateUtils.ts`

### Kế hoạch tách (tùy chọn)

```
modules/admin/ExpiringDevices/
├── index.tsx                    ← (~80 dòng)
├── components/
│   └── ExpiringDevicesTable.tsx ← Table + rows (lines 181–224)
└── hooks/
    └── useExpiringDevices.ts    ← Fetch + enrich + filter + sort (lines 45–83)
```

```typescript
// utils/dateUtils.ts — dùng chung toàn dự án
export const EXPIRY_THRESHOLDS = { danger: 10, warning: 90 } as const;
export function parseDateSafe(value: unknown): Date | null { ... }
export function getDaysRemaining(date: Date | null): number | null { ... }
```

---

## Thứ tự thực hiện khuyến nghị

1. **Tạo shared hooks trước**: `useImageUrl`, `usePagination`, `useBreakpoints`
2. **AdminProfile** — tách `PasswordField` có impact lớn nhất (xoá ~200 dòng lặp)
3. **RolePermissions** — gộp 2 modal → `RoleFormModal` chung
4. **Dashboard** — tách components render lớn
5. **NotificationList** — tách `NotificationItem` + extract `useBreakpoints`
6. **ServiceCalendar** — extract inline styles ra CSS
7. **UserList**, **ExpiringDevices** — tùy chọn khi có thời gian
