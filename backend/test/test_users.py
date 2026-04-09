import pytest
from httpx import AsyncClient

@pytest.mark.asyncio
async def test_get_me_unauthorized(client: AsyncClient):
    response = await client.get("/users/me")
    assert response.status_code == 401
    data = response.json()
    assert data["success"] is False

@pytest.mark.asyncio
async def test_get_me_authorized(client: AsyncClient):
    # Login first
    login_data = {"email": "admin@aitc-jsc.com", "password": "admin123"}
    await client.post("/auth/login", json=login_data)
    
    response = await client.get("/users/me")
    assert response.status_code == 200
    data = response.json()
    assert data["success"] is True
    assert data["data"]["email"] == "admin@aitc-jsc.com"
    assert "role" in data["data"]
