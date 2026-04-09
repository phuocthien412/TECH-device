import pytest
import pytest_asyncio
from httpx import AsyncClient, ASGITransport
from datetime import datetime
from app.main import app
from app.core.database import db_manager
from app.core.security import get_password_hash

@pytest_asyncio.fixture
async def client():
    # Keep DB connect/close on the same loop as the request handling loop.
    await db_manager.connect()
    try:
        db = db_manager.db
        now = datetime.utcnow()
        await db["users"].update_one(
            {"email": "admin@aitc-jsc.com"},
            {
                "$set": {
                    "email": "admin@aitc-jsc.com",
                    "hashed_password": get_password_hash("admin123"),
                    "full_name": "Test Admin",
                    "role": "admin",
                    "is_active": True,
                    "updated_at": now,
                },
                "$setOnInsert": {"created_at": now},
            },
            upsert=True,
        )
        await db["login_attempts"].delete_many({"email": "admin@aitc-jsc.com"})
        await db["ip_attempts"].delete_many({})

        async with AsyncClient(transport=ASGITransport(app=app), base_url="http://testserver/api/v1") as ac:
            yield ac
    finally:
        await db_manager.close()
