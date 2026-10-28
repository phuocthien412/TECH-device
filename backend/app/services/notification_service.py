# app/services/notification_service.py
# Version: 1.1 - Notification Service with Background Expiry Scan

from typing import Optional, List, Dict, Any
from datetime import datetime
import logging
from app.core.database import get_database
from app.models.notification import (
    NotificationType,
    NotificationAction,
    NotificationModule,
    NotificationInDB
)
from app.services.notification_broker import notification_broker

logger = logging.getLogger(__name__)

async def publish_srl_devices_changed(
    operation: str,
    target_id: Optional[str] = None,
) -> None:
    """Notify authenticated clients that the SRL device snapshot is stale."""
    await notification_broker.publish({
        "event": "srl_devices_changed",
        "operation": operation,
        "target_id": target_id,
        "updated_at": datetime.now().isoformat(),
    })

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
    
    # Map action to translation key suffix
    key_suffix_map = {
        NotificationAction.CREATE: "create",
        NotificationAction.UPDATE: "update",
        NotificationAction.DELETE: "delete",
        NotificationAction.STATUS_CHANGE: "status_change",
    }
    suffix = key_suffix_map.get(action, "update")

    title = f"{resource_name} {action_text.title()}"
    message = f"'{resource_name}' has been {action_text} successfully"
    if additional_info:
        message += f". {additional_info}"
    
    # Prepare metadata with translation info
    meta = metadata or {}
    meta.update({
        "translation_key": f"admin.notifications.crud.{suffix}_message",
        "translation_params": {"resource": resource_name},
        "title_translation_key": f"admin.notifications.crud.{suffix}_title",
        "title_translation_params": {"resource": resource_name}
    })

    return await create_notification(
        type=notification_type,
        action=action,
        module=module,
        title=title,
        message=message,
        user_id=user_id,
        target_id=resource_id,
        target_name=resource_name,
        metadata=meta
    )

async def ensure_expiry_notifications(devices: List[Dict[str, Any]]) -> None:
    """Create notifications when devices are nearing expiry thresholds."""
    db = get_database()
    today = datetime.now().date()
    milestones = [10, 40, 90]

    for device in devices:
        display = device.get("display") or {}
        if not isinstance(display, dict):
            continue

        end_date_value = display.get("End Date") or display.get("end_date")
        if not end_date_value:
            continue

        try:
            expiry_date = datetime.fromisoformat(str(end_date_value)).date()
        except Exception:
            continue

        days_left = (expiry_date - today).days
        
        # Find the most urgent applicable milestone
        target_milestone = None
        for m in milestones:
            if days_left <= m:
                target_milestone = m
                break
        
        if target_milestone is None:
            continue

        device_id = str(device.get("_id") or "")
        if not device_id:
            continue

        # Check if we already sent a notification for this specific milestone
        existing = await db["notifications"].find_one({
            "module": NotificationModule.DEVICES.value,
            "target_id": device_id,
            "metadata.threshold": target_milestone
        })
        if existing:
            continue

        name = device.get("name") or display.get("Product Model") or display.get("Product") or "Thiết bị"
        
        # Determine notification type based on severity
        notif_type = NotificationType.WARNING
        if target_milestone <= 10:
            notif_type = NotificationType.ERROR
            
        await create_notification(
            type=notif_type,
            action=NotificationAction.STATUS_CHANGE,
            module=NotificationModule.DEVICES,
            title=f"{name} sắp hết hạn",
            message=f"Thiết bị còn {days_left} ngày nữa hết hạn.",
            target_id=device_id,
            target_name=name,
            metadata={
                "threshold": target_milestone,
                "days_left": days_left,
                "translation_key": "admin.notifications.expiring_alert",
                "translation_params": {"count": days_left},
                "title_translation_key": "admin.notifications.expiring_title",
                "title_translation_params": {"name": name}
            }
        )

async def scan_all_devices_for_expiry_notifications() -> None:
    """Scan all devices in background and trigger expiry notifications if needed."""
    try:
        db = get_database()
        if db is None:
            return
        cursor = db["srl_devices"].find({}, {"display": 1, "name": 1})
        devices = await cursor.to_list(length=100000)
        if devices:
            await ensure_expiry_notifications(devices)
    except Exception as e:
        logger.error(f"Error scanning devices for expiry notifications: {e}")
