# [DOC] Premium Admin Dashboard & Data Architecture (Phases 1-10)

## 1. Overview & Evolution

Tài liệu này đánh dấu sự tiến hóa toàn diện của hệ thống Quản trị (Admin Dashboard) qua 10 Giai đoạn (Phases) liên tục - đi từ việc tân trang Giao diện Cao cấp (Premium UI) cho đến việc tái cấu trúc hoàn toàn Tầng Xử lý Dữ liệu Frontend (Data-fetching Layer) bằng chuẩn công nghiệp **React Query**.

Hành trình được bắt đầu vì **2 điểm nghẽn lớn**:
- Ứng dụng quá phụ thuộc vào các khối `useEffect` và `useState` thủ công để gọi Axios. Trong cơ chế React 18 Strict Mode, việc này dẫn đến hàng loạt lỗi Double-Fetching và kẹt Cache cục bộ.
- Các Components chia sẻ chung 1 tập dữ liệu (ví dụ: Danh sách Roles, Danh sách Components) nhưng lại gọi API rời rạc gây lãng phí băng thông lớn, làm ứng dụng giật lag khi mở Form Modal.

---

## 2. Giải phẫu Sức mạnh: Tác dụng của React Query

Việc chúng ta đập bỏ hàng nghìn dòng code `axiosClient.get(...)` thủ công để thay bằng `useQuery` và `useMutation` đã đem lại các đặc quyền sau:

1. **Caching (Bộ Nhớ Đệm) "Ma thuật"**:
   - Thay vì mỗi Component (như `EmployeeForm` hay `RolePermissions`) phải tự lấy data độc lập lúc Render, React Query chia sẻ 1 bộ nhớ chung. Lần đầu click mở Modal sẽ tốn 100ms, nhưng những lần mở Modal sau, tùy chọn Dropdown sẽ hiện ra **tức thì (0ms)** vì được tải thẳng từ RAM.
2. **Loại bỏ Cờ (Flags) Trạng Thái Dư Thừa**:
   - Hoàn toàn xóa bỏ mô hình `const loading = useState(false)` và `const fetchedRef = useRef(false)`. React Query tự động tính toán sinh ra cờ biến `isLoading`, `isError`, loại trừ hẳn lỗi Dev bắt sai trạng thái Loading.
3. **Khả năng Báo Hiệu Đảo Ngược (Query Invalidation)**:
   - Trong quá khứ, nếu bạn Xóa 1 cái Máy ở Form A, bạn phải tự viết lệnh đẩy State mới vào Danh Sách B.
   - Hiện nay, chỉ cần sau khi Mutation thành công, ta gọi `queryClient.invalidateQueries(['devices'])`. React Query sẽ ngầm tự săn tìm tất cả những biểu đồ, lưới dữ liệu đang xài chung key `['devices']` và âm thầm thay đổi chúng trên giao diện mượt mà.
4. **Hủy Bỏ Promise dư thừa (Debounce & Cancellation)**:
   - Các Request cũ bị bỏ quên lập tức bị vô hiệu nếu người dùng chuyển Route, bảo vệ băng thông và CPU của Browser.

---

## 3. Nhật Ký Tiến Trình Ráp Nối (Xâu Chuỗi 10 Phases)

### 🔴 Khởi Động: Giao Diện Chuyên Nghiệp (Phases 1-3)
- **Thiết kế Glassmorphism & Shadow**: Đặt nền móng với hệ thống UI mượt mà, áp dụng Skeleton Loaders thay cho Loading Spinners cứng nhắc.
- **Tiền thân (useAsyncInit)**: Do chưa tích hợp React Query, chúng ta đã từng phải tự chế tạo Hook `useAsyncInit` và `useStream` nhằm chốt chặn Strict Mode.

### 🟡 Chuyển Giao: Đẩy React Query Vào Cốt Lõi (Phases 4-7)
- Nhận ra `useAsyncInit` bị hạn chế khi dữ liệu phức tạp hóa. Bắt đầu di cư toàn bộ luồng lấy dữ liệu Bảng mạch (CMP / SRL Devices), Sản phẩm, Khách hàng sang Hooks (`useSrlAllDevices`, `useUsers`, `useBrands`).
- Biến đổi các thao tác CRUD thành `useMutation`, giúp việc Xoá/Chỉnh Sửa tự đồng bộ ngược lên trang tổng quan mà không tạo độ trễ hay lag giật trang.

### 🟢 Phủ Sóng & Làm Sạch: Đưa Giao Diện Lên Cảnh Giới Mới (Phases 8-10)
- **Admin Dashboard (`Dashboard/index.tsx`)**: Đập bỏ khối `Promise.allSettled` thủ công. Rút gọn Dashboard thành điểm hội tụ của các `useQuery`, liên kết siêu tốc với Skeleton Loaders.
- **Tối Ưu Tốc Độ Form**: Các bộ Form cấp dưới (`EmployeeForm`) không còn tự gọi Axios lúc Load, ép Form hiển thị các Dropdown Role & Department không độ trễ.
- **Final Touch (`RolePermissions` & `ServiceCalendar`)**: Module cuối cùng cũng bị triệt bỏ Axios. Việc chuyển ngày/tháng trên Lịch Bảo Hành giờ đây tự động tiêm tham số (`start_date`, `end_date`) trực tiếp vào `useServiceActions(queryParams)`, tạo ra chức năng Pagination / Windowing mượt mà không cần bất kỳ khối `useEffect` bắt sự kiện nào.
- **Ngoại lệ Chiến Lược**: Quy định rõ những khu vực **Cấm dùng Cache**, tiêu biểu như các tác vụ kết xuất dữ liệu khổng lồ (Mass Export / `DataBackup.tsx`). Tác vụ này vẫn được giữ lại bằng API tĩnh nhằm chống tràn bộ nhớ Local.

---

## 4. Kết Luận
Quá trình nâng cấp dài hơi này không thực thi tính năng gì hoàn toàn "mới" về mặt logic chức năng, nhưng đã **cứu rỗi hoàn toàn Kiến Trúc mã nguồn**. Mọi luồng Fetching Data giờ đây đạt chuẩn mực Enterprise cực kỳ sạch sẽ, tốc độ thao tác cho Admin đã đạt đến trải nghiệm Siêu Tốc (Zero-latency Form Responces). Hệ thống sẵn sàng mở rộng và tiếp nhận thêm hàng trăm chức năng mà không e ngại "Phình" State hay xung đột Rendering.
