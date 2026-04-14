import pytest
from httpx import AsyncClient

@pytest.mark.asyncio
async def test_get_departments_empty(client: AsyncClient):
    login_response = await client.post("/auth/login", json={
        "email": "admin@aitc-jsc.com",
        "password": "admin123"
    })
    
    response = await client.get("/departments")
    assert response.status_code == 200
    assert response.json()["success"] is True

@pytest.mark.asyncio
async def test_create_department(client: AsyncClient):
    await client.post("/auth/login", json={
        "email": "admin@aitc-jsc.com",
        "password": "admin123"
    })
    
    response = await client.post("/departments", json={
        "name": "IT Department"
    })
    
    assert response.status_code == 200
    data = response.json()["data"]
    assert data["name"] == "IT Department"
    assert "code" in data
    assert "_id" in data

@pytest.mark.asyncio
async def test_update_department(client: AsyncClient):
    await client.post("/auth/login", json={
        "email": "admin@aitc-jsc.com",
        "password": "admin123"
    })
    
    # Create first
    create_response = await client.post("/departments", json={"name": "Sales"})
    dept_id = create_response.json()["data"]["_id"]
    
    # Update
    response = await client.put(f"/departments/{dept_id}", json={
        "name": "Marketing"
    })
    assert response.status_code == 200
    assert response.json()["data"]["name"] == "Marketing"

@pytest.mark.asyncio
async def test_delete_department(client: AsyncClient):
    await client.post("/auth/login", json={
        "email": "admin@aitc-jsc.com",
        "password": "admin123"
    })
    
    # Create first
    create_response = await client.post("/departments", json={"name": "HR"})
    dept_id = create_response.json()["data"]["_id"]
    
    # Delete
    response = await client.delete(f"/departments/{dept_id}")
    assert response.status_code == 200
    
    # Verify deletion
    list_response = await client.get("/departments")
    depts = list_response.json()["data"]
    assert not any(d["_id"] == dept_id for d in depts)
