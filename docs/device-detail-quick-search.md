# Tìm nhanh thiết bị trên trang chi tiết (SRL)

**Ngày**: 08/04/2026

## Mục đích

Trên màn hình chi tiết thiết bị (client và admin SRL), người dùng cần chuyển nhanh sang thiết bị khác để đọc **thông số kỹ thuật** và so sánh trực quan mà không phải quay lại danh sách đầy đủ.

## UX

- Vị trí: **một card riêng** trong cột trái, **ngay dưới** card ảnh/thumbnail (không nằm trong ô avatar). Cột phải vẫn là **Thông số kỹ thuật** đầy đủ của thiết bị đang mở.
- **Xem nhanh**: chọn một dòng trong kết quả tìm → gọi `GET /srl/devices/{id}` và hiển thị **bảng thông số nhỏ** (tối đa 12 dòng theo `spec_order` / `display`) ngay trong card; nút **Mở trang chi tiết đầy đủ** để chuyển sang trang detail của thiết bị đó. Chọn đúng thiết bị hiện tại → chỉ hiện gợi ý, không tải lại.
- Một ô tìm kiếm nhỏ: gõ từ khóa → danh sách gợi ý (tối đa 15 bản ghi) → chọn một dòng để **điều hướng** tới trang chi tiết thiết bị tương ứng.
- Debounce (~350ms) để giảm số request khi gõ.

## Backend

- Endpoint: `GET /api/v1/srl/devices` với query `skip`, `limit`, `search` (đã dùng ở `DeviceList` / `useSrlDeviceListData`).
- Yêu cầu xác thực: `get_current_user` (JWT), không cần quyền `devices.manage` cho đọc danh sách/chi tiết.
- **Ghi chú bảo mật**: Chuỗi `search` được đưa vào `$regex` trên MongoDB; backend nên tiếp tục giới hạn độ dài / thoát ký tự đặc biệt regex nếu mở rộng (xem OWASP, skill `api-security-best-practices`). Phía FE giới hạn độ dài input (ví dụ 120 ký tự) để giảm tải và lạm dụng.

## Frontend

- Component dùng chung: `frontend/src/components/srl/DeviceDetailQuickSearch.tsx`.
- Tích hợp:
  - `frontend/src/modules/client/ClientDeviceDetail.tsx` → điều hướng `/client/products/:id`.
  - `frontend/src/modules/srl/DeviceDetail.tsx` → điều hướng `/admin/srl/devices/:id`.
- **Danh sách thiết bị** (`DeviceList` + `deviceList/useSrlDeviceListData`): không đổi UI; module này đã có thanh tìm kiếm chính trên bảng. Tài liệu này mô tả thêm **quick switch** trên trang detail để bổ trợ luồng so sánh nhanh.

## i18n

Khóa dưới `client.device_detail.*` (dùng chung cho cả admin detail vì màn admin SRL đã dùng cùng namespace cho tiêu đề “Specifications”):

- `quick_search_placeholder`
- `quick_search_aria_label` (trợ năng: mô tả ô tìm)
- `quick_search_empty`
- `quick_search_loading`

## Style

- Class trong `frontend/src/styles/admin/srl/admin-device-detail.css` (đã import bởi các trang detail SRL/client tương ứng).
