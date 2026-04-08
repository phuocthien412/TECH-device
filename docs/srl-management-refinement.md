# Cập nhật Hệ thống Quản lý Thiết bị SRL (01/04/2026)

Tài liệu này ghi lại các thay đổi quan trọng trong hệ thống quản lý thiết bị SRL, tập trung vào bảo mật, trải nghiệm người dùng (UX) và làm sạch dữ liệu.

## 1. Bảo mật Đăng nhập (Security Hardening)
Nhằm bảo vệ hệ thống trước các cuộc tấn công Brute-force và dò tìm tài khoản:
- **Thoát thông báo lỗi chung**: Tất cả các lỗi đăng nhập (sai email hoặc mật khẩu) đều hiển thị thông báo duy nhất: *"Email hoặc mật khẩu không chính xác"*.
- **Giới hạn thời gian đăng nhập**: Nút "Đăng nhập" sẽ bị khóa 3 giây sau mỗi lần thất bại để ngăn chặn các kịch bản tự động.
- **Tập trung hóa Style**: Chuyển toàn bộ CSS inline của trang Login vào file định danh `src/styles/auth.css`.

## 2. Chuẩn hóa Logic Trạng thái (30 Ngày)
Thống nhất logic "Sắp hết hạn" trên toàn bộ ứng dụng để khớp với quy trình làm việc thực tế:
- **Ngưỡng 30 ngày**: Thiết bị được coi là "Sắp hết hạn" nếu thời gian còn lại `<= 30 ngày`.
- **Đồng bộ mọi nơi**: Logic này áp dụng đồng nhất trên Web UI, Xuất Excel và Nhập Excel.

## 3. Cải tiến Xuất/Nhập Excel (Excel Integration)
Đảm bảo dữ liệu chuyên nghiệp và không bị rác bởi các công thức Excel:
- **Xuất Excel**: Thêm cột **"Status"** hiển thị trực tiếp chữ (Hết hạn, Sắp hết hạn, Còn hạn). Tự động xóa các đoạn mã công thức trong cột Ghi chú khi xuất.
- **Nhập Excel**: 
    - Ưu tiên giữ lại ghi chú thực tế do người dùng tự nhập.
    - Tự động bỏ qua (Filter) các chuỗi bắt đầu bằng dấu `=` (công thức Excel) để tránh lưu rác vào Database.
    - Sửa lỗi hệ thống tự động ghi đè ghi chú của người dùng.

## 4. Tính năng Chỉnh sửa Ghi chú Trực tiếp (Inline Editing)
Tối ưu hóa quy trình làm việc của Admin tại trang Danh sách:
- **Chỉnh sửa tại chỗ**: Nhấn vào cột Ghi chú để chuyển sang chế độ nhập (Textarea).
- **Tự động lưu (Auto-save)**: Lưu dữ liệu ngay khi người dùng nhấn ra ngoài (Blur) hoặc nhấn `Ctrl + Enter`.
- **Giao diện hiện đại**: Sử dụng viền tím đặc trưng và hiệu ứng Glassmorphism nhẹ cho ô nhập liệu.

---
## 5. Tái cấu trúc CSS theo module (Admin/Client/Common)
Chuẩn hóa lại toàn bộ cấu trúc stylesheet để dễ bảo trì và tránh file rác:
- **Phân nhóm theo chức năng**:
  - `src/styles/admin/...` cho màn hình/quy trình quản trị.
  - `src/styles/client/...` cho luồng người dùng client.
  - `src/styles/common/...` cho component dùng chung.
- **Di chuyển các cụm SRL/CMP còn rời rạc**:
  - `srl/smart-import` -> `admin/srl/smart-import.css`
  - `srl/manual-device-form` -> `admin/srl/manual-device-form.css`
  - `cmp/smart-import` -> `admin/cmp/smart-import/cmp-smart-import.css`
  - `cmp/comparison` -> `admin/cmp/comparison/cmp-comparison.css`
- **Làm sạch stylesheet dư thừa**:
  - Xóa các file không còn import thực tế như `cmp-device-detail.css`, `responsive.css`.
  - Đồng bộ lại toàn bộ import trong TS/TSX để không còn trỏ đến đường dẫn cũ.

## 6. Bổ sung Dark Mode cho màn hình quản trị trọng điểm
Tăng độ tương phản và tính nhất quán cho giao diện tối trên các màn hình:
- `admin/email/SendMail`
- `admin/email/EmailHistory`
- `hrm/DepartmentList`
- `srl/DeviceList`
- `cmp/CmpDeviceList`

Các cập nhật tập trung vào:
- nền card/panel, viền, badge trạng thái, input/select và empty/warning state trong dark mode;
- icon nền nổi bật hơn, text phụ/readability tốt hơn;
- duy trì chuẩn selector theo hệ thống theme: `[data-theme="dark"] ...`.

---
**Ngày cập nhật**: 08/04/2026

---

## 7. Tìm nhanh thiết bị trên trang chi tiết (quick switch)

Ô tìm nhỏ dưới ảnh chính trên **Client** và **Admin SRL** để gõ tên/model, chọn thiết bị khác và xem thông số kỹ thuật (so sánh nhanh). Chi tiết kỹ thuật và i18n: [device-detail-quick-search.md](./device-detail-quick-search.md).
