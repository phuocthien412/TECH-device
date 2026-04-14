import pytest
from httpx import AsyncClient

@pytest.mark.asyncio
async def test_get_system_stats(client: AsyncClient):
    # Login
    await client.post("/auth/login", json={
        "email": "admin@aitc-jsc.com",
        "password": "admin123"
    })
    
    # Get stats
    response = await client.get("/admin/stats")
    
    # Assert
    assert response.status_code == 200
    data = response.json()["data"]
    assert "users" in data
    assert "devices" in data
    assert "system" in data

@pytest.mark.asyncio
async def test_admin_smtp_config_get_empty(client: AsyncClient):
    await client.post("/auth/login", json={
        "email": "admin@aitc-jsc.com",
        "password": "admin123"
    })
    
    response = await client.get("/admin/smtp-config")
    assert response.status_code == 200
    # Before any config, it might return None or a dict
    assert "success" in response.json()

@pytest.mark.asyncio
async def test_admin_configs_get_and_update(client: AsyncClient):
    await client.post("/auth/login", json={
        "email": "admin@aitc-jsc.com",
        "password": "admin123"
    })
    
    # Update bulk
    response = await client.put("/admin/configs/bulk", json={
        "test_config_key": "test_value"
    })
    assert response.status_code == 200
    
    # Get bulk
    response = await client.post("/admin/configs/bulk", json=["test_config_key"])
    assert response.status_code == 200
    assert response.json()["data"]["test_config_key"] == "test_value"

@pytest.mark.asyncio
async def test_admin_email_recipients_list(client: AsyncClient):
    await client.post("/auth/login", json={
        "email": "admin@aitc-jsc.com",
        "password": "admin123"
    })
    
    response = await client.get("/admin/email-recipients?group=srl")
    assert response.status_code == 200
    assert isinstance(response.json()["data"], list)
