# app/schemas/user.py
# Version: 1.1 - User DTOs with avatar field support

from pydantic import BaseModel, EmailStr, Field, ConfigDict
from typing import Optional

from app.core.utils import PyObjectId

class UserLogin(BaseModel):
    email: EmailStr
    password: str
    remember_me: bool = False
    captcha_id: Optional[str] = None
    captcha_code: Optional[str] = None

class UserCreate(BaseModel):
    email: EmailStr
    password: str = Field(min_length=6, description="M Â§-t kh Â§cu t Â¯`i thi Â¯Å¸u 6 kAÂ« t Â¯Ã±")
    full_name: str
    role: str = "client" 

class UserUpdate(BaseModel):
    full_name: Optional[str] = None
    password: Optional[str] = Field(None, min_length=6, description="M Â§-t kh Â§cu m Â¯>i (n Â§Â¨u mu Â¯`n Å½` Â¯i)")
    old_password: Optional[str] = Field(None, min_length=6, description="Current password (required when changing password)")
    avatar: Optional[str] = None

class UserResponse(BaseModel):
    id: PyObjectId = Field(alias="_id")  # Map _id from Mongo to id in JSON
    email: EmailStr
    full_name: Optional[str] = None
    role: str
    is_active: bool
    avatar: Optional[str] = None
    department: Optional[str] = None
    position: Optional[str] = None
    phone: Optional[str] = None
    employee_code: Optional[str] = None

    model_config = ConfigDict(populate_by_name=True, from_attributes=True)

