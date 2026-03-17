# Changelog - 17/03/2026

## Frontend

### Tính năng mới

#### `ColumnSettingsDropdown` — Component tái sử dụng
- Tạo component mới tại `frontend/src/components/common/ColumnSettingsDropdown.tsx`
- Dropdown chọn/ẩn cột với layout 2 cột, custom checkbox, count badge
- Click vào toàn bộ dòng (không chỉ ô vuông) để toggle cột
- Backdrop overlay để đóng khi click ra ngoài
- Dùng chung cho `DeviceList` (SRL) và `ContractOverviewCard`

---

### Sửa lỗi & cải tiến

#### `ContractOverviewCard`
- **Fix lỗi deselect all:** Khi bấm "Bỏ chọn tất cả", cột bị chọn lại ngay — nguyên nhân là `useEffect` kiểm tra `visibleColumns.size === 0` sẽ trigger lại, fix bằng cách kiểm tra `localStorage.getItem(storageKey) === null`
- Mặc định chỉ hiện **2 cột đầu** thay vì tất cả (`allColumns.slice(0, 2)`)
- Xóa props không dùng: `_columnSettingsLabel`, `_tableProps`
- Xóa inline style, chuyển sang CSS class
- Thay `(window as any).t` bằng `useTranslation`

#### `DeviceList` (SRL)
- Tích hợp `ColumnSettingsDropdown` thay thế dropdown tự viết
- Mặc định chỉ hiện 2 cột (không tính cột `actions`)
- Fix lỗi deselect all tương tự `ContractOverviewCard`

#### `ServiceCalendar`
- **i18n đầy đủ:** Tất cả chuỗi hardcoded → `t('admin.calendar.*')` cho cả tiếng Việt và tiếng Anh
- **Tên tháng theo ngôn ngữ:** `currentDate.locale(i18n.language).format('MMMM YYYY')`
- **Định dạng ngày sidebar:**
  - Tiếng Việt: `DD/MM/YYYY` (ví dụ: `17/03/2026`)
  - Tiếng Anh: `MMM D, YYYY` (ví dụ: `Mar 17, 2026`)
- **Ngày trong tuần từ i18n:** `t('admin.calendar.weeks', { returnObjects: true })`
- **Fix lỗi ESLint `react-hooks/set-state-in-effect`:** `fetchDevices` và `fetchActions` dùng async IIFE pattern trong `useEffect`
- **Fix modal Select thiếu viền:** Thêm CSS cho `.service-form-select .ui-select-trigger`
- **Fix icon lệch trong empty state:** Thêm `display: flex; align-items: center; justify-content: center` cho `.service-sidebar-empty-icon`
- Chuyển tất cả inline style sang CSS class

#### `admin-layout.css`
- Tăng `z-index` của `.admin-layout-header` từ `50` → `200` để dropdown thông báo không bị che bởi nội dung trang

---

### CSS mới

| File | Class thêm mới |
|---|---|
| `admin-contract-overview.css` | `.admin-contract-col-dropdown`, `.admin-contract-dropdown-grid`, `.admin-contract-col-checkbox`, `.admin-contract-col-label`, `.admin-contract-col-count-badge`, `.admin-contract-search-*` |
| `admin-service-calendar.css` | `.service-modal-form`, `.service-form-*`, `.service-action-*`, `.calendar-event-badge.status-*`, `.calendar-event-dot.status-*`, `.service-sidebar-empty-icon`, `.calendar-nav-btn`, `.service-filter-device/status` |

---

### i18n

Bổ sung keys trong `en.json` và `vi.json` cho namespace `admin.calendar`:

| Key | Vi | En |
|---|---|---|
| `weeks` | `["CN","T2","T3","T4","T5","T6","T7"]` | `["Sun","Mon","Tue","Wed","Thu","Fri","Sat"]` |
| `form.device` | Thiết bị | Device |
| `form.status` | Trạng thái | Status |
| `form.start_date` | Ngày bắt đầu | Start Date |
| `form.end_date` | Ngày kết thúc | End Date |
| `toast.create_success` | Tạo hành động thành công | Action created successfully |
| `toast.delete_success` | Xóa thành công | Deleted successfully |
| ... | ... | ... |



Chuyển getSpecValue ra ngoài component để tránh lỗi exhaustive-deps
Xóa prop columnSettingsLabel (không còn tồn tại trong ContractOverviewCard)