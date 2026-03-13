# Refactor — Device List Modules (CMP & SRL)

> Tách các file lớn `CmpDeviceList.tsx` (~620 dòng) và `DeviceList.tsx` (~900 dòng) thành các module nhỏ, có tổ chức theo thư mục riêng.

---

## Tổng quan kết quả

| File | Trước | Sau | Thay đổi |
|------|-------|-----|----------|
| `cmp/CmpDeviceList.tsx` | ~620 dòng | **103 dòng** | Chỉ còn phần render JSX |
| `srl/DeviceList.tsx` | ~900 dòng | **281 dòng** | Chỉ còn phần render JSX |

---

## Cấu trúc thư mục mới

```
frontend/src/modules/
├── cmp/
│   ├── CmpDeviceList.tsx          ← 103 dòng — UI shell (render only)
│   └── deviceList/                ← Thư mục chứa các module tách ra
│       ├── useCmpDeviceListData.ts  ← Toàn bộ state + logic + fetch
│       ├── cmpDeviceColumns.tsx     ← Builder cho cột của bảng
│       ├── cmpDeviceFilterGroups.ts ← Config bộ lọc
│       └── CmpDeviceListCard.tsx    ← Card wrapper (title + toolbar)
│
└── srl/
    ├── DeviceList.tsx             ← 281 dòng — UI shell (render only)
    └── deviceList/                ← Thư mục chứa các module tách ra
        ├── useSrlDeviceListData.ts  ← Toàn bộ state + logic + fetch
        ├── srlDeviceColumns.tsx     ← Builder cho cột của bảng
        └── srlDeviceHelpers.ts      ← Helpers, types, useBreakpoints hook
```

---

## Chi tiết từng module

### CMP — `cmp/deviceList/`

#### `useCmpDeviceListData.ts` (~251 dòng)
Hook tập trung toàn bộ logic của trang danh sách thiết bị CMP:

```typescript
const { devices, loading, columns, filterGroups, handleSearch, ... } =
    useCmpDeviceListData({ t, navigate, confirmDelete, notify });
```

| Nội dung | Mô tả |
|----------|-------|
| `useState` (10 biến) | devices, loading, search, selectedDevices, filterState, brandOptions, categoryOptions, total, pagination, previewImage, isMobile |
| `fetchDevices()` | Gọi API `/cmp/devices` + `/cmp/devices/count` với đầy đủ filter params (brand, category, wifi_standard, mimo, antenna_type, v.v.) |
| `fetchFilterOptions()` | Gọi API `/brands` và `/categories` để lấy danh sách filter |
| `handleDelete()` | Xóa thiết bị, refresh list, xóa khỏi selection |
| `toggleSelect()` | Chọn thiết bị để so sánh (tối đa 4 thiết bị) |
| `handleSelectAll()` | Chọn tất cả (tối đa 4) |
| `mergedBrandOptions`, `mergedCategoryOptions` | `useMemo` kết hợp dữ liệu từ API + thiết bị hiện tại |
| `filterGroups` | `useMemo` gọi `createCmpDeviceFilterGroups()` |
| `columns` | Gọi `buildCmpDeviceColumns()` trả về định nghĩa cột bảng |
| `handleCompare()` | Điều hướng đến trang so sánh ma trận |

#### `cmpDeviceColumns.tsx` (~155 dòng)
Builder function trả về mảng `ColumnType<CmpDevice>[]`:

```typescript
export const buildCmpDeviceColumns = ({
    t, isMobile, isAllSelected, selectedDevices, navigate,
    setPreviewImage, toggleSelect, handleSelectAll, confirmDelete, handleDelete
}: BuildCmpDeviceColumnsParams): ColumnType<CmpDevice>[]
```

Các cột được tạo: `select` (checkbox), `image`, `name/tags`, `info`, `actions`.

#### `cmpDeviceFilterGroups.ts` (~77 dòng)
Factory function trả về mảng `FilterGroup[]`:

