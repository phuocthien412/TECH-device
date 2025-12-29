# 📘 Hướng dẫn Quy trình AI (AI Workflow Guide)

Tài liệu này hướng dẫn cách sử dụng hiệu quả các Quy trình AI trong thư mục `workflows_ai/` để quản lý dự án Nexus Core.

## 📂 Tổng quan Quy trình

| ID | Tên File | Mục đích | Khi nào dùng |
| :--- | :--- | :--- | :--- |
| **00** | `00_context_loader.md` | **Nạp Ngữ cảnh** | Bắt đầu mỗi phiên làm việc. Giúp AI hiểu cấu trúc dự án, quy tắc và trạng thái hiện tại. |
| **01** | `01_feature_dev_flow.md` | **Phát triển Tính năng** | Khi triển khai tính năng mới. **Tạo Checklist trong Progress Logs.** |
| **02** | `02_progress_check_flow.md` | **Kiểm tra Tiến độ** | **Bắt đầu Phiên**. Kiểm tra log để xem các việc đang làm dở. |
| **03** | `03_doc_gen_flow.md` | **Tạo Tài liệu** | Khi kiến trúc thay đổi. **Ghi lại cập nhật trong Progress Logs.** |
| **04** | `04_system_maintenance_flow.md` | **Bảo trì Hệ thống** | "Dọn dẹp sâu". Đồng bộ Code <-> Tài liệu và tái cấu trúc. |

---

## 🚀 Cách sử dụng

### 1. Bắt đầu một Phiên làm việc mới
> "AI, hãy nạp ngữ cảnh sử dụng workflow 00 và kiểm tra tiến độ với 02."

**Hành động**:
1.  **Ngữ cảnh**: AI đọc `00_context_loader.md` (Kiến trúc & Quy tắc).
2.  **Tiến độ**: AI chạy `02_progress_check_flow.md` để xem bạn đang làm dở việc gì (Các mục chưa tick trong Log).

### 2. Xây dựng một Tính năng
> "Tôi muốn triển khai tính năng 'Quên Mật khẩu'. Hãy làm theo workflow 01."

**Hành động**:
1.  **Lập kế hoạch**: AI thêm mục mới vào `BACKEND_PROGRESS_LOG.md` (hoặc Frontend).
    *   **Mục tiêu**: "Triển khai Quên Mật khẩu".
    *   **Thay đổi dự kiến**: Danh sách file cần sửa.
    *   **Kế hoạch kiểm thử**: Cách xác minh code chạy đúng.
2.  **Thực thi**: AI viết code và đánh dấu `[x]` vào các mục trong log khi hoàn thành.
3.  **Hoàn tất**: AI cập nhật Lộ trình và Walkthrough.

### 3. Cập nhật Tài liệu
> "Tôi vừa cấu trúc lại Backend. Chạy workflow 03."

**Hành động**:
1.  **Ghi log**: AI thêm "Cập nhật Tài liệu" vào Progress Logs.
2.  **Tạo lại**: AI viết lại `README.md`, `backend/README.md`, `frontend/README.md`.
3.  **Hoàn tất**: AI đánh dấu `[x]` trong log.

### 4. Dọn dẹp Hệ thống
> "Các file kế hoạch đang lộn xộn quá. Chạy workflow 04 đi."

**Hành động**:
1.  AI xóa các file log cũ/tạm thời.
2.  AI cập nhật tài liệu Kiến trúc.
3.  AI kích hoạt Workflow 03 để tạo lại các file README.
