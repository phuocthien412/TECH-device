import pytest
from httpx import AsyncClient
import io

@pytest.mark.asyncio
async def test_upload_image_invalid_type(client: AsyncClient):
    await client.post("/auth/login", json={
        "email": "admin@aitc-jsc.com",
        "password": "admin123"
    })
    
    # Try uploading a text file as an image
    file_content = b"This is a text file, not an image"
    files = {"file": ("test.txt", io.BytesIO(file_content), "text/plain")}
    
    response = await client.post("/uploads/images", files=files)
    assert response.status_code == 400
    assert "chỉ cho phép upload file ảnh" in response.json()["message"].lower()

@pytest.mark.asyncio
async def test_upload_image_success(client: AsyncClient):
    await client.post("/auth/login", json={
        "email": "admin@aitc-jsc.com",
        "password": "admin123"
    })
    
    # Create a dummy image file (1 pixel GIF) to trick MIME validation
    # GIF89a \x01\x00\x01\x00\x80\x00\x00\xff\xff\xff\x00\x00\x00!\xf9\x04\x01\x00\x00\x00\x00,\x00\x00\x00\x00\x01\x00\x01\x00\x00\x02\x02D\x01\x00;
    dummy_gif = b"GIF89a\x01\x00\x01\x00\x80\x00\x00\xff\xff\xff\x00\x00\x00!\xf9\x04\x01\x00\x00\x00\x00,\x00\x00\x00\x00\x01\x00\x01\x00\x00\x02\x02D\x01\x00;"
    
    files = {"file": ("test_avatar.gif", io.BytesIO(dummy_gif), "image/gif")}
    data = {"folder": "test_upload"}
    
    response = await client.post("/uploads/images", files=files, data=data)
    assert response.status_code == 200
    
    res_data = response.json()["data"]
    assert "url" in res_data
    assert "test_upload" in res_data["url"]
