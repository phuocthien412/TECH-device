import pytest
from httpx import AsyncClient

@pytest.mark.asyncio
async def test_get_maintenance_config(client: AsyncClient):
    await client.post("/auth/login", json={
        "email": "admin@aitc-jsc.com",
        "password": "admin123"
    })
    
    response = await client.get("/admin/maintenance")
    assert response.status_code == 200
    data = response.json()["data"]
    assert "lockdown_enabled" in data
    assert "trusted_ips" in data

@pytest.mark.asyncio
async def test_update_maintenance_config(client: AsyncClient):
    await client.post("/auth/login", json={
        "email": "admin@aitc-jsc.com",
        "password": "admin123"
    })
    
    response = await client.patch("/admin/maintenance", json={
        "lockdown_enabled": True
    })
    assert response.status_code == 200
    assert response.json()["data"]["lockdown_enabled"] is True
    
    # Revert
    await client.patch("/admin/maintenance", json={"lockdown_enabled": False})

@pytest.mark.asyncio
async def test_trusted_ip_flow(client: AsyncClient):
    await client.post("/auth/login", json={
        "email": "admin@aitc-jsc.com",
        "password": "admin123"
    })
    
    # Add
    test_ip = "192.168.1.100"
    add_res = await client.post("/admin/maintenance/trusted-ips", json={
        "ip": test_ip,
        "label": "Test IP"
    })
    assert add_res.status_code == 200
    assert add_res.json()["data"]["ip"] == test_ip
    
    # Check config
    config_res = await client.get("/admin/maintenance")
    trusted_ips = config_res.json()["data"]["trusted_ips"]
    assert any(ip["ip"] == test_ip for ip in trusted_ips)
    
    # Delete test_ip
    del_res = await client.delete(f"/admin/maintenance/trusted-ips/{test_ip}")
    assert del_res.status_code == 200

@pytest.mark.asyncio
async def test_get_maintenance_logs(client: AsyncClient):
    await client.post("/auth/login", json={
        "email": "admin@aitc-jsc.com",
        "password": "admin123"
    })
    
    response = await client.get("/admin/maintenance/logs")
    assert response.status_code == 200
    assert "logs" in response.json()["data"]
