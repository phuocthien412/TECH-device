import pytest
import asyncio
from httpx import AsyncClient, ASGITransport
from app.main import app
from app.core.database import db_manager
from app.core.config import settings

@pytest.fixture(scope="session")
def event_loop():
    loop = asyncio.get_event_loop_policy().new_event_loop()
    yield loop
    loop.close()

@pytest.fixture(scope="session", autouse=True)
async def setup_db():
    # Connect to the test database
    # In a real scenario, we might want to override settings.DB_NAME for testing
    await db_manager.connect()
    yield
    await db_manager.close()

@pytest.fixture
async def client():
    # Use ASGITransport to test the FastAPI app directly without a running server
    async with AsyncClient(transport=ASGITransport(app=app), base_url="http://testserver/api/v1") as ac:
        yield ac
