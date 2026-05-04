# 🗺️ Frontend API Usage Map

Tài liệu này tổng hợp cách Frontend gọi các API từ Backend, được phân loại theo từng Module. Trong hệ thống hiện tại, Frontend chủ yếu sử dụng `axiosClient` (được cấu hình sẵn tại `src/api/axiosClient.ts`) để gọi API.

Có 2 cách gọi API đang được sử dụng trong dự án:
1. **Qua Custom Hooks (Khuyên dùng)**: Nằm trong thư mục `src/hooks/`, bọc sẵn logic gọi API và quản lý state (ví dụ: `useSrlDevices.ts`, `useEmployees.ts`).
2. **Gọi trực tiếp bằng `axiosClient`**: Gọi thẳng trong Component đối với những chức năng đặc thù hoặc dùng một lần (ví dụ: Import/Export, Báo cáo, Đăng nhập).

Dưới đây là chi tiết các Module và API tương ứng:

---

## 1. 🔐 Module Xác thực (Auth) & Người dùng
*Nằm tại: `src/modules/auth/` và `src/hooks/useProfile.ts`, `useUsers.ts`*

| Component / Hook | API Endpoint | Phương thức | Chức năng |
| :--- | :--- | :--- | :--- |
| **LoginPage** | `/auth/captcha` | GET | Lấy mã captcha |
| **LoginPage** | `/auth/login` | POST | Đăng nhập hệ thống |
| **LoginPage** | `/users/me` | GET | Lấy thông tin user hiện tại sau khi đăng nhập |
| **RegisterPage** | `/auth/register` | POST | Đăng ký tài khoản mới |
| **useProfile** | `/users/me` | GET / PUT | Lấy/Cập nhật profile cá nhân |
| **useUsers** | `/roles` | GET/POST/PUT/DELETE | Quản lý vai trò (Roles) |

---

## 2. 👥 Module Khách hàng (Client / Public)
*Nằm tại: `src/modules/client/`*

| Component / Hook | API Endpoint | Phương thức | Chức năng |
| :--- | :--- | :--- | :--- |
| **DashboardStatsGrid** | `/srl/devices/count`<br>`/cmp/devices/count` | GET | Lấy tổng số lượng thiết bị hiển thị lên Dashboard |
| **DashboardStatsGrid** | `/categories`<br>`/brands` | GET | Lấy danh sách danh mục/thương hiệu |
| **ClientComparison** | `/cmp/devices`<br>`/cmp/devices/{id}` | GET | Lấy danh sách và chi tiết thiết bị CMP |
| **ClientComparison** | `/cmp/compare` | POST | Gửi danh sách ID để lấy ma trận so sánh chi tiết |
| **ClientCmpDeviceDetail** | `/cmp/devices/{id}` | GET | Lấy thông tin chi tiết một thiết bị CMP |

---

## 3. 🛡️ Module Quản trị (Admin)

### 3.1. Quản lý Thiết bị kho SRL (Serial Devices)
*Nằm tại: `src/modules/admin/srl/` và `src/hooks/useSrlDevices.ts`*

| Component / Hook | API Endpoint | Phương thức | Chức năng |
| :--- | :--- | :--- | :--- |
| **useSrlDevices** | `/srl/devices` | GET/POST/PUT/DELETE | Quản lý vòng đời thiết bị (CRUD) |
| **useSrlDevices** | `/srl/devices/count` | GET | Đếm số lượng thiết bị SRL |
| **useSrlDevices** | `/srl/service-actions` | GET/POST/PUT/DELETE | Lịch sử bảo trì/bảo dưỡng của thiết bị |
| **useSrlDevices** | `/srl/import/preview`<br>`/srl/import/save` | POST | Upload file Excel và import thiết bị |
| **PromptManager** | `/srl/import/standard-prompt` | GET/PUT | Quản lý mẫu câu lệnh AI Prompt cho Import SRL |

### 3.2. Quản lý Thiết bị dự án CMP (Compare Devices)
*Nằm tại: `src/modules/admin/cmp/` và `src/hooks/useCmpDevices.ts`*

| Component / Hook | API Endpoint | Phương thức | Chức năng |
| :--- | :--- | :--- | :--- |
| **useCmpDevices** | `/cmp/devices` | GET/POST/PUT/DELETE | Quản lý thiết bị CMP (CRUD) |
| **ComparisonMatrix**| `/cmp/compare` | POST | Tạo ma trận so sánh thiết bị nội bộ admin |
| **useCmpImport** | `/cmp/import/preview`<br>`/cmp/import/save` | POST | Import dữ liệu CMP từ file Excel |

### 3.3. Nhân sự (HRM / Employees)
*Nằm tại: `src/modules/admin/hrm/` và `src/hooks/useEmployees.ts`*

| Component / Hook | API Endpoint | Phương thức | Chức năng |
| :--- | :--- | :--- | :--- |
| **useEmployees** | `/employees` | GET/POST/PUT/DELETE | Quản lý thông tin nhân viên |
| **EmployeeDetail** | `/employees/{employeeCode}`<br>`/roles` | GET | Lấy chi tiết nhân viên và vai trò |
| **EmployeeForm** | `/uploads/images` | POST | Upload ảnh đại diện/tài liệu nhân sự |

### 3.4. Hệ thống & Cấu hình Email (System & Email)
*Nằm tại: `src/modules/admin/email/` và `src/modules/admin/SystemReport.tsx`*

| Component / Hook | API Endpoint | Phương thức | Chức năng |
| :--- | :--- | :--- | :--- |
| **SMTPSettings** | `/admin/smtp-config` | GET/PUT | Xem và cập nhật cấu hình máy chủ Email |
| **EmailHistory** | `/admin/smtp-email-history` | GET | Lịch sử gửi mail tự động |
| **SchedulerTest** | `/admin/expiry-email/run` | POST | Force chạy job kiểm tra thiết bị hết hạn ngay lập tức |
| **SchedulerTest** | `/admin/configs/bulk` | POST/PUT | Quản lý các tham số cấu hình tự động hoá |
| **SystemReport** | Gọi nhiều Endpoint cùng lúc | GET | Chạy Health Check và báo cáo trạng thái các module |

### 3.5. Import / Export & Sao lưu (Data Backup)
*Nằm tại: `src/modules/admin/ExportExcel.tsx` và `DataBackup.tsx`*

| Component | API Endpoint | Phương thức | Chức năng |
| :--- | :--- | :--- | :--- |
| **ExportExcel** | `/srl/devices`<br>`/cmp/devices`<br>`/brands`<br>`/categories` | GET | Tải toàn bộ dữ liệu (không giới hạn) để xuất ra file Excel. |
| **DataBackup** | Các Endpoint tương tự Export | GET/POST | Tải dữ liệu về JSON (Backup) và gọi POST để phục hồi. |

---

## 💡 Tổng kết & Đề xuất chuẩn hoá
Hiện tại hệ thống đang đan xen giữa việc sử dụng `Custom Hooks` và gọi trực tiếp `axiosClient` trong Component. 
- Để hệ thống dễ bảo trì hơn, **mọi logic gọi API (nhất là GET list, POST form) nên được dồn về thư mục `src/hooks/` hoặc `src/services/`**, giúp Components chỉ chịu trách nhiệm render UI, hạn chế việc component chứa quá nhiều logic fetch data.
