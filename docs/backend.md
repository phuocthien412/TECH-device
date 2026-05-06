# Tài liệu Hướng dẫn Hoạt động Máy chủ (Backend)

Tài liệu này mô tả cách thức hệ thống Máy chủ (Backend) hoạt động ở "hậu trường" để phục vụ các yêu cầu từ giao diện người dùng. Máy chủ được thiết kế để chịu tải cao, bảo mật chặt chẽ và tự động hóa các quy trình hàng ngày.

---

## 1. Tổng quan Sức mạnh Hệ thống

Hệ thống được xây dựng trên một bộ khung xử lý "Bất đồng bộ" (Async). Điều này có nghĩa là khi có hàng nghìn người cùng bấm tìm kiếm thiết bị một lúc, máy chủ sẽ không bắt người này phải xếp hàng chờ người kia xử lý xong. Nó có thể tiếp nhận và giải quyết nhiều yêu cầu cùng một lúc, đảm bảo tốc độ phản hồi luôn mượt mà.

---

## 2. Hàng rào Bảo mật & Quản lý Quyền hạn

Đây là lớp bảo vệ quan trọng nhất của hệ thống để đảm bảo dữ liệu nội bộ không bị rò rỉ:

*   **Đăng nhập An toàn**: Khi người dùng đăng nhập, mật khẩu được băm (mã hóa) thành các chuỗi kí tự phức tạp (Ví dụ: từ `123456` thành `$2b$12$xy...`). Ngay cả lập trình viên hay quản trị viên hệ thống cũng không thể biết được mật khẩu gốc của người dùng.
*   **Thẻ thông hành (Token)**: Sau khi đăng nhập, hệ thống cấp một "thẻ thông hành" có thời hạn. Nếu thẻ này bị trộm, kẻ xấu cũng chỉ dùng được tối đa vài phút trước khi thẻ tự hủy. Hệ thống có khả năng tự phát hiện thẻ cũ và tự động đổi thẻ mới cho người dùng hợp lệ mà không cần họ phải đăng nhập lại.
*   **Phân quyền Nghiêm ngặt**: Hệ thống kiểm tra thẻ của người dùng *trước* khi cho phép họ xem bất kỳ báo cáo hay dữ liệu nào. Dù ai đó cố tình tìm được "đường dẫn ẩn" (link) đến trang quản lý thiết bị, nhưng nếu thẻ của họ chỉ là "Khách hàng", máy chủ sẽ lập tức chặn và báo lỗi `Cấm truy cập`. Quyền cấp/đổi vai trò chỉ được giao phó duy nhất cho tài khoản "Admin".

---

## 3. Cơ chế Chống quá tải & Chống tấn công (Rate Limiting)

Hệ thống có một "cảnh sát giao thông" ngầm để bảo vệ máy chủ khỏi các cuộc tấn công mạng hoặc thao tác lỗi:
*   **Giới hạn truy cập (Rate Limit)**: Nếu một máy tính (IP) liên tục F5 hoặc gửi quá 300 yêu cầu trong vòng 1 phút, hệ thống sẽ tạm thời khóa IP đó lại và báo "Bạn thao tác quá nhanh, vui lòng chờ".
*   **Bảo vệ ô Tìm kiếm công khai**: Khách hàng khi tra cứu thiết bị trên trang chủ chỉ được phép tra cứu 20 lần/phút. Nếu cố tình dùng phần mềm để dò quét dữ liệu, IP đó sẽ bị cấm cửa hoàn toàn trong vòng 30 phút.
*   **Chống dò mật khẩu**: Nhập sai mật khẩu 5 lần, tài khoản sẽ tự động khóa trong 5 phút để ngăn chặn robot dò pass.
*   **Hàng rào chống tấn công dồn dập (Chống DDOS)**: Khi có lượng lớn truy cập bất thường nhắm vào máy chủ (như một đám đông cố tình gây tắc nghẽn), hệ thống sẽ tự động kích hoạt bộ lọc để loại bỏ truy cập xấu, đảm bảo dịch vụ luôn thông suốt cho người dùng bình thường.
*   **Bảo mật vận hành đa lớp**: Mọi hoạt động nhạy cảm đều được giám sát. Các chìa khóa bảo mật được thay đổi định kỳ và dữ liệu quan trọng luôn được bọc trong nhiều lớp mã hóa an toàn.

---

## 4. Lưu trữ & Quản lý Dữ liệu

