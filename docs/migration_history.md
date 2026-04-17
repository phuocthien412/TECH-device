# React Query Migration History

Tài liệu này ghi nhận quá trình tái cấu trúc (refactoring) ứng dụng TECH-device để chuyển đổi việc fetch Data thủ công (sử dụng Axios State Models độc lập) sang hệ thống State Management thông minh của **React Query**. Mục tiêu chiến lược: loại bỏ Network calls dư thừa, xử lý lỗi `double-fetch` của React 18, và tối ưu hóa bộ nhớ đệm (caching).

## Phase 1: Fixing Duplicate Network Requests & Gating Fetch Loops
- Khắc phục triệt để vấn đề "dội bom" request (`double-fetch`) khi component render hai lần trong môi trường React 18 Strict Mode.
- Thực hiện áp dụng biến chặn luồng (Guard) bằng `useRef` tại các file fetch list như `AdminDeviceList`, `ClientDeviceList`.
- Bổ sung logic `lastFetchedRef` được thiết kế để chỉ kích hoạt HTTP call mới khi Parameters (`search`, `page`, JSON filter) thực sự bị người sử dụng thay đổi. 
- *Kết quả*: Triệt tiêu hoàn toàn độ trễ khựng UI (Flicker) khi User lật trang.

## Phase 2: SRL Module Refactoring & Custom Hook Abstraction
- Xây dựng cụm Hook quy chuẩn `useSrlDevices.ts` tại thư mục root `/hooks`, cung cấp `useSrlDevicesList` & `useSrlDevicesCount`.
- Xóa bỏ `axiosClient` trong việc lấy List devices tại SRL.
- Áp dụng triết lý "Tách biệt Logic ra khỏi UI" cho màn hình lớn `DeviceEdit.tsx` (rút gọn từ ~700 dòng xuống ~250 dòng). Toàn bộ Logic thao tác Form, lưu trữ Json, xử lý Validation hình ảnh được bốc sang custom Hook riêng: `useDeviceEditData`.

## Phase 3: CMP Module Complete Integration
- Chuyển dời tư duy từ SRL sang toàn bộ thư mục `/src/modules/cmp`.
- Nâng cấp `useCmpDeviceListData` để sử dụng trực tiếp các React Query hooks (xóa bỏ cơ chế `fetchDevices` dùng Axios thủ công).
- Ứng dụng các Global Filter Hooks có sẵn như `useBrands()` và `useCategories()` vào `BrandSelect` và `CategorySelect`, giúp App chỉ cần fetch Danh mục và Nhãn Hàng duy nhất 1 lần khi User tương tác với bất kỳ component con nào.
- Dọn dẹp View của chi tiết thiết bị `CmpDeviceDetail.tsx`, loại bỏ manual useEffect loaders.

## Phase 4: Client Viewer Interfaces (Sắp triển khai)
- Tập trung vào tối ưu hóa tốc độ tải trang cho End-User (Phần Giao diện Khách hàng - Client Dashboard).
- Các Module trọng tâm: `ClientProductList`, `ClientExpiringProducts`, `ClientComparison`, v.v...
- Định hướng sử dụng lại những React Query Hooks mạnh mẽ đã được định hình tại Phase 2 và Phase 3 nhằm cung cấp trải nghiệm lướt Web không độ trễ ("Zero-Latency Navigation") cho người mua (End User).
