# scripts/create_admin.py
# Version: 2.1 - Load .env explicitly

import asyncio
import os
import sys
from datetime import datetime
from motor.motor_asyncio import AsyncIOMotorClient
from dotenv import load_dotenv

# Load .env file
# Assuming the script is run from root or script dir, we locate .env in backend/
current_dir = os.path.dirname(os.path.abspath(__file__)) # backend/scripts
backend_dir = os.path.dirname(current_dir) # backend
env_path = os.path.join(backend_dir, ".env")

print(f"Loading environment variables from: {env_path}")
load_dotenv(env_path)

# Hack path để import được app module
sys.path.append(backend_dir)

from app.core.config import settings
from app.core.security import get_password_hash
from app.models.user import UserRole

# Config mặc định nếu không có biến môi trường
ADMIN_EMAIL = os.getenv("INITIAL_ADMIN_EMAIL", "admin@example.com")
ADMIN_PASSWORD = os.getenv("INITIAL_ADMIN_PASSWORD", "admin123")

async def create_initial_admin():
    print("--- Initial Admin Creation Script ---")
    
    db_client = None
    try:
        # 1. Kết nối Database
        print(f"Connecting to MongoDB at {settings.MONGODB_URL}...")
        db_client = AsyncIOMotorClient(str(settings.MONGODB_URL))
        db = db_client[settings.DB_NAME]
        users_collection = db["users"]

        # 2. Kiểm tra user admin đã tồn tại chưa
        existing_admin = await users_collection.find_one({"email": ADMIN_EMAIL})
        if existing_admin:
            print(f"⚠️  User {ADMIN_EMAIL} already exists. No action needed.")
            return

        print(f"Creating admin user: {ADMIN_EMAIL}...")

        # 3. Hash password
        hashed_password = get_password_hash(ADMIN_PASSWORD)

        # 4. Tạo document chuẩn theo UserInDB
        admin_user = {
            "email": ADMIN_EMAIL,
            "hashed_password": hashed_password,
            "full_name": "System Administrator",
            "role": UserRole.ADMIN.value, # Quan trọng: Set role admin
            "is_active": True,
            "created_at": datetime.now(),
            "updated_at": datetime.now()
        }

        # 5. Insert vào DB
        result = await users_collection.insert_one(admin_user)
        print("\n----------------------------------------------------")
        print("✅ Successfully created initial admin user!")
        print(f"   - Email: {ADMIN_EMAIL}")
        print(f"   - Password: {ADMIN_PASSWORD}")
        print(f"   - ID: {result.inserted_id}")
        print("----------------------------------------------------")

    except Exception as e:
        print(f"\n❌ An error occurred: {e}")
        import traceback
        traceback.print_exc()
    
    finally:
        if db_client:
            db_client.close()
            print("Database connection closed.")

if __name__ == "__main__":
    # Fix lỗi 'Event loop is closed' trên Windows
    if sys.platform == 'win32':
        asyncio.set_event_loop_policy(asyncio.WindowsSelectorEventLoopPolicy())
    asyncio.run(create_initial_admin())
