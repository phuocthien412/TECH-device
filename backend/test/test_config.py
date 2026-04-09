# test_config.py
import asyncio
import os
import sys
import pytest

# Thêm backend vào path để import app
sys.path.append(os.path.abspath(os.path.join(os.path.dirname(__file__))))

print("--- Khởi động script test ---")

@pytest.mark.asyncio
async def test_dynamic_config():
    try:
        from app.core.database import get_database
        from app.services.system_config_service import system_config_service
        from app.services.expiry_email_service import get_run_config
        from app.core.config import settings
        
        db = get_database()
        print(f"Đang kết nối Database: {settings.MONGODB_URL}")
        
        # Kiểm tra kết nối
        await db.command("ping")
        print("Kết nối Database thành công!")

        print("\n--- 1. Kiểm tra cấu hình mặc định từ .env ---")
        current_lookahead = await system_config_service.get_config("EXPIRY_EMAIL_LOOKAHEAD_DAYS")
        print(f"Giá trị hiện tại: {current_lookahead}")

        new_test_value = 999
        print(f"\n--- 2. Cập nhật cấu hình mới ({new_test_value}) vào Database ---")
        await system_config_service.update_configs(
            {"EXPIRY_EMAIL_LOOKAHEAD_DAYS": new_test_value}, 
            user_email="test_admin@aitc-jsc.com"
        )
        print("Đã lưu vào DB.")

        print("\n--- 3. Kiểm tra lại từ Service ---")
        db_value = await system_config_service.get_config("EXPIRY_EMAIL_LOOKAHEAD_DAYS")
        print(f"Giá trị từ Database: {db_value}")

        print("\n--- 4. Kiểm tra việc áp dụng vào ExpiryEmailService (ContextVars) ---")
        from app.services.expiry_email_service import _run_configs
        config_keys = ["EXPIRY_EMAIL_LOOKAHEAD_DAYS", "EXPIRY_EMAIL_ENABLED"]
        db_configs = await system_config_service.get_configs(config_keys)
        
        token = _run_configs.set(db_configs)
        try:
            run_value = get_run_config("EXPIRY_EMAIL_LOOKAHEAD_DAYS")
            print(f"Giá trị trong ContextVar: {run_value}")
        finally:
            _run_configs.reset(token)

        print("\n--- 5. Reset về giá trị mặc định ---")
        await system_config_service.update_configs(
            {"EXPIRY_EMAIL_LOOKAHEAD_DAYS": settings.EXPIRY_EMAIL_LOOKAHEAD_DAYS}, 
            user_email="test_cleanup@aitc-jsc.com"
        )
        print("TEST HOÀN TẤT THÀNH CÔNG!")

    except Exception as e:
        print(f"\n[LỖI]: {e}")
        import traceback
        traceback.print_exc()

if __name__ == "__main__":
    asyncio.run(test_dynamic_config())
