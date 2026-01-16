# app/services/notification_service.py
# Version: 1.0 - Notification Service

from typing import Optional
from datetime import datetime
from app.core.database import get_database
from app.models.notification import (
    NotificationType,
    NotificationAction,
    NotificationModule,
    NotificationInDB
)
from app.services.notification_broker import notification_broker

async def create_notification(
    type: NotificationType,
    action: NotificationAction,
    module: NotificationModule,
    title: str,
    message: str,
    user_id: Optional[str] = None,
    target_id: Optional[str] = None,
    target_name: Optional[str] = None,
    metadata: Optional[dict] = None
) -> str:
    """
    Create a notification and save it to database.
    Returns the notification ID.
    """
    db = get_database()
    
    notification_doc = {
        "type": type.value,
        "action": action.value,
        "module": module.value,
        "title": title,
        "message": message,
        "user_id": user_id,
        "target_id": target_id,
        "target_name": target_name,
        "metadata": metadata or {},
        "is_read": False,
        "created_at": datetime.now()
    }
    
    result = await db["notifications"].insert_one(notification_doc)

    created_at = notification_doc["created_at"]
    payload = {
        "id": str(result.inserted_id),
        "type": notification_doc["type"],
        "action": notification_doc["action"],
        "module": notification_doc["module"],
        "title": notification_doc["title"],
        "message": notification_doc["message"],
        "user_id": notification_doc["user_id"],
        "target_id": notification_doc["target_id"],
        "target_name": notification_doc["target_name"],
        "metadata": notification_doc["metadata"],
        "is_read": notification_doc["is_read"],
        "created_at": created_at.isoformat()
    }
    await notification_broker.publish(payload)

    return str(result.inserted_id)

async def create_crud_notification(
    action: NotificationAction,
    module: NotificationModule,
    resource_name: str,
    resource_id: Optional[str] = None,
    user_id: Optional[str] = None,
    additional_info: Optional[str] = None,
    metadata: Optional[dict] = None
) -> str:
    """
    Helper function to create CRUD notifications with standardized messages.
    """
    type_map = {
        NotificationAction.CREATE: NotificationType.SUCCESS,
        NotificationAction.UPDATE: NotificationType.SUCCESS,
        NotificationAction.DELETE: NotificationType.WARNING,
        NotificationAction.STATUS_CHANGE: NotificationType.INFO,
    }
    
    action_map = {
        NotificationAction.CREATE: "created",
        NotificationAction.UPDATE: "updated",
        NotificationAction.DELETE: "deleted",
        NotificationAction.STATUS_CHANGE: "status changed",
    }
    
    notification_type = type_map.get(action, NotificationType.INFO)
    action_text = action_map.get(action, "modified")
    
    title = f"{resource_name} {action_text.title()}"
    message = f"'{resource_name}' has been {action_text} successfully"
    if additional_info:
        message += f". {additional_info}"
    
    return await create_notification(
        type=notification_type,
        action=action,
        module=module,
        title=title,
        message=message,
        user_id=user_id,
        target_id=resource_id,
        target_name=resource_name,
        metadata=metadata
    )

