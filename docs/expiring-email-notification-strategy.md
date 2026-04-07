# Chiến lược Gửi Email Cảnh Báo Thiết Bị Sắp Hết Hạn

Tài liệu này tổng hợp phương án triển khai hoàn chỉnh cho tính năng email cảnh báo thiết bị sắp hết hạn (Bảo hành, License, SLA), dựa trên hiện trạng thực tế của hệ thống TECH-device.

## 1. Mục tiêu

- Đảm bảo quản lý luôn nắm trạng thái hết hạn của thiết bị theo các mốc quan trọng.
- Tối ưu hành động trước hạn: dự trù ngân sách, làm thủ tục gia hạn, tránh gián đoạn dịch vụ.
- Tránh spam email bằng cơ chế gom nhóm, chống gửi trùng, và phân cấp cảnh báo.
- Gắn email với link hành động nhanh vào trang Expiring Devices.

## 2. Hiện trạng hệ thống (đã rà soát)

### 2.1 Backend

- Đã có cấu hình SMTP đầy đủ:
  - `GET /api/v1/admin/smtp-config`
  - `PUT /api/v1/admin/smtp-config`
  - `POST /api/v1/admin/smtp-config/test`
- Đã có `EmailService` và `get_email_service(db)` để gửi mail khi SMTP bật.
- Đã có notification in-app (`notifications` collection + SSE stream realtime).
- Đã có logic đếm mốc hết hạn cho thiết bị SRL (`within_30`, `within_90`, `within_180`, `expired_count`).
- Đã có `ensure_expiry_notifications(devices)` nhưng hiện tại:
  - Chỉ tạo in-app notification.
  - Milestone đang là `10, 40, 90` (chưa đúng nhu cầu mới).
  - Chưa có email workflow và chưa có scheduler chính thức.

### 2.2 Frontend

- Đã có trang Admin Expiring Devices: `/admin/srl/expiring`.
- Đã có trang Client Expiring: `/client/expiring`.
- Đã có hiển thị theo mốc 30/90/180/expired + badge tổng quan.
- Đã có trang cấu hình SMTP cho admin.

### 2.3 Dữ liệu thiết bị

- Nguồn mốc hết hạn dùng trong `display`:
  - `End Date` hoặc `end_date`
- Nhiều trường quan trọng đã sẵn có trong dữ liệu nhập:
  - `Serial Number`, `Maintenance Year`/`Year`, `SLA`, `Start Date`, `End Date`, `Note`

## 3. Kịch bản cảnh báo tối ưu (đề xuất áp dụng)

## 3.1 Theo mốc thời gian (Golden Time Windows)

- Mốc 180 ngày trước hạn:
  - Gửi 1 email tổng hợp lần đầu cho các thiết bị chạm mốc 180.
- Mốc 90 ngày trước hạn:
  - Gửi 1 email tổng hợp cho thiết bị hết hạn trong quý tới (phục vụ kế hoạch ngân sách).
- Mốc 30 ngày trước hạn:
  - Gửi email nhắc cho các thiết bị chưa xử lý (chưa renew/chưa ghi nhận action).
- Mốc 7 ngày trước hạn:
  - Cảnh báo đỏ, ưu tiên thiết bị quan trọng/chưa xử lý.
- Mốc ngày cuối cùng (0 ngày):
  - Cảnh báo dịch vụ/hỗ trợ sẽ kết thúc cuối ngày hôm nay.
- Quá hạn 1-7 ngày:
  - Nhắc hàng ngày (hoặc cách ngày) rằng thiết bị đang vận hành không còn bảo vệ/hỗ trợ.

## 3.2 Theo mức độ quan trọng (Criticality)

- Core Devices (Core Switch, Firewall, Server, thiết bị hạ tầng trọng yếu):
  - Khi còn <= 60 ngày: gửi nhắc định kỳ mỗi tuần 1 lần cho đến khi trạng thái được cập nhật (renew/replace/waiver).
- End-user Devices (Laptop, PC, màn hình, thiết bị người dùng cuối):
  - Chỉ cần mốc 30 ngày và 1 lần khi hết hạn.

## 3.3 Theo hình thức gửi (Email Logic)

- Email tổng hợp định kỳ (khuyến nghị mặc định):
  - Sáng thứ Hai hàng tuần: danh sách thiết bị còn <= 30 ngày.
  - Ngày đầu tháng: báo cáo tổng quan 180/90/30/expired theo bộ phận/khách hàng.