```typescript
export const createCmpDeviceFilterGroups = (
    t, mergedBrandOptions, mergedCategoryOptions
): FilterGroup[]
```

Các nhóm filter: `brand`, `category`, `device_type`, `wifi_standard`, `mimo`, `spatial_streams`, `power_source`, `antenna_type`.

#### `CmpDeviceListCard.tsx` (~116 dòng)
Component bao ngoài toàn bộ trang, chứa phần tiêu đề và thanh công cụ:

```typescript
<CmpDeviceListCard
    isMobile={isMobile} selectedCount={...} t={t}
    searchValue={...} onSearch={...} onRefresh={...}
    onImportSuccess={...} onCompare={...}
>
    {/* filter + table + pagination */}
</CmpDeviceListCard>
```

Nội dung bên trong Card: `SearchInput`, nút Refresh, nút So sánh, nút Import (`CmpSmartImport`).

---

### SRL — `srl/deviceList/`

#### `useSrlDeviceListData.ts` (~410 dòng)
Hook tập trung toàn bộ logic của trang danh sách thiết bị SRL:

```typescript
const { loading, devices, columns, filterGroups, pagedDevices, ... } =
    useSrlDeviceListData({ t, navigate, confirmDelete, notify });
```

| Nội dung | Mô tả |
|----------|-------|
| `useState` (11 biến) | devices, loading, search, pagination, useClientPagination, sortState, showActions, previewImage, filterState, brandOptions, categoryOptions, showColumnMenu, visibleColumns |
| `useBreakpoints()` | Hook responsive → `isMobile` |
| `fetchDevices()` | Gọi API `/srl/devices` + `/srl/devices/count`; hỗ trợ chế độ fetch-all (client-side pagination) khi có filter |
| `fetchFilterOptions()` | Gọi API `/brands` và `/categories` |
| `handleDelete()` | Xóa thiết bị, refresh list |
| `hasActiveFilters` | `useMemo` kiểm tra có filter nào đang bật không |
| `fetchByFilterMode()` | Tự động chọn server-side hoặc client-side pagination tuỳ theo có filter hay không |
| `filteredDevices` | `useMemo` lọc theo brand/category phía client khi dùng client pagination |
| `sortedDevices` | `useMemo` sắp xếp theo `days_remaining` phía client |
| `pagedDevices` | `useMemo` phân trang phía client |
| `getServiceStatusMeta()` | Map service_status string → tone + label cho `<Tag>` |
| `handleSortDays()` | Toggle sort order: ascend → descend → off |
| `generatedColumns` | Gọi `buildSrlDeviceColumns()` |
| `visibleColumns` | Set độ hiển thị từng cột, lưu vào `localStorage` |
| `columns` | `useMemo` lọc `generatedColumns` theo `visibleColumns` |

#### `srlDeviceColumns.tsx` (~311 dòng)
Builder function trả về mảng `ColumnType<Device>[]`:

```typescript
export const buildSrlDeviceColumns = ({
    t, navigate, isMobile, showActions, sortOrder, getImageUrl, getPrimaryImage,
    getSpecValue, getDaysRemaining, getServiceStatusMeta, onSortDays,
    onPreviewImage, onDelete, confirmDelete, formatDate, truncateText
}: BuildSrlDeviceColumnsParams): ColumnType<Device>[]
```

Các cột được tạo: `image`, `name+mobile-info`, `contract`, `serial`, `SLA`, `timeline`, `days_remaining` (có sort), `status`, `service_status`, `note`, `actions`.

#### `srlDeviceHelpers.ts` (~106 dòng)
Chứa tất cả pure helpers và types dùng trong module SRL:

