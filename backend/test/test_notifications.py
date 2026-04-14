import pytest
from httpx import AsyncClient

@pytest.mark.asyncio
async def test_notifications_flow(client: AsyncClient):
    await client.post("/auth/login", json={
        "email": "admin@aitc-jsc.com",
        "password": "admin123"
    })
    
    # 1. Create a test notification
    test_res = await client.post("/notifications/test")
    assert test_res.status_code == 200
    notification_id = test_res.json()["data"]["notification_id"]
    
    # 2. Get notifications
    get_res = await client.get("/notifications")
    assert get_res.status_code == 200
    data = get_res.json()["data"]
    assert len(data) > 0
    
    # 3. Get unread count
    unread_res = await client.get("/notifications/unread-count")
    assert unread_res.status_code == 200
    assert unread_res.json()["data"]["count"] > 0
    
    # 4. Mark as read
    read_res = await client.patch(f"/notifications/{notification_id}/read")
    assert read_res.status_code == 200
    
    # 5. Mark all as read
    read_all_res = await client.patch("/notifications/read-all")
    assert read_all_res.status_code == 200
    
    # 6. Delete
    del_res = await client.delete(f"/notifications/{notification_id}")
    assert del_res.status_code == 200
    
    # 7. Delete all
    del_all_res = await client.delete("/notifications/delete-all")
    assert del_all_res.status_code == 200
