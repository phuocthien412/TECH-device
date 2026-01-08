# app/models/notification.py
# Version: 1.0 - Notification Model

from pydantic import BaseModel
from typing import Optional
from datetime import datetime
from enum import Enum

class NotificationType(str, Enum):
    SUCCESS = "success"
    ERROR = "error"
    WARNING = "warning"
    INFO = "info"

class NotificationAction(str, Enum):
    CREATE = "create"
    UPDATE = "update"
    DELETE = "delete"
    STATUS_CHANGE = "status_change"

class NotificationModule(str, Enum):
    USERS = "users"
    EMPLOYEES = "employees"
    DEVICES = "devices"
    BRANDS = "brands"
    CATEGORIES = "categories"
    PROMPTS = "prompts"
    SYSTEM = "system"

class NotificationInDB(BaseModel):
    id: Optional[str] = None
    type: NotificationType
    action: NotificationAction
    module: NotificationModule
    title: str
    message: str
    user_id: Optional[str] = None  # User who performed the action
    target_id: Optional[str] = None  # ID of the affected resource
    target_name: Optional[str] = None  # Name of the affected resource
    metadata: Optional[dict] = None
    is_read: bool = False
    created_at: datetime = datetime.now()
    
    class Config:
        json_schema_extra = {
            "example": {
                "type": "success",
                "action": "create",
                "module": "devices",
                "title": "Device Created",
                "message": "Device 'iPhone 15' has been created successfully",
                "user_id": "507f1f77bcf86cd799439011",
                "target_id": "507f1f77bcf86cd799439012",
                "target_name": "iPhone 15",
                "metadata": {
                    "changes": [
                        {"field": "Serial Number", "from": "SN001", "to": "SN002"}
                    ]
                },
                "is_read": False,
                "created_at": "2024-01-01T00:00:00"
            }
        }

