---
description: Quy trình Triển khai Tính năng Thống nhất cho dự án NEXUS CORE. Hợp nhất các quy trình Nạp ngữ cảnh, Kiểm tra tiến độ, Phát triển tính năng, Tài liệu hóa và Bảo trì.
---

# Quy trình Triển khai Tính năng Thống nhất (Unified Feature Implementation Workflow)

Đây là **Giao thức Chủ đạo (Master Protocol)** cho mọi hoạt động phát triển. Nó hợp nhất tất cả các quy trình con thành một luồng xử lý tuyến tính duy nhất để đảm bảo chất lượng "Tiêu chuẩn Quân sự".

**Các Giai đoạn:**
1.  [Nạp Ngữ cảnh](#1-giai-đoạn-nạp-ngữ-cảnh-context-loading-phase)
2.  [Kiểm tra Tiến độ](#2-giai-đoạn-kiểm-tra-tiến-độ-progress-check-phase)
3.  [Phát triển Tính năng](#3-giai-đoạn-phát-triển-tính-năng-feature-development-phase-core)
4.  [Tạo Tài liệu](#4-giai-đoạn-tạo-tài-liệu-documentation-generation-phase)
5.  [Bảo trì Hệ thống](#5-giai-đoạn-bảo-trì-hệ-thống-system-maintenance-phase)

---

## 1. Giai đoạn Nạp Ngữ cảnh (Context Loading Phase)
*Mục tiêu: Nắm bắt nhanh cấu trúc và kiến trúc dự án.*

1.  **Đọc Tài liệu Cốt lõi**:
    *   `project_plan/MASTER_PLAN.md` (Lộ trình & Trạng thái)
    *   `backend_plan/BACKEND_ARCHITECTURE.md` (Tiêu chuẩn & Schema)
    *   `frontend_plan/FRONTEND_ARCHITECTURE.md` (Công nghệ & Modules)
2.  **Đọc README**:
    *   `README.md` (Gốc)
    *   `backend/README.md`
    *   `frontend/README.md`
3.  **Tạo Tóm tắt**: Tóm tắt ngắn gọn giai đoạn dự án hiện tại và các quy tắc kiến trúc chính (ví dụ: "Strict Typing", "Không dùng alert()").

---

## 2. Giai đoạn Kiểm tra Tiến độ (Progress Check Phase)
*Mục tiêu: Đồng bộ với công việc mới nhất được ghi trong Nhật ký Tiến độ.*

1.  **Đọc Nhật ký**:
    *   **Backend**: `backend_plan/BACKEND_PROGRESS_LOG.md`
    *   **Frontend**: `frontend_plan/FRONTEND_PROGRESS_LOG.md`
2.  **Xác định Nhiệm vụ Đang hoạt động**:
    *   Quét các mục chưa hoàn thành `[ ]`.
    *   Kiểm tra Mục nhập Phiên bản mới nhất (ví dụ: "Version 1.3 - UI Fixes").
3.  **Kiểm tra Xác minh (Cho các nhiệm vụ đã hoàn thành)**:
    *   Trước khi bắt đầu việc mới, đảm bảo các nhiệm vụ trước đó đã được xác minh:
        *   **Tự động**: `npm run build` (Frontend) thành công, Backend khởi động ổn định.
        *   **Thủ công**: Các tính năng hoạt động đúng như mô tả.

---

## 3. Giai đoạn Phát triển Tính năng (Feature Development Phase - CORE)
*Mục tiêu: Triển khai tính năng mới với kiểm soát chất lượng nghiêm ngặt.*

### 3.1. Đối chiếu Lộ trình (Roadmap Alignment)
*   Kiểm tra các file `*_ROADMAP.md`. **Quy tắc**: Không đi chệch khỏi thứ tự Lộ trình.

### 3.2. Lập kế hoạch & Ghi nhật ký (Planning & Logging)
1.  **Thêm vào Nhật ký Tiến độ**:
    ```markdown
    ## [Ngày] Version X.X - [Tên Tính năng]
    **Mục tiêu**: [Làm gì và Tại sao?]
    ### Thay đổi Dự kiến
    - [ ] Tạo `app/routers/new_feature.py`
    ### Kế hoạch Kiểm thử
    - [ ] Xác minh endpoint `GET /api/v1/new-feature` trả về 200.
    ```
2.  **Yêu cầu Review**: Sử dụng `notify_user` để xin phê duyệt.

### 3.3. Triển khai (Implementation)
1.  **Định nghĩa Kiểu dữ liệu trước**: Pydantic Models (Backend) & TypeScript Interfaces (Frontend).
2.  **Viết Logic**: Tuân thủ Kiến trúc. Không dùng kiểu `any`.
3.  **File Headers**: Thêm header phiên bản vào mọi file mới.

### 3.4. Xác minh (Verification - QUAN TRỌNG)
1.  **Kiểm tra Tự động (Bắt buộc)**:
    *   **Frontend**: Chạy `npm run build` để bắt lỗi TypeScript/Linter.
    *   **Backend**: Xác minh khởi động server (`python -c "import app.main"`).
2.  **Kiểm tra Thủ công**:
    *   Xác minh dựa trên **Kế hoạch Kiểm thử** trong Nhật ký Tiến độ.
    *   Đảm bảo chất lượng "Tiêu chuẩn Quân sự" (không lỗi console, strict typing).

### 3.5. Hoàn tất (Finalization)
1.  **Cập nhật Walkthrough**: Ghi lại thành quả vào `walkthrough.md`.
2.  **Cập nhật Lộ trình**: Đánh dấu `[x]` cho các nhiệm vụ.
3.  **Thông báo Người dùng**: Báo cáo hoàn thành.

---

## 4. Giai đoạn Tạo Tài liệu (Documentation Generation Phase)
*Mục tiêu: Giữ cho README luôn đồng bộ với thay đổi code.*

1.  **Ghi nhận Cập nhật**: Thêm dòng "Documentation Update" vào Nhật ký Tiến độ.
2.  **Tạo/Cập nhật README**:
    *   **Gốc**: Tổng quan, Tech Stack, Cài đặt.
    *   **Backend**: Kiến trúc, Modules, API Docs.
    *   **Frontend**: Kiến trúc, Modules, Tech Stack.
    *   **Quy tắc**: Mọi file PHẢI bắt đầu bằng **Version Header**.
3.  **Xác minh**:
    *   **Tự động**: Chạy `npm run build` để đảm bảo tài liệu không làm hỏng code.
    *   **Thủ công**: Kiểm tra liên kết và lệnh cài đặt.

---

## 5. Giai đoạn Bảo trì Hệ thống (System Maintenance Phase)
*Mục tiêu: Dọn dẹp sâu, đồng bộ kiến trúc và nâng version.*

1.  **Kiểm toán**: Kiểm tra file thừa và lệch version.
2.  **Tinh chỉnh**:
    *   Cập nhật `*_ARCHITECTURE.md` cho khớp thực tế.
    *   Xóa file rác.
3.  **Tài liệu**: Thực thi [Giai đoạn 4](#4-giai-đoạn-tạo-tài-liệu-documentation-generation-phase).
4.  **Xác minh Cuối cùng**:
    *   **Kiểm tra Nhất quán**: Đảm bảo `MASTER_PLAN.md` khớp với README mới.
    *   **Kiểm tra Tự động**: `npm run build` (Frontend) & Backend Startup.
    *   **Kiểm tra Sơ bộ**: Xác minh chức năng hệ thống cơ bản.
5.  **Thông báo Người dùng**: Báo cáo tóm tắt bảo trì và số Version mới.
