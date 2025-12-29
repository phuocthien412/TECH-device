# app/models/employee.py
# Version: 4.0 - Native Mongo Model (No Beanie)

from pydantic import BaseModel, EmailStr, Field
from typing import Optional, Dict, Any
from datetime import datetime

# Class này dùng để định nghĩa cấu trúc nhân viên
class EmployeeInDB(BaseModel):
    employee_code: str
    email: EmailStr
    hashed_password: str
    role: str = "staff"
    full_name: str
    department: Optional[str] = None
    position: Optional[str] = None
    phone: Optional[str] = None
    avatar: Optional[str] = None
    
    # Trường động (Dynamic Fields) - Lưu JSON tự do
    profile_data: Dict[str, Any] = Field(default_factory=dict)
    
    is_active: bool = True
    
    created_at: datetime = Field(default_factory=datetime.now)
    updated_at: datetime = Field(default_factory=datetime.now)
