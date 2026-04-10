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
        await self._setup_indexes()

    async def _setup_indexes(self):
        # TTL index: MongoDB tự xóa revoked token sau khi hết hạn
        await self.db["revoked_tokens"].create_index("expires_at", expireAfterSeconds=0)
        # TTL index: Captcha challenges tự xóa sau 5 phút
        await self.db["captcha_challenges"].create_index("expires_at", expireAfterSeconds=0)
        # TTL index: IP attempts tự xóa sau 1 giờ
        await self.db["ip_attempts"].create_index("expires_at", expireAfterSeconds=0)
        
        # Wildcard Text Indexes for high-performance cross-field searches
        await self.db["srl_devices"].create_index([("$**", "text")], default_language="none")
        await self.db["cmp_devices"].create_index([("$**", "text")], default_language="none")
        
        # Compound Indexes for exact match filters (Brand/Category + Active Status)
        await self.db["srl_devices"].create_index([("brand_id", 1), ("is_active", 1)])
        await self.db["srl_devices"].create_index([("category_id", 1), ("is_active", 1)])
        await self.db["cmp_devices"].create_index([("brand_id", 1), ("is_active", 1)])
        await self.db["cmp_devices"].create_index([("category_id", 1), ("is_active", 1)])

        # Text Indexes for other entities
        await self.db["employees"].create_index([("$**", "text")], default_language="none")
        await self.db["users"].create_index([("$**", "text")], default_language="none")
        await self.db["departments"].create_index([("$**", "text")], default_language="none")
        
        print("✅ MongoDB indexes ready")

    async def close(self):
        if self.client:
            self.client.close()
            print("🛑 MongoDB Closed")

db_manager = Database()

# Helper để lấy database nhanh
def get_database():
    return db_manager.db