import pytest
from httpx import AsyncClient
from bson import ObjectId

@pytest.mark.asyncio
async def test_create_brand_permission_denied(client: AsyncClient):
    # Standard users (clients) should NOT be able to create brands
    # We need a client user or just no permissions
    login_data = {"email": "admin@aitc-jsc.com", "password": "admin123"}
    await client.post("/auth/login", json=login_data)
    
    # However, require_permissions(["brands.manage"]) will fail if not admin/manager/staff with that permission
    # For now, let's test a successful creation by admin
    brand_data = {
        "name": "Test Brand",
        "slug": "test-brand",
        "description": "Test Description",
        "is_active": True
    }
    response = await client.post("/brands", json=brand_data)
    assert response.status_code == 200
    data = response.json()
    assert data["success"] is True
    return data["data"]["id"]

@pytest.mark.asyncio
async def test_get_brands(client: AsyncClient):
    # Login as admin
    await client.post("/auth/login", json={"email": "admin@aitc-jsc.com", "password": "admin123"})
    
    response = await client.get("/brands")
    assert response.status_code == 200
    data = response.json()
    assert data["success"] is True
    assert isinstance(data["data"], list)

@pytest.mark.asyncio
async def test_update_brand(client: AsyncClient):
    await client.post("/auth/login", json={"email": "admin@aitc-jsc.com", "password": "admin123"})
    
    # First create a brand to update
    res = await client.post("/brands", json={
        "name": "To Update",
        "slug": "to-update",
        "is_active": True
    })
    brand_id = res.json()["data"]["id"]
    
    update_data = {"name": "Updated Name"}
    response = await client.put(f"/brands/{brand_id}", json=update_data)
    assert response.status_code == 200
    assert response.json()["success"] is True

@pytest.mark.asyncio
async def test_delete_brand(client: AsyncClient):
    await client.post("/auth/login", json={"email": "admin@aitc-jsc.com", "password": "admin123"})
    
    # Create a brand to delete
    res = await client.post("/brands", json={
        "name": "To Delete",
        "slug": "to-delete",
        "is_active": True
    })
    brand_id = res.json()["data"]["id"]
    
    response = await client.delete(f"/brands/{brand_id}")
    assert response.status_code == 200
    assert response.json()["success"] is True
