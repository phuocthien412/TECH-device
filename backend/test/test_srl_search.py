import pytest
from httpx import AsyncClient
from datetime import datetime
from app.core.database import db_manager

@pytest.mark.asyncio
async def test_srl_search_admin(client: AsyncClient):
    """Test admin SRL device listing and search."""
    # 1. Login
    await client.post("/auth/login", json={"email": "admin@aitc-jsc.com", "password": "admin123"})
    
    # 2. Setup mock data
    db = db_manager.db
    test_devices = [
        {"name": "Aruba Core Switch", "display": {"Serial Number": "SN-ARUBA-001"}, "is_active": True},
        {"name": "Cisco Router", "display": {"Serial Number": "SN-CISCO-999"}, "is_active": True},
        {"name": "Unifi AP", "display": {"Serial Number": "SN-UAP-XP"}, "is_active": True},
    ]
    await db["srl_devices"].delete_many({}) # Clean start
    await db["srl_devices"].insert_many(test_devices)
    
    # 3. Test basic listing
    response = await client.get("/srl/devices?limit=2")
    assert response.status_code == 200
    data = response.json()
    assert len(data["data"]) == 2
    
    # 4. Test search keyword (requires text index in real DB, but Motor mocks might vary)
    # Note: In CI/Test environment, ensure indexes are created if using a real MongoDB instance.
    response = await client.get("/srl/devices?search=Aruba")
    assert response.status_code == 200
    data = response.json()
    # If text index is working, should find the Aruba device
    found = [d for d in data["data"] if "Aruba" in d["name"]]
    assert len(found) > 0

    # 5. Test count API
    response = await client.get("/srl/devices/count?search=Cisco")
    assert response.status_code == 200
    data = response.json()
    assert data["data"]["count"] >= 1

@pytest.mark.asyncio
async def test_public_lookup_flow(client: AsyncClient):
    """Test the hardened public lookup flow."""
    # 1. Attempt lookup without session -> 403
    response = await client.get("/srl/public/lookup?q=SN-ARUBA-001")
    assert response.status_code == 403
    assert "lookup session" in response.json()["message"].lower()

    # 2. Get session
    response = await client.get("/srl/public/lookup/session")
    assert response.status_code == 200
    assert "lookup_session" in client.cookies

    # 3. Attempt lookup with session -> 200
    response = await client.get("/srl/public/lookup?q=SN-ARUBA-001")
    assert response.status_code == 200
    data = response.json()
    assert data["success"] is True

    # 4. Test Honeypot trap -> 403
    response = await client.get("/srl/public/lookup?q=SN-ARUBA-001&email=bot@spam.com")
    assert response.status_code == 403
    assert "bot" in response.json()["message"].lower()

@pytest.mark.asyncio
async def test_public_lookup_empty_query(client: AsyncClient):
    """Test validation of empty query in public lookup."""
    # Get session first
    await client.get("/srl/public/lookup/session")
    
    response = await client.get("/srl/public/lookup?q=")
    assert response.status_code == 400
    assert "required" in response.json()["message"].lower()
