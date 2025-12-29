# app/schemas/user.py
# Version: 1.0 - User DTOs

from pydantic import BaseModel, EmailStr, Field, ConfigDict
from typing import Optional
from app.models.user import UserRole
from app.core.utils import PyObjectId

# Dùng cho API Login (Client gửi lên)
class UserLogin(BaseModel):
    email: EmailStr
    password: str
    remember_me: bool = False

# Dùng cho API Đăng ký (Client gửi lên)
class UserCreate(BaseModel):
    email: EmailStr
    password: str = Field(min_length=6, description="Mật khẩu tối thiểu 6 ký tự")
    full_name: str
    role: UserRole = UserRole.STAFF  # Mặc định là nhân viên

# Dùng để trả về thông tin User (Server trả về - Ẩn password đi)
class UserResponse(BaseModel):
    id: PyObjectId = Field(alias="_id")  # Map _id from Mongo to id in JSON
    email: EmailStr
    full_name: Optional[str] = None
    role: UserRole
    is_active: bool

    model_config = ConfigDict(populate_by_name=True, from_attributes=True)