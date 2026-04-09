import pytest
from httpx import AsyncClient

@pytest.mark.asyncio
async def test_login_success(client: AsyncClient):
    # This test assumes the admin user exists (from previous seeds)
    login_data = {
        "email": "admin@aitc-jsc.com",
        "password": "admin123",
        "remember_me": False
    }
    response = await client.post("/auth/login", json=login_data)
    assert response.status_code == 200
    data = response.json()
    assert data["success"] is True
    assert "access_token" in response.cookies
    assert "refresh_token" in response.cookies

@pytest.mark.asyncio
async def test_login_invalid_password(client: AsyncClient):
    login_data = {
        "email": "admin@aitc-jsc.com",
        "password": "wrongpassword",
        "remember_me": False
    }
    response = await client.post("/auth/login", json=login_data)
    assert response.status_code == 400
    data = response.json()
    assert data["success"] is False

@pytest.mark.asyncio
async def test_get_current_user_profile(client: AsyncClient):
    # First login to get cookies
    login_data = {
        "email": "admin@aitc-jsc.com",
        "password": "admin123"
    }
    await client.post("/auth/login", json=login_data)
    
    # Then access the profile
    response = await client.get("/users/me")
    assert response.status_code == 200
    data = response.json()
    assert data["success"] is True
    assert data["data"]["email"] == "admin@aitc-jsc.com"

@pytest.mark.asyncio
async def test_logout(client: AsyncClient):
    # Login first
    await client.post("/auth/login", json={"email": "admin@aitc-jsc.com", "password": "admin123"})
    
    # Logout
    response = await client.post("/auth/logout")
    assert response.status_code == 200
    
    # Check if cookies are cleared (FastAPI usually sets them to empty or deletes)
    # Note: Accessing cookies from response depends on implementation
    assert "access_token" not in client.cookies