Hệ thống sử dụng cơ sở dữ liệu phi tập trung, mang lại sự linh hoạt tối đa:
*   Thay vì tạo bảng cứng nhắc như Excel, dữ liệu thiết bị có thể tự do phình to hoặc thu nhỏ thông số mà không cần đập đi xây lại cấu trúc máy chủ.
*   Hệ thống tự động gắn "chỉ mục" (index) cho các cột dữ liệu hay tìm kiếm (như Tên thiết bị, Email). Việc này giống như tạo mục lục cho một quyển sách nghìn trang, giúp tốc độ tìm kiếm chỉ mất vài mili-giây.

---

## 5. Trợ lý Gửi thư Tự động (Email Service)

Máy chủ có một "người giúp việc" ảo luôn túc trực ngày đêm:
*   **Lập lịch thông minh**: Cứ đúng 8h sáng mỗi ngày, hệ thống sẽ tự động rà soát toàn bộ kho thiết bị. Nếu phát hiện có thiết bị nào sắp hết hạn bảo hành (trong vòng 180 ngày hoặc 60 ngày), nó sẽ tự động tổng hợp thành một báo cáo đẹp mắt và gửi vào email của ban quản trị.
*   **Bảo mật hòm thư**: Mật khẩu email gửi đi của công ty cũng được mã hóa an toàn dưới cơ sở dữ liệu, đảm bảo không ai có thể lấy cắp để gửi thư rác.

---

## 6. Xử lý Tệp tin & Hình ảnh

Mọi file Excel hay hình ảnh được tải lên từ giao diện đều phải đi qua máy quét của máy chủ:
*   Hệ thống sẽ từ chối nhận file nếu quá dung lượng hoặc sai định dạng.
*   Khi lưu trữ, nó tự động đổi tên file kèm theo ngày tháng năm sinh của file đó. Hình ảnh sẽ được phân loại tự động vào các ngăn tủ riêng biệt (Ví dụ: `Thư mục Ảnh Đại diện`, `Thư mục Thiết bị SRL`).

---

## 7. Xử lý Lỗi & Cảnh báo Ban Quản trị

*   Mọi thông báo lỗi từ máy chủ trả về đều được chuẩn hóa thành 1 cấu trúc chung, đảm bảo hiển thị đẹp mắt trên màn hình người dùng thay vì văng ra các dòng chữ đỏ khó hiểu.
*   **Theo dõi rủi ro**: Nếu hệ thống phát hiện có 10 lỗi lạ (Ví dụ: cố tình truy cập trái phép) xuất phát từ cùng 1 người trong vòng 1 phút, nó sẽ tự động ghi sổ đen (log) để đội ngũ vận hành kiểm tra sau này.

---

## 8. Cập nhật Hệ thống Máy chủ (Tháng 5/2026)

### Khắc phục lỗi Tải ảnh thiết bị
- **Vấn đề cũ**: Tính năng tải ảnh lên cho thiết bị đôi khi bị mất dữ liệu hoặc không thành công do hệ thống đọc sai định dạng file.
- **Giải pháp**: Cấu hình lại chuẩn nhận diện file của máy chủ và thay đổi cách lưu tên file tự động (bao gồm thời gian và mã ngẫu nhiên).
- **Lợi ích**: Việc tải ảnh lên diễn ra trơn tru 100%, không bao giờ bị trùng tên file hay lỗi hiển thị ảnh.

### Tăng cường Bảo mật Phân quyền
- **Vấn đề cũ**: Một số chức năng xem báo cáo/thống kê chưa chặn lọc khắt khe người dùng không có thẩm quyền.
- **Giải pháp**: Thiết lập hàng rào bảo mật chặt chẽ. Hệ thống máy chủ bây giờ sẽ chủ động kiểm tra quyền "Quản lý thiết bị", nếu tài khoản không có quyền sẽ bị chặn ngay lập tức.
- **Lợi ích**: Đảm bảo dữ liệu nội bộ được bảo mật tuyệt đối, chỉ những nhân sự được cấp quyền mới có thể truy cập số liệu.

### Nhập dữ liệu thông minh & Giao diện Email
- **Cập nhật Nhập liệu (Smart Import)**: Sửa lỗi đọc file Excel để hệ thống tự động nhận dạng chính xác định dạng ngày tháng từ file tải lên.
- **Cập nhật Email**: Toàn bộ email gửi từ hệ thống (email tạo tài khoản, thông báo thiết bị) đã được thiết kế lại đẹp mắt, chuyên nghiệp và có thể xem mượt mà trên cả điện thoại, đồng thời hỗ trợ chuyển đổi đa ngôn ngữ.