- Email cảnh báo tức thì (instant alert):
  - Chỉ gửi khi có thay đổi đột ngột hoặc thiết bị Core vào vùng đỏ (<= 7 ngày, 0 ngày, quá hạn).

## 4. Nội dung email chuẩn nên có

Mỗi email (đặc biệt email tổng hợp) cần có:

- Danh sách thiết bị:
  - Tên thiết bị
  - Serial Number
  - Year / Maintenance Year
  - Start Date
  - End Date
  - Note
- Thời gian còn lại:
  - Ví dụ: `180 ngày`, `90 ngày`, `30 ngày`, `Còn 15 ngày`, `Đã quá hạn 2 ngày`
- Hành động đề xuất:
  - `Liên hệ nhà cung cấp`
  - `Tạo yêu cầu gia hạn`
  - `Lập PO / duyệt ngân sách`
  - `Escalate bộ phận mua sắm`
- Link truy cập nhanh:
  - Nút `Xem chi tiết thiết bị sắp hết hạn`
  - Link trực tiếp: `/admin/srl/expiring`

## 5. Kiến trúc triển khai đề xuất

## 5.1 Luồng xử lý tổng quát

1. Job scheduler chạy theo lịch (daily + weekly + monthly).
2. Query thiết bị SRL có `End Date` hợp lệ.
3. Tính `days_remaining`.
4. Phân loại:
   - Time milestone (180/90/30/7/0/overdue)
   - Criticality (core/end_user)
   - Trạng thái xử lý (open/resolved)
5. Gom nhóm thành email digest theo recipient.
6. Kiểm tra chống gửi trùng (dedupe).
7. Gửi email qua `EmailService`.
8. Lưu log gửi và đồng bộ in-app notification.

## 5.2 Thành phần backend nên bổ sung

- Service mới: `app/services/expiry_email_service.py`
  - Tính milestone.
  - Dedupe logic.
  - Build nội dung HTML/Text email.
  - Gửi email hàng loạt theo nhóm.
- Job scheduler:
  - Có thể bắt đầu bằng job loop nội bộ trong FastAPI lifespan (đơn giản).
  - Hoặc tách sang worker/scheduler riêng (khuyến nghị production).
- Template email mới:
  - `app/templates/expiring_digest.html`
  - `app/templates/expiring_critical_alert.html`

## 5.3 Lưu trạng thái gửi (anti-spam, idempotent)

Tạo collection đề xuất: `expiring_email_deliveries`

Suggested document:

```json
{
  "_id": "ObjectId",
  "device_id": "ObjectId",
  "recipient": "manager@company.com",
  "milestone": "180|90|30|7|0|overdue_day_1..7|core_weekly",
  "bucket_date": "2026-04-06",
  "sent_at": "datetime",
  "status": "sent|failed",
  "error": "string|null",
  "email_type": "digest|instant",
  "hash_key": "unique-dedupe-key"
}
```

Khuyến nghị index:

- Unique index theo `hash_key` (đảm bảo không gửi trùng).
- Index theo `device_id`, `sent_at`, `status` để báo cáo.

## 5.4 Mapping criticality

Do dữ liệu hiện đang động (`display`), có thể map tạm thời:

- Core nếu:
  - `display["Product Type"]` chứa `Core Switch`, `Firewall`, `Server`
  - hoặc `display["Criticality"] == "core"` (nếu bổ sung field)
- End-user cho phần còn lại.

Khuyến nghị lâu dài:

- Thêm field chuẩn hóa `criticality: core|standard|end_user` vào document thiết bị SRL để tránh phụ thuộc text tự do.

## 6. Lịch chạy đề xuất

## 6.1 Daily jobs

- 07:30: milestone sweep (180/90/30/7/0/overdue 1..7).
- 08:00: gửi instant alert cho Core devices trong vùng đỏ.

## 6.2 Weekly jobs

- Thứ Hai 08:15:
  - Digest danh sách <= 30 ngày (chưa xử lý).
  - Core devices <= 60 ngày: weekly reminder.

## 6.3 Monthly jobs

- Ngày 01 hàng tháng 08:30:
  - Summary 180/90/30/expired theo phòng ban/khách hàng.

## 7. Logic chống spam đề xuất

- Không gửi theo từng thiết bị riêng lẻ trong cùng 1 đợt batch; ưu tiên digest theo người nhận.
- Mỗi milestone gửi tối đa 1 lần/thiết bị/người nhận/bucket_date.
- Core weekly reminder gửi tối đa 1 lần/tuần/thiết bị/người nhận.
- Với overdue 1-7:
  - Mỗi ngày 1 lần (hoặc cách ngày nếu muốn giảm tải).
