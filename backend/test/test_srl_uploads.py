import pytest
from httpx import AsyncClient

@pytest.mark.asyncio
async def test_get_srl_records(client: AsyncClient):
    await client.post("/auth/login", json={"email": "admin@aitc-jsc.com", "password": "admin123"})
    response = await client.get("/srl/devices")
    assert response.status_code == 200
    assert response.json()["success"] is True

@pytest.mark.asyncio
async def test_upload_file_unauthorized(client: AsyncClient):
    files = {"file": ("test.txt", b"test content")}
    response = await client.post("/uploads/images", files=files)
    assert response.status_code == 401
