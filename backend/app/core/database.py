# app/core/database.py
# Quản lý kết nối MongoDB thuần (Motor)

from motor.motor_asyncio import AsyncIOMotorClient
from app.core.config import settings

class Database:
    client: AsyncIOMotorClient = None
    db = None

    async def connect(self):
        self.client = AsyncIOMotorClient(settings.MONGODB_URL)
        self.db = self.client[settings.DB_NAME]
        print(f"✅ Connected to MongoDB (Native): {settings.DB_NAME}")

    async def close(self):
        if self.client:
            self.client.close()
            print("🛑 MongoDB Closed")

db_manager = Database()

# Helper để lấy database nhanh
def get_database():
    return db_manager.db