# app/routers/notifications.py
# Version: 1.0 - Notification Router

from typing import List, Any, Optional
import asyncio
import json
from fastapi import APIRouter, Depends, HTTPException, Query
from datetime import datetime
from bson import ObjectId
from fastapi import Request
from fastapi.responses import StreamingResponse

from app.core.response import success, APIResponse
from app.core.database import get_database
from app.dependencies import get_current_user
from app.schemas.notification import NotificationResponse, NotificationUpdate
from app.models.notification import NotificationModule
from app.services.notification_broker import notification_broker

router = APIRouter()

@router.get("/stream")
async def stream_notifications(
    request: Request,
    current_user: Any = Depends(get_current_user)
):
    """
    Stream notifications in real time using Server-Sent Events (SSE).
    """
    user_id = None
    user_role = None
    if hasattr(current_user, "id"):
        user_id = current_user.id
        user_role = getattr(current_user, "role", None)
    elif isinstance(current_user, dict):
        user_id = current_user.get("_id") or current_user.get("id")
        user_role = current_user.get("role")

    queue = await notification_broker.subscribe()

    async def event_generator():
        try:
            # Hint client-side reconnect interval in case connection drops.
            yield "retry: 5000\n"
            yield "event: connected\ndata: {}\n\n"
            while True:
                if await request.is_disconnected():
                    break
                try:
                    payload = await asyncio.wait_for(queue.get(), timeout=15)
                except asyncio.TimeoutError:
                    yield ": keep-alive\n\n"
                    continue

                event_name = payload.get("event") or "notification"

                if event_name == "srl_devices_changed":
                    data = json.dumps(payload)
                    yield f"event: {event_name}\ndata: {data}\n\n"
                    continue

                if event_name == "permissions_updated":
                    role_key = payload.get("role_key")
                    if role_key and user_role not in ["admin", role_key]:
                        continue

                    data = json.dumps(payload)
                    yield f"event: {event_name}\ndata: {data}\n\n"
                    continue

                if user_role not in ["admin", "manager"]:
                    if not payload.get("user_id") or str(payload.get("user_id")) != str(user_id):
                        continue

                data = json.dumps(payload)
                yield f"event: {event_name}\ndata: {data}\n\n"
        finally:
            await notification_broker.unsubscribe(queue)

    headers = {
        "Cache-Control": "no-cache, no-transform",
        "Connection": "keep-alive",
        "X-Accel-Buffering": "no",
    }

    return StreamingResponse(event_generator(), media_type="text/event-stream", headers=headers)

@router.get("", response_model=APIResponse[List[NotificationResponse]])
async def get_notifications(
    skip: int = Query(0, ge=0),
    limit: int = Query(100, ge=1, le=10000),
    is_read: Optional[bool] = None,
    module: Optional[NotificationModule] = None,
    current_user: Any = Depends(get_current_user)
) -> Any:
    """
    Get notifications for the current user.
    Only admins and managers can see all notifications.
    """
    db = get_database()
    
    # Get user role
    user_id = None
    user_role = None
    if hasattr(current_user, "id"):
        user_id = current_user.id
        user_role = getattr(current_user, "role", None)
    elif isinstance(current_user, dict):
        user_id = current_user.get("_id") or current_user.get("id")
        user_role = current_user.get("role")
    
    # Build query
    query = {}
    
    # Only admins and managers see all notifications
    # Staff and clients see only their own notifications
    if user_role not in ["admin", "manager"]:
        if user_id:
            query["user_id"] = str(user_id)
    
    if is_read is not None:
        query["is_read"] = is_read
    
    if module:
        query["module"] = module.value
    
    # Fetch notifications
    cursor = db["notifications"].find(query).sort("created_at", -1).skip(skip).limit(limit)
    notifications = await cursor.to_list(length=limit)
    
    # Normalize notifications
    normalized = []
    for notif in notifications:
        if "_id" in notif:
            notif["id"] = str(notif["_id"])
            # Remove _id to avoid confusion
            if "_id" in notif:
                del notif["_id"]
        normalized.append(notif)
    
    return success(data=normalized, message="Notifications retrieved successfully")

@router.get("/unread-count", response_model=APIResponse[dict])
async def get_unread_count(
    current_user: Any = Depends(get_current_user)
) -> Any:
    """Get count of unread notifications."""
    db = get_database()
    
    user_id = None
    user_role = None
    if hasattr(current_user, "id"):
        user_id = current_user.id
        user_role = getattr(current_user, "role", None)
    elif isinstance(current_user, dict):
        user_id = current_user.get("_id") or current_user.get("id")
        user_role = current_user.get("role")
    
    query = {"is_read": False}
    
    # Only admins and managers see all notifications
    if user_role not in ["admin", "manager"]:
        if user_id:
            query["user_id"] = str(user_id)
    
    count = await db["notifications"].count_documents(query)
    
    return success(data={"count": count}, message="Unread count retrieved successfully")

