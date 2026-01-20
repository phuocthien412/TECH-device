# app/models/department.py
# Version: 1.0 - Department Model

from pydantic import BaseModel, Field
from typing import Optional, List
from datetime import datetime

class Department(BaseModel):
    code: str  # Unique code, e.g., "IT", "HR"
    name: str  # Display name, e.g., "Information Technology"
    description: Optional[str] = None
    created_at: datetime = Field(default_factory=datetime.utcnow)
    updated_at: datetime = Field(default_factory=datetime.utcnow)

class DepartmentCreate(BaseModel):
    code: Optional[str] = None
    name: str
    description: Optional[str] = None

class DepartmentUpdate(BaseModel):
    name: Optional[str] = None
    description: Optional[str] = None
