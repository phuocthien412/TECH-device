# app/models/user.py
# Version: 4.0 - Native Mongo Model (No Beanie)

from pydantic import BaseModel, EmailStr, Field
from enum import Enum
from datetime import datetime
from typing import Optional

# Định nghĩa Enum
class UserRole(str, Enum):
    ADMIN = "admin"
    MANAGER = "manager"
    STAFF = "staff"
    CLIENT = "client"

# Class này dùng để định nghĩa cấu trúc dữ liệu khi lưu xuống Mongo
class UserInDB(BaseModel):
    id: Optional[str] = None # Add this to carry MongoDB _id
    email: EmailStr
    hashed_password: str
    full_name: str
    role: str = "client"
    is_active: bool = True
    avatar: Optional[str] = None  # Relative/absolute path to avatar image
    phone: Optional[str] = None
    
    created_at: datetime = Field(default_factory=datetime.now)
    updated_at: datetime = Field(default_factory=datetime.now)