- Khi thiết bị đã được xử lý (`resolved`), dừng nhắc tự động.

## 8. Trạng thái xử lý cần có để dừng nhắc

Khuyến nghị thêm field theo dõi vòng đời gia hạn (có thể nằm trong `display` giai đoạn đầu):

- `renewal_status`: `open | in_progress | renewed | accepted_risk | retired`
- `renewal_owner`: email phụ trách
- `renewal_note`
- `renewal_updated_at`

Rule dừng nhắc:

- Nếu `renewal_status` thuộc `renewed|accepted_risk|retired` => không gửi nhắc.

## 9. Danh sách recipient

## 9.1 Nguồn recipient

- Nhóm quản lý cố định từ config hệ thống (khuyến nghị):
  - Collection `system_configs` key `expiry_email_recipients`
- Danh sách recipient đã dùng gần đây cần được lưu bền vững để tái sử dụng:
  - Collection `email_recipients`
  - Lưu `last_sent_at` và `send_count` để theo dõi lịch sử dùng lại theo thời gian
- Có thể mở rộng theo:
  - department manager
  - account owner theo customer

## 9.2 Fallback

- Nếu không có recipient hợp lệ: chỉ tạo in-app notification + activity log lỗi cấu hình.

## 10. API/Config đề xuất bổ sung

- `GET /api/v1/admin/expiry-email-config`
- `PUT /api/v1/admin/expiry-email-config`

Payload config gợi ý:

```json
{
  "enabled": true,
  "recipients": ["ops@company.com", "manager@company.com"],
  "milestones": [180, 90, 30, 7, 0],
  "overdue_window_days": 7,
  "core_weekly_threshold": 60,
  "weekly_digest_enabled": true,
  "monthly_summary_enabled": true,
  "instant_alert_enabled": true,
  "timezone": "Asia/Ho_Chi_Minh"
}
```

## 11. Mapping yêu cầu nghiệp vụ với triển khai cụ thể

- 180 ngày trước: gửi digest milestone 180 một lần.
- 90 ngày trước: gửi digest quý tới.
- 30 ngày trước: nhắc chưa xử lý.
- 7 ngày trước: cảnh báo đỏ (ưu tiên core).
- Ngày cuối cùng: cảnh báo kết thúc hỗ trợ trong ngày.
- Quá hạn 1-7 ngày: nhắc tình trạng không còn bảo vệ.
- Core <= 60 ngày: weekly reminder.
- End-user: 30 ngày + khi hết hạn.
- Weekly summary: sáng thứ Hai.
- Instant alert: thay đổi đột ngột hoặc critical đỏ.
- Nội dung mail: đủ name/serial/year/start/end/note + days left + suggested actions + quick link `/admin/srl/expiring`.

## 12. Lộ trình triển khai đề xuất

## Phase 1 (Nhanh, ít rủi ro)

- Chuẩn hóa milestone logic mới trong service.
- Tạo scheduler daily + weekly cơ bản.
- Gửi digest email milestone 180/90/30/7/0 + overdue 1..7.
- Lưu `expiring_email_deliveries` chống trùng.

## Phase 2

- Bổ sung criticality + core weekly reminder <= 60 ngày.
- Bổ sung config recipient/milestone qua UI admin.

## Phase 3

- Dashboard report hiệu quả email:
  - số email sent/failed
  - tỷ lệ overdue giảm theo thời gian
  - top thiết bị quá hạn chưa xử lý

## 13. Test plan tối thiểu

- Unit test:
  - parse date nhiều format (`YYYY-MM-DD`, `DD/MM/YYYY`, `YYYY/MM/DD`)
  - tính milestone đúng biên (180, 90, 30, 7, 0, -1..-7)
  - dedupe key không trùng
- Integration test:
  - SMTP enabled/disabled
  - gửi digest có nhiều thiết bị, nhiều recipient
  - retry khi lỗi SMTP tạm thời
- UAT:
  - xác nhận nội dung email đúng field nghiệp vụ
  - link email mở đúng trang `/admin/srl/expiring`
  - không spam khi chạy lại job

## 14. Ghi chú kỹ thuật quan trọng

- Luôn ưu tiên timezone `Asia/Bangkok` (UTC+7) để tính đúng mốc ngày ở VN.
- Không phụ thuộc hoàn toàn vào `datetime.fromisoformat` cho `End Date`; cần parser đa định dạng như logic hiện có ở SRL router.
- Cần tách rõ:
  - in-app notifications (realtime UX)
  - email notifications (operational continuity)