| Export | Loại | Mô tả |
|--------|------|-------|
| `NamedOptionEntity` | type | `{ name?: string }` |
| `Breakpoints` | type | `{ sm: boolean; md: boolean }` |
| `toUniqueSortedStrings()` | function | Deduplicate + sort mảng string |
| `hasSelectedFilters()` | function | Kiểm tra object filter có giá trị nào không |
| `useBreakpoints()` | hook | Lắng nghe `window.innerWidth`, trả về `{ sm, md }` |
| `getImageUrl(fileBaseUrl, path?)` | function | Xây URL ảnh từ base URL + path |
| `getSpecValue(record, key)` | function | Lấy giá trị spec từ `device.attributes[]` |
| `parseDateSafe(value)` | function | Parse string → Date an toàn |
| `getDaysRemaining(endDate)` | function | Tính số ngày còn lại đến ngày kết thúc |
| `getDeviceBrand(device)` | function | Lấy brand chuẩn hóa từ device |
| `getDeviceCategory(device)` | function | Lấy category chuẩn hóa từ device |

---

## Pattern thiết kế được áp dụng

### 1. Parameter-Object Pattern cho column/filter builders

Thay vì truyền nhiều tham số rời, tất cả builders đều nhận 1 object có type rõ ràng:

```typescript
// ✅ Cách dùng — dễ mở rộng, type-safe
const columns = buildCmpDeviceColumns({ t, isMobile, navigate, ... });

// ❌ Cách cũ — khó bảo trì khi thêm tham số
const columns = buildColumns(t, isMobile, navigate, ...);
```

### 2. Custom Hook tập trung logic (Container/Presenter)

Mỗi trang danh sách được tách thành 2 lớp:

```
useCmpDeviceListData  ←  logic (state, fetch, handlers)
CmpDeviceList         ←  render (JSX thuần, không có logic)
```

File component chính chỉ:
1. Khởi tạo các hook cần thiết (`useTranslation`, `useNavigate`, `useConfirmPopup`, `useNotify`)
2. Gọi `useCmpDeviceListData(...)` nhận toàn bộ state + handlers
3. Render JSX

### 3. Tổ chức theo thư mục tính năng

Các file hỗ trợ được tách vào thư mục con `deviceList/` nằm cạnh file chính:

```
cmp/
  CmpDeviceList.tsx     ← file chính — dễ tìm
  deviceList/           ← sub-modules — biết ngay chúng thuộc về CmpDeviceList
    useCmpDeviceListData.ts
    cmpDeviceColumns.tsx
    ...
```

---

## Lưu ý kỹ thuật

### getImageUrl — Thay đổi signature

Trong SRL, hàm `getImageUrl` cũ đóng closure trực tiếp trên `import.meta.env.VITE_FILE_BASE_URL`. Sau khi tách sang `srlDeviceHelpers.ts`, signature được thay đổi để nhận `fileBaseUrl` qua tham số:

```typescript
// Trước (closure)
const getImageUrl = (path?: string) => `${FILE_BASE_URL}${path}`;

// Sau (pure function)
export const getImageUrl = (fileBaseUrl: string | undefined, path?: string) => ...
```

Khi truyền vào column builder, wrapper được tạo để tương thích:

```typescript
buildSrlDeviceColumns({
    getImageUrl: (path) => getImageUrl(FILE_BASE_URL, path),
    ...
})
```

### visibleColumns — Đồng bộ với localStorage

Hook `useSrlDeviceListData` khởi tạo `visibleColumns` từ `localStorage`:

```typescript
const [visibleColumns, setVisibleColumns] = useState<Set<string>>(() => {
    const saved = localStorage.getItem('device_list_visible_columns');
    if (saved) return new Set(JSON.parse(saved));
    return new Set();
});
```

Mọi thay đổi đều được lưu lại ngay lập tức:

```typescript
localStorage.setItem('device_list_visible_columns', JSON.stringify(Array.from(newSet)));
```

### Pagination: Server-side vs Client-side

SRL DeviceList hỗ trợ 2 chế độ pagination tùy ngữ cảnh:

| Chế độ | Khi nào | Cách hoạt động |
|--------|---------|----------------|
| Server-side | Không có filter | Fetch từng trang qua API |
| Client-side | Có filter đang bật | Fetch toàn bộ 1 lần (`limit=10000`), lọc + phân trang ở client |

Trạng thái chế độ được lưu trong `useClientPagination: boolean`.
