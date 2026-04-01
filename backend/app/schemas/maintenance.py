# app/schemas/maintenance.py
from pydantic import BaseModel, Field
from typing import List, Optional
from datetime import datetime

class TrustedIP(BaseModel):
    ip: str
    label: Optional[str] = None
    added_at: Optional[datetime] = None
    added_by: Optional[str] = None

class MaintenanceConfigUpdate(BaseModel):
    lockdown_enabled: Optional[bool] = None
    logging_enabled: Optional[bool] = None
    log_max_size_mb: Optional[int] = None
    log_max_archives: Optional[int] = None

class TrustedIPCreate(BaseModel):
    ip: str
    label: str

class MaintenanceLogEntry(BaseModel):
    id: Optional[str] = Field(alias="_id", default=None)
    ts: datetime
    action: str
    ip: str
    method: str
    route: str
    user: Optional[str] = None
    reason: Optional[str] = None
