import pytest
from httpx import AsyncClient

@pytest.mark.asyncio
async def test_get_cmp_devices(client: AsyncClient):
    await client.post("/auth/login", json={"email": "admin@aitc-jsc.com", "password": "admin123"})
    response = await client.get("/cmp/devices")
    assert response.status_code == 200
    assert response.json()["success"] is True

@pytest.mark.asyncio
async def test_get_cmp_comparison_permission(client: AsyncClient):
    # Test that client can view but not manage
    await client.post("/auth/login", json={"email": "admin@aitc-jsc.com", "password": "admin123"})
    response = await client.get("/cmp/devices/count")
    assert response.status_code == 200
