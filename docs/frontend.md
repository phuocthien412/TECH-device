# Tài liệu Hướng dẫn Tính năng Trải nghiệm Người dùng (Frontend)

Tài liệu này mô tả các tính năng, luồng hoạt động và trải nghiệm người dùng (UX) trên giao diện ứng dụng Web của hệ thống TECH-device. Hệ thống được xây dựng hướng tới tốc độ cao, hiển thị tốt trên mọi thiết bị và trải nghiệm mượt mà.

---

## 1. Tổng quan Giao diện Hệ thống

Hệ thống cung cấp hai nhóm giao diện chính:
*   **Giao diện Quản trị (Admin Dashboard)**: Dành cho nội bộ quản lý danh sách thiết bị, phân quyền nhân sự, và xem báo cáo thống kê.
*   **Giao diện Khách hàng (Client Portal)**: Dành cho khách hàng tra cứu thông tin thiết bị, kiểm tra tình trạng bảo hành và so sánh thông số kỹ thuật.

Cả hai giao diện đều được thiết kế để tự động co giãn và hiển thị tối ưu trên màn hình máy tính (PC), máy tính bảng (Tablet) và điện thoại di động (Mobile).

---

## 2. Quản lý Đăng nhập & Bảo mật Phiên làm việc

Hệ thống có cơ chế bảo vệ và duy trì đăng nhập thông minh:
*   **Giữ trạng thái đăng nhập**: Khi người dùng đăng nhập thành công, hệ thống sẽ cấp "Thẻ bảo mật" (Token) và ghi nhớ vào trình duyệt. Người dùng có thể tắt trình duyệt và mở lại mà không cần phải nhập mật khẩu lần nữa.
*   **Tự động gia hạn phiên làm việc**: Trong quá trình sử dụng, nếu "Thẻ bảo mật" sắp hết hạn, giao diện sẽ tự động "đi cửa sau" để xin cấp thẻ mới từ Máy chủ. Nhờ đó, người dùng sẽ không bao giờ bị văng ra ngoài một cách đột ngột khi đang thao tác dở dang.
*   **Bảo vệ các khu vực nội bộ**: Bất kỳ ai cố tình truy cập vào đường dẫn Quản trị (Admin) mà chưa đăng nhập hoặc không đủ quyền hạn (Ví dụ: Khách hàng cố tình gõ link của Quản lý Nhân sự), màn hình sẽ lập tức chặn lại và đẩy về trang Đăng nhập.

---

## 3. Tối ưu hóa Tốc độ & Trải nghiệm Tìm kiếm

Để đảm bảo trang web tải nhanh ngay cả khi có hàng chục ngàn thiết bị, hệ thống áp dụng các kỹ thuật sau:

*   **Tính năng chống tải trùng lặp**: Nếu người dùng bấm liên tục vào một trang hoặc mở nhiều khu vực cần cùng một lượng dữ liệu (Ví dụ: Tổng số thiết bị), giao diện sẽ tự động gộp các yêu cầu này làm một. Máy chủ chỉ trả lời 1 lần duy nhất và dữ liệu được chia sẻ cho toàn màn hình, giúp tiết kiệm mạng và tránh giật lag.
*   **Bộ nhớ đệm thông minh (Cache)**: Khi người dùng mở một danh sách (ví dụ: Lịch sử gửi Email) lần đầu tiên, dữ liệu sẽ được lưu tạm lại. Lần thứ hai mở lại, dữ liệu sẽ hiển thị ngay lập tức trong chớp mắt mà không có biểu tượng "Đang tải" (Loading).
*   **Chuyển đổi Tìm kiếm Siêu tốc**: Thanh tìm kiếm có khả năng tự động nhận dạng:
    *   Nếu dữ liệu ít (dưới 2000 dòng): Tìm kiếm và lọc chữ diễn ra ngay lập tức trên máy tính của người dùng (không cần chờ mạng).
    *   Nếu dữ liệu nhiều: Hệ thống tự động gửi từ khóa về máy chủ để tìm kiếm, đảm bảo trình duyệt không bị đơ.
*   **Bộ quản lý dữ liệu thông minh (React Query)**: Giống như việc bạn nhớ sẵn các số điện thoại hay dùng thay vì phải tra sổ danh bạ mỗi lần gọi. Hệ thống sẽ ghi nhớ các dữ liệu vừa tải về, giúp việc chuyển trang diễn ra tức thì và tự động tải lại nếu có sự cố mạng.

