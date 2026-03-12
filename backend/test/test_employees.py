import pytest
from httpx import AsyncClient

@pytest.mark.asyncio
async def test_create_employee(client: AsyncClient):
    await client.post("/auth/login", json={"email": "admin@aitc-jsc.com", "password": "admin123"})
    
    emp_data = {
        "employee_code": "EMP001",
        "full_name": "Test Employee",
        "email": "emp001@example.com",
        "password": "password123",
        "role": "staff",
        "is_active": True
    }
    response = await client.post("/employees", json=emp_data)
    assert response.status_code == 200
    assert response.json()["success"] is True

@pytest.mark.asyncio
async def test_get_employees(client: AsyncClient):
    await client.post("/auth/login", json={"email": "admin@aitc-jsc.com", "password": "admin123"})
    response = await client.get("/employees")
    assert response.status_code == 200
    assert isinstance(response.json()["data"], list)

@pytest.mark.asyncio
async def test_get_departments(client: AsyncClient):
    await client.post("/auth/login", json={"email": "admin@aitc-jsc.com", "password": "admin123"})
    response = await client.get("/departments")
    assert response.status_code == 200
    assert isinstance(response.json()["data"], list)
