
# QUY ĐỊNH ĐẶT TÊN TÀI LIỆU VÀ TÀI SẢN (AITC-REG-01)

## 1. TỔNG QUAN LÝ THUYẾT
Tài liệu này thiết lập các tiêu chuẩn bắt buộc để quản lý dữ liệu số và tài sản vật lý của Công ty AITC, nhằm đảm bảo khả năng tìm kiếm, sao lưu và tuân thủ tiêu chuẩn ISO 27001.

### Nguyên tắc vàng (Core Principles):
- **Không dấu**: Tuyệt đối không viết tiếng Việt có dấu.
- **Ký tự cấm**: Không sử dụng các ký tự như `/ \ * ? < > |`.
- **Dấu phân cách**: Sử dụng dấu gạch ngang `-` hoặc gạch dưới `_`.
- **Định dạng ngày**: Luôn tuân thủ `YYYY.MM.DD` (Năm.Tháng.Ngày).
- **Giới hạn**: Tên không vượt quá **120 ký tự**.

---

## 2. CẤU TRÚC ĐẶT TÊN CHI TIẾT

### A. Đối với File (Tệp tin)
**Cấu trúc:** `[Mức độ bảo mật]-[Phòng ban]-[Loại tài liệu]-[Tên nội dung]-[Phiên bản]-[Ngày].ext`

- **Mức độ bảo mật:** `PUB` (Công khai), `INT` (Nội bộ), `CON` (Bảo mật).
- **Phòng ban:** `TEC` (Kỹ thuật), `HRA` (Nhân sự), `FIN` (Tài chính), `BDP` (Kinh doanh), `BOD` (Giám đốc).
- **Loại tài liệu:** `REG` (Quy định), `PRO` (Quy trình), `REP` (Báo cáo), `MOM` (Biên bản họp), `DOC` (Tài liệu vận hành).
- **Phiên bản:** `v0.1`, `v1.0`, `FINAL`.

### B. Đối với Dự án
- **Dự án nội bộ:** `[Mã loại]-[Tên dự án]-[Năm]`
- **Dự án khách hàng:** `[Mã khách hàng]-[Tên khách hàng]-[Tên dự án]-[Số hợp đồng]`

### C. Đối với Tài sản (Thiết bị)
**Cấu trúc:** `[Mã tiền tố]-[Số thứ tự]`
- `INF`: Thiết bị hạ tầng (Server, Switch).
- `USR`: Thiết bị người dùng (Laptop, Mouse).
- `SEC`: Thiết bị bảo mật (Firewall).

---

## 3. VÍ DỤ MINH HỌA

TEC-DOC-ThietBiSRL-v0.1-2026.04.14.xlsx

---

## 4. KIỂM TRA NHANH (CHECKLIST)
- [ ] File đã bỏ dấu tiếng Việt chưa?
- [ ] Ngày tháng đã viết theo dạng YYYY.MM.DD chưa?
- [ ] Có dùng ký tự đặc biệt cấm không?
- [ ] Đã có mã phòng ban và loại tài liệu chưa?

---
*Biên soạn dựa trên tài liệu AITC-REG-01 ban hành bởi CEO Phan Quang Vũ Thiên Ân.*