---

## 4. Hệ thống cập nhật dữ liệu tức thời (SSE)

Hệ thống có khả năng tự động "đẩy" thông tin mới nhất tới màn hình của bạn:
*   **Thông báo ngay lập tức**: Giống như nhận tin nhắn điện thoại, khi có thiết bị mới hoặc cảnh báo, hệ thống sẽ hiện thông báo ngay mà bạn không cần tải lại trang.
*   **Dữ liệu luôn mới**: Mọi thay đổi từ đồng nghiệp hay hệ thống đều được cập nhật liên tục và tự động trên màn hình của bạn.

---

## 5. Quản lý Tệp tin & Hình ảnh

Khi người dùng cần tải ảnh lên (Ảnh đại diện, ảnh thông số thiết bị):
*   **Kiểm tra tự động**: Hệ thống kiểm tra trước xem file đó có đúng là định dạng hình ảnh không (JPG, PNG) và có vượt quá dung lượng cho phép (20MB) không ngay trên giao diện, trước khi mất công tải lên mạng.
*   **Tối ưu lưu trữ**: Tên file sẽ được tự động đổi lại thành tên an toàn kèm theo thời gian để vĩnh viễn không bao giờ xảy ra lỗi trùng tên ảnh trên hệ thống.

---

## 6. Cá nhân hóa Trải nghiệm (Ngôn ngữ & Giao diện)

Hệ thống ghi nhớ sở thích cá nhân của từng người dùng:
*   **Đa ngôn ngữ (Tiếng Anh / Tiếng Việt)**: Người dùng có thể chuyển đổi ngôn ngữ ứng dụng dễ dàng. Mọi từ ngữ trên các nút bấm, danh sách, thanh công cụ sẽ thay đổi ngay lập tức.
*   **Chế độ Sáng / Tối (Light & Dark Mode)**: Hệ thống cung cấp giao diện Tối giúp dịu mắt khi làm việc ban đêm.
*   **Ghi nhớ thiết lập**: Lựa chọn ngôn ngữ và chế độ Sáng/Tối của bạn sẽ được lưu lại trong máy. Các lần mở ứng dụng sau, mọi thứ vẫn đúng như ý bạn muốn.

---

## 7. Xử lý Múi giờ Thông minh

Hệ thống giải quyết triệt để sự cố sai lệch thời gian:
*   Tất cả dữ liệu giờ giấc từ Máy chủ trả về đều theo chuẩn Giờ Quốc Tế (UTC).
*   Giao diện người dùng sẽ tự động biên dịch lại mọi cột mốc thời gian sang đúng Múi giờ Việt Nam (UTC+7) dựa trên nơi người dùng đang truy cập, giúp các thông báo thời gian luôn chính xác.

---

## 8. Xử lý Lỗi & Cảnh báo Thân thiện

Thay vì hiển thị các dòng thông báo lỗi kỹ thuật khó hiểu, hệ thống sẽ giao tiếp với người dùng qua:
*   **Thông báo Góc màn hình (Toast Notifications)**: 
    *   Màu Xanh: Thông báo các tác vụ thành công (Lưu thành công, Cập nhật hoàn tất).
    *   Màu Đỏ: Thông báo các tác vụ thất bại với lời giải thích rõ ràng (Mật khẩu quá ngắn, Email không đúng định dạng).
*   **Kiểm tra nhập liệu trực tiếp**: Khi điền form, nếu bạn nhập sai (ví dụ thiếu ký tự `@` trong email), ô chữ sẽ báo lỗi đỏ ngay tức thì để bạn biết đường sửa chữa, không cần phải bấm nút Gửi mới biết là mình sai.

---

## 9. Nâng cấp Giao diện gần đây (Tháng 5/2026)

*   **Dọn dẹp cấu trúc ngầm**: Các tính toán logic (chia màn hình, quy tắc dữ liệu) đã được gộp lại thành chức năng dùng chung, giúp web tải ổn định và nhất quán hơn.
*   **Quản lý dữ liệu mượt mà**: Ứng dụng tự động thử tải lại dữ liệu khi mạng của bạn bị yếu và loại bỏ hoàn toàn các màn hình chớp nháy vô lý trong suốt quá trình sử dụng.
