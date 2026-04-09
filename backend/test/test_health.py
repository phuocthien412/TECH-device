import pytest
from httpx import AsyncClient

@pytest.mark.asyncio
async def test_health_check(client: AsyncClient):
    response = await client.get("/health/ping")
    assert response.status_code == 200
    data = response.json()
    assert data["success"] is True
    assert "data" in data
    assert data["data"]["db"] in ["ok"] or str(data["data"]["db"]).startswith("error:")

@pytest.mark.asyncio
async def test_root_endpoint(client: AsyncClient):
    response = await client.get("http://testserver/")
    assert response.status_code == 200
    data = response.json()
    assert data["success"] is True
    assert data["data"]["status"] == "active"
