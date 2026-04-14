import pytest
from httpx import AsyncClient

@pytest.mark.asyncio
async def test_get_prompts_list(client: AsyncClient):
    await client.post("/auth/login", json={
        "email": "admin@aitc-jsc.com",
        "password": "admin123"
    })
    
    response = await client.get("/prompts")
    assert response.status_code == 200
    data = response.json()["data"]
    assert isinstance(data, list)
    assert any(p["key"] == "standard-import" for p in data)

@pytest.mark.asyncio
async def test_update_and_get_prompt(client: AsyncClient):
    await client.post("/auth/login", json={
        "email": "admin@aitc-jsc.com",
        "password": "admin123"
    })
    
    key = "standard-import"
    
    # Update prompt
    update_res = await client.put(f"/prompts/{key}", json={
        "content": "You are an AI assistant."
    })
    assert update_res.status_code == 200
    
    # Get prompt
    get_res = await client.get(f"/prompts/{key}")
    assert get_res.status_code == 200
    assert get_res.json()["data"] == "You are an AI assistant."

@pytest.mark.asyncio
async def test_get_invalid_prompt(client: AsyncClient):
    await client.post("/auth/login", json={
        "email": "admin@aitc-jsc.com",
        "password": "admin123"
    })
    
    response = await client.get("/prompts/invalid-key")
    assert response.status_code == 404
