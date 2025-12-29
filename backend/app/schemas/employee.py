# app/schemas/employee.py
# Version: Final - Flat Structure & Fixed ObjectId

from typing import Optional, Dict, Any, Annotated
from datetime import datetime
from pydantic import BaseModel, EmailStr, Field, BeforeValidator

# Helper biến ObjectId thành string
PyObjectId = Annotated[str, BeforeValidator(str)]

class EmployeeCreate(BaseModel):
    employee_code: str = Field(..., min_length=3)
    email: EmailStr
    full_name: str
    password: str = Field(..., min_length=6)
    is_active: bool = True
    role: str = Field(default="staff")
    department: Optional[str] = None
    position: Optional[str] = None
    phone: Optional[str] = None
    avatar: Optional[str] = None
    profile_data: Optional[Dict[str, Any]] = Field(default_factory=dict)

class EmployeeUpdate(BaseModel):
    full_name: Optional[str] = None
    password: Optional[str] = Field(default=None, min_length=6)
    is_active: Optional[bool] = None
    role: Optional[str] = None
    department: Optional[str] = None
    position: Optional[str] = None
    phone: Optional[str] = None
    avatar: Optional[str] = None
    profile_data: Optional[Dict[str, Any]] = None

class EmployeeResponse(BaseModel):
    id: Optional[PyObjectId] = Field(alias="_id", default=None)
    
    employee_code: str
    email: EmailStr
    full_name: str
    role: str = "staff"
    department: Optional[str] = None
    position: Optional[str] = None
    phone: Optional[str] = None
    avatar: Optional[str] = None
    profile_data: Dict[str, Any] = Field(default_factory=dict)
    is_active: bool
    
    created_at: Optional[datetime] = None
    updated_at: Optional[datetime] = None

    class Config:
        populate_by_name = True
        arbitrary_types_allowed = True
