# Testing Guide

This guide outlines the testing procedures for both the Backend and Frontend of the TECH-device project.

## Backend Testing

### 1. Session & "Remember Me" Verification
The "Remember Me" functionality in the login process directly influences the lifespan of the `access_token`.

- **Behaviors**:
    - **Remember Me: Checked** -> `access_token` lasts **1 day** (86,400 seconds).
    - **Remember Me: Unchecked** -> `access_token` lasts **30 minutes** (1,800 seconds).
    - **Refresh Token** -> Always lasts **7 days**, allowing for silent token renewal if the session is still active.

- **Verification Tool**:
    - Script: `backend/test/verify_auth_expiration.py`
    - Run: `python test/verify_auth_expiration.py` (ensure backend is running).
    - This script inspects the `Set-Cookie` headers directly to verify `Max-Age`.

### 2. Automated Test Suite (Pytest)
A comprehensive test suite is located in the `backend/test/` directory.

- **Requirements**:
    ```bash
    pip install pytest pytest-asyncio httpx
    ```
- **Coverage**:
    - `test_auth.py`: Login, Logout, Cookie handling, and RBAC.
    - `test_users.py`: User profile retrieval and access control.
    - `test_brands.py`: Brand CRUD operations.
    - `test_categories.py`: Category CRUD operations.
    - `test_employees.py`: Employee/Department management.
    - `test_roles.py`: Roles and permissions management.
    - `test_health.py`: API health check and root endpoints.
    - `test_cmp.py` & `test_srl_uploads.py`: Complex features and file uploads.

- **Running Tests**:
    From the `backend` directory:
    ```bash
    venv\Scripts\python -m pytest test/
    ```

### 3. Portable Smoke Test
For quick environmental verification without installing `pytest`.

- **Location**: `backend/test/portable_smoke_test.py`
- **Purpose**: Uses standard Python libraries (`urllib`) to verify connectivity, login, and core resource access.
- **Running**:
    ```bash
    python test/portable_smoke_test.py
    ```

## Frontend Testing

Currently, frontend testing is conducted via manual verification of UI flows and inspection of network requests.

- **Core Verification Points**:
    - **Authentication**: Ensure the `Remember Me` checkbox state is correctly passed in the payload to `/auth/login`.
    - **Silent Refresh**: Verify that `axiosClient.ts` correctly handles `401` errors by calling the `/refresh` endpoint using the HttpOnly cookie.
    - **RBAC**: Confirm that UI elements are hidden/shown based on the `permissions` array in the user profile.

## Những thay đổi mới (Recent Changes)

Trong giai đoạn phát triển hiện tại, các thành phần sau đã được thêm mới hoặc cập nhật để hỗ trợ kiểm thử:

### 1. Backend Test Files (Mới)
- `backend/test/conftest.py`: Fixtures dùng chung cho Pytest.
- `backend/test/test_auth.py`: Kiểm thử login, logout, cookies.
- `backend/test/test_brands.py`, `test_categories.py`: CRUD cho brands và categories.
- `backend/test/test_employees.py`: Quản lý nhân sự.
- `backend/test/test_cmp.py`, `test_srl_uploads.py`: Kiểm thử logic so sánh và upload.
- `backend/test/portable_smoke_test.py`: Script kiểm tra nhanh không phụ thuộc thư viện ngoài.

### 2. Cấu hình Session (Cập nhật)
- Đã điều chỉnh logic tạo token để hỗ trợ thời hạn động dựa trên cờ `remember_me`.
- Cập nhật tài liệu `docs/auth.md` để minh họa thời gian hết hạn chính xác.

### 3. Test Run - Expiry/SRL Email (2026-04-07)
- **Mục tiêu**: Xác nhận luồng gửi email Expiry/SRL vẫn ổn sau khi tăng bảo mật BE (cooldown, throttle, debounce theo env).
- **Lệnh chạy**:
    ```bash
    c:/Users/Thien/Documents/GitHub/TECH-device/.venv/Scripts/python.exe -m pytest test/test_expiry_email_service.py -q --asyncio-mode=auto
    ```
- **Kết quả**: `7 passed, 7 warnings in 0.31s`
- **Phạm vi đã kiểm thử** (`backend/test/test_expiry_email_service.py`):
    - Render template email digest.
    - Force send digest thành công.
    - Skip khi không có recipient.
    - Daily/Weekly/Monthly window logic.
    - Manual SRL send context.
- **Lưu ý warnings**:
    - Các warning hiện tại là `PydanticDeprecatedSince20` ở một số schema/model cũ dùng class-based `config`.
    - Không ảnh hưởng kết quả pass/fail của bộ test trên, nhưng nên lên kế hoạch migrate sang `ConfigDict`.

### 4. Integration/API + Milestone Verification (2026-04-07)
- **Mục tiêu**:
    - Verify endpoint `POST /api/v1/admin/expiry-email/send` ở mức API cho các lớp bảo mật mới.
    - Verify logic mốc gửi ngày `180/90/30/7/0` vẫn chính xác trong digest hiện tại.
- **Lệnh chạy**:
    ```bash
    c:/Users/Thien/Documents/GitHub/TECH-device/.venv/Scripts/python.exe -m pytest test/test_expiry_email_service.py test/test_expiry_email_admin_api.py -q --asyncio-mode=auto
    ```
- **Kết quả**: `10 passed, 10 warnings in 0.10s`
- **Test mới đã thêm**:
    - `backend/test/test_expiry_email_admin_api.py`
        - `test_manual_send_api_expiry_blocks_when_recipient_in_cooldown`
        - `test_manual_send_api_srl_actor_throttle_returns_429`
    - `backend/test/test_expiry_email_service.py`
        - `test_daily_send_keeps_180_90_30_7_0_milestones`
- **Kết luận xác nhận**:
    - Endpoint manual send đang chặn đúng theo cooldown/throttle ở BE.
    - Cả hai luồng Expiry và SRL đều được áp dụng logic bảo vệ nhất quán.
    - Mốc `180/90/30/7/0` vẫn được gom và đưa vào nội dung email đúng như kỳ vọng.