## 15. Trạng thái triển khai hiện tại

Các phần sau đã được bổ sung trong backend để có thể triển khai và kiểm thử ngay:

- Cấu hình môi trường mới trong `backend/app/core/config.py`:
  - `EXPIRY_EMAIL_ENABLED`
  - `EXPIRY_EMAIL_RECIPIENTS`
  - `EXPIRY_EMAIL_DAILY_HOUR`
  - `EXPIRY_EMAIL_WEEKLY_DAY`
  - `EXPIRY_EMAIL_WEEKLY_HOUR`
  - `EXPIRY_EMAIL_MONTHLY_DAY`
  - `EXPIRY_EMAIL_MONTHLY_HOUR`
  - `EXPIRY_EMAIL_TIMEZONE`
  - `EXPIRY_EMAIL_LOOKAHEAD_DAYS`
  - `EXPIRY_EMAIL_CORE_THRESHOLD_DAYS`
  - `EXPIRY_EMAIL_CORE_KEYWORDS`
- Service gửi email tổng hợp: `backend/app/services/expiry_email_service.py`
  - Quét thiết bị SRL có `End Date`
  - Gom email theo mốc và theo đợt gửi
  - Sinh HTML/text email có link nhanh tới `/admin/srl/expiring`
  - HTML digest được tách riêng ở `backend/app/templates/expiry_digest.html`
  - Chống gửi trùng bằng `expiry_email_deliveries`
- Worker nền được khởi động trong `backend/app/main.py` khi bật `EXPIRY_EMAIL_ENABLED`
- Route chạy tay để test trong `backend/app/routers/admin.py`:
  - `POST /api/v1/admin/expiry-email/run`
- Trường cấu hình thêm để chọn loại mail gửi đi:
  - `mail_provider`: `gmail` | `outlookmail`
- Lịch sử gửi email được lưu trong collection:
  - `smtp_email_history`
  - Endpoint xem lịch sử: `GET /api/v1/admin/smtp-email-history`
- Danh sách recipient có thể lưu và quản lý lại trong collection:
  - `email_recipients`
  - Endpoint quản lý: `GET/POST/DELETE /api/v1/admin/email-recipients`
- Khi gửi tự động, hệ thống ưu tiên lấy recipient từ `email_recipients`; nếu danh sách trống hoặc DB tạm thời lỗi thì fallback về `EXPIRY_EMAIL_RECIPIENTS` trong `.env`
- Lịch weekly digest hiện tại có thể chạy vào sáng thứ Hai theo cấu hình:
  - `EXPIRY_EMAIL_WEEKLY_DAY=0`
  - `EXPIRY_EMAIL_WEEKLY_HOUR=8`
  - `EXPIRY_EMAIL_TIMEZONE=Asia/Bangkok`
- Khi gửi tay qua trang Email, hệ thống cập nhật lại `last_sent_at` và `send_count` cho recipient đã lưu để hỗ trợ gửi lại về sau

Để bật thử nghiệm nhanh, chỉ cần set `EXPIRY_EMAIL_ENABLED=true`, khai báo `EXPIRY_EMAIL_RECIPIENTS`, cấu hình SMTP, rồi gọi endpoint chạy tay ở trên.

---

Đổi các endpoint vận hành email sang quyền mới:
admin.py:284 /expiry-email/run
admin.py:293 /expiry-email/send
admin.py:323 /email-recipients (GET)
admin.py:340 /email-recipients (POST)
admin.py:374 /email-recipients/{email} (DELETE)
admin.py:387 /smtp-email-history (GET)

Các role đang lưu trong database roles không tự nhận quyền mới nếu đã có record permissions riêng.
Bạn cần vào màn phân quyền và bật expiry.email.manage cho role cần dùng (ví dụ manager/staff phù hợp nghiệp vụ).
Nếu role chỉ có smtp.manage thì vẫn vào SMTP được, nhưng không gửi manual/không xem history email hết hạn.


## Kết luận

Hệ thống hiện đã có nền tảng rất tốt (SMTP + trang Expiring + in-app notifications). Phần còn thiếu là lớp orchestration gửi email theo lịch + chống spam + phân loại criticality. Với kiến trúc ở tài liệu này, bạn có thể triển khai từng phase an toàn, nhanh, và bám sát đúng yêu cầu vận hành thực tế.
