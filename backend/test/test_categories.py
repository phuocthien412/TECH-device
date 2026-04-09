import pytest
from httpx import AsyncClient
import uuid

@pytest.mark.asyncio
async def test_create_category(client: AsyncClient):
    await client.post("/auth/login", json={"email": "admin@aitc-jsc.com", "password": "admin123"})
    suffix = uuid.uuid4().hex[:8]
    
    cat_data = {
        "name": "Test Category",
        "slug": f"test-category-{suffix}",
        "description": "Test Description",
        "is_active": True
    }
    response = await client.post("/categories", json=cat_data)
    assert response.status_code == 200
    return response.json()["data"]["id"]

@pytest.mark.asyncio
async def test_get_categories(client: AsyncClient):
    await client.post("/auth/login", json={"email": "admin@aitc-jsc.com", "password": "admin123"})
    response = await client.get("/categories")
    assert response.status_code == 200
    assert isinstance(response.json()["data"], list)

@pytest.mark.asyncio
async def test_update_category(client: AsyncClient):
    await client.post("/auth/login", json={"email": "admin@aitc-jsc.com", "password": "admin123"})
    suffix = uuid.uuid4().hex[:8]
    
    res = await client.post("/categories", json={
        "name": "Cat Update",
        "slug": f"cat-update-{suffix}",
        "is_active": True
    })
    assert res.status_code == 200
    cat_id = res.json()["data"]["id"]
    
    response = await client.put(f"/categories/{cat_id}", json={"name": "Cat Updated"})
    assert response.status_code == 200
    assert response.json()["success"] is True

@pytest.mark.asyncio
async def test_delete_category(client: AsyncClient):
    await client.post("/auth/login", json={"email": "admin@aitc-jsc.com", "password": "admin123"})
    suffix = uuid.uuid4().hex[:8]
    
    res = await client.post("/categories", json={
        "name": "Cat Delete",
        "slug": f"cat-delete-{suffix}",
        "is_active": True
    })
    assert res.status_code == 200
    cat_id = res.json()["data"]["id"]
    
    response = await client.delete(f"/categories/{cat_id}")
    assert response.status_code == 200
    assert response.json()["success"] is True
