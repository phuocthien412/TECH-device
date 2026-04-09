import pytest
from httpx import AsyncClient
import uuid

@pytest.mark.asyncio
async def test_get_roles(client: AsyncClient):
    await client.post("/auth/login", json={"email": "admin@aitc-jsc.com", "password": "admin123"})
    response = await client.get("/roles")
    assert response.status_code == 200
    assert isinstance(response.json()["data"], list)

@pytest.mark.asyncio
async def test_create_role(client: AsyncClient):
    await client.post("/auth/login", json={"email": "admin@aitc-jsc.com", "password": "admin123"})
    suffix = uuid.uuid4().hex[:8]
    role_data = {
        "name": "Test Role",
        "key": f"test_role_{suffix}",
        "permissions": ["users.view"],
        "description": "Test Description"
    }
    response = await client.post("/roles", json=role_data)
    # Assuming roles can be created
    assert response.status_code in [200, 201]