@router.patch("/{notification_id}/read", response_model=APIResponse[dict])
async def mark_notification_read(
    notification_id: str,
    current_user: Any = Depends(get_current_user)
) -> Any:
    """Mark a notification as read."""
    db = get_database()
    
    try:
        obj_id = ObjectId(notification_id)
    except Exception:
        raise HTTPException(status_code=400, detail="Invalid notification ID format")

    user_id = None
    user_role = None
    if hasattr(current_user, "id"):
        user_id = current_user.id
        user_role = getattr(current_user, "role", None)
    elif isinstance(current_user, dict):
        user_id = current_user.get("_id") or current_user.get("id")
        user_role = current_user.get("role")

    query = {"_id": obj_id}
    if user_role not in ["admin", "manager"]:
        query["user_id"] = str(user_id)
    
    result = await db["notifications"].update_one(
        query,
        {"$set": {"is_read": True, "updated_at": datetime.now()}}
    )
    
    if result.matched_count == 0:
        raise HTTPException(status_code=404, detail="Notification not found")
    
    return success(message="Notification marked as read")

@router.patch("/read-all", response_model=APIResponse[dict])
async def mark_all_notifications_read(
    current_user: Any = Depends(get_current_user)
) -> Any:
    """Mark all notifications as read for the current user."""
    db = get_database()
    
    user_id = None
    user_role = None
    if hasattr(current_user, "id"):
        user_id = current_user.id
        user_role = getattr(current_user, "role", None)
    elif isinstance(current_user, dict):
        user_id = current_user.get("_id") or current_user.get("id")
        user_role = current_user.get("role")
    
    query = {"is_read": False}
    
    # Only admins and managers can mark all notifications
    if user_role not in ["admin", "manager"]:
        if user_id:
            query["user_id"] = str(user_id)
    
    result = await db["notifications"].update_many(
        query,
        {"$set": {"is_read": True, "updated_at": datetime.now()}}
    )
    
    return success(
        data={"updated_count": result.modified_count},
        message=f"Marked {result.modified_count} notifications as read"
    )

@router.delete("/delete-all", response_model=APIResponse[dict])
async def delete_all_notifications(
    current_user: Any = Depends(get_current_user)
) -> Any:
    """Delete all notifications for the current user."""
    db = get_database()
    
    user_id = None
    user_role = None
    if hasattr(current_user, "id"):
        user_id = current_user.id
        user_role = getattr(current_user, "role", None)
    elif isinstance(current_user, dict):
        user_id = current_user.get("_id") or current_user.get("id")
        user_role = current_user.get("role")
    
    query = {}
    
    # Only admins and managers can delete ALL notifications
    if user_role not in ["admin", "manager"]:
        if user_id:
            query["user_id"] = str(user_id)
    
    result = await db["notifications"].delete_many(query)
    
    return success(
        data={"deleted_count": result.deleted_count},
        message=f"Deleted {result.deleted_count} notifications"
    )

@router.delete("/{notification_id}", response_model=APIResponse[dict])
async def delete_notification(
    notification_id: str,
    current_user: Any = Depends(get_current_user)
) -> Any:
    """Delete a notification."""
    db = get_database()
    
    try:
        obj_id = ObjectId(notification_id)
    except Exception:
        raise HTTPException(status_code=400, detail="Invalid notification ID format")

    user_id = None
    user_role = None
    if hasattr(current_user, "id"):
        user_id = current_user.id
        user_role = getattr(current_user, "role", None)
    elif isinstance(current_user, dict):
        user_id = current_user.get("_id") or current_user.get("id")
        user_role = current_user.get("role")

    query = {"_id": obj_id}
    if user_role not in ["admin", "manager"]:
        query["user_id"] = str(user_id)
    
    result = await db["notifications"].delete_one(query)
    
    if result.deleted_count == 0:
        raise HTTPException(status_code=404, detail="Notification not found")
    
    return success(message="Notification deleted successfully")

@router.post("/test", response_model=APIResponse[dict])
async def create_test_notification(
    current_user: Any = Depends(get_current_user)
) -> Any:
    """Create a test notification for debugging."""
    from app.services.notification_service import create_crud_notification
    from app.models.notification import NotificationAction, NotificationModule
    
    user_id = None
    if hasattr(current_user, "id"):
        user_id = str(current_user.id)
    elif isinstance(current_user, dict):
        user_id = str(current_user.get("_id") or current_user.get("id", ""))
    
    notification_id = await create_crud_notification(
        action=NotificationAction.CREATE,
        module=NotificationModule.SYSTEM,
        resource_name="Test Notification",
        resource_id="test-123",
        user_id=user_id
    )
    
    return success(data={"notification_id": notification_id}, message="Test notification created")
