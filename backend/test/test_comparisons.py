import pytest
from httpx import AsyncClient

@pytest.mark.asyncio
async def test_get_comparison_empty(client: AsyncClient):
    await client.post("/auth/login", json={
        "email": "admin@aitc-jsc.com",
        "password": "admin123"
    })
    
    response = await client.get("/comparisons/")
    assert response.status_code == 200
    assert isinstance(response.json()["data"], list)

@pytest.mark.asyncio
async def test_update_comparison(client: AsyncClient):
    await client.post("/auth/login", json={
        "email": "admin@aitc-jsc.com",
        "password": "admin123"
    })
    
    response = await client.put("/comparisons/", json={
        "device_ids": ["dev1", "dev2"]
    })
    assert response.status_code == 200
    assert response.json()["data"] == ["dev1", "dev2"]
    
    # Verify GET
    get_res = await client.get("/comparisons/")
    assert get_res.json()["data"] == ["dev1", "dev2"]
