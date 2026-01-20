# app/models/role.py
# Version: 1.0 - Dynamic Role Model

from pydantic import BaseModel, Field
from typing import List, Optional
from datetime import datetime


class Role(BaseModel):
    key: str  # unique key, e.g., "manager"
    name: str  # display name
    description: Optional[str] = None
    permissions: List[str] = []
    department_id: Optional[str] = None
    created_at: datetime = Field(default_factory=datetime.utcnow)
    updated_at: datetime = Field(default_factory=datetime.utcnow)


class RoleCreate(BaseModel):
    key: str
    name: str
    description: Optional[str] = None
    department_id: Optional[str] = None
    permissions: List[str] = []


class RoleUpdate(BaseModel):
    name: Optional[str] = None
    description: Optional[str] = None
    department_id: Optional[str] = None
    permissions: Optional[List[str]] = None
