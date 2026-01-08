# app/schemas/notification.py
# Version: 1.0 - Notification Schemas

from pydantic import BaseModel
from typing import Optional, List, Dict, Any
from datetime import datetime
from app.models.notification import NotificationType, NotificationAction, NotificationModule

class NotificationResponse(BaseModel):
    id: str
    type: NotificationType
    action: NotificationAction
    module: NotificationModule
    title: str
    message: str
    user_id: Optional[str] = None
    target_id: Optional[str] = None
    target_name: Optional[str] = None
    metadata: Optional[Dict[str, Any]] = None
    is_read: bool
    created_at: datetime
    
    class Config:
        from_attributes = True

class NotificationCreate(BaseModel):
    type: NotificationType
    action: NotificationAction
    module: NotificationModule
    title: str
    message: str
    user_id: Optional[str] = None
    target_id: Optional[str] = None
    target_name: Optional[str] = None
    metadata: Optional[Dict[str, Any]] = None

class NotificationUpdate(BaseModel):
    is_read: Optional[bool] = None

class NotificationListResponse(BaseModel):
    notifications: List[NotificationResponse]
    total: int
    unread_count: int

