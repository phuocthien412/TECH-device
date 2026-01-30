# app/routers/auth.py
# Version: 2.0 - Cookie Auth

from datetime import timedelta
from typing import Any
from fastapi import APIRouter, HTTPException, status, Response, Request
from app.core.config import settings
from app.core.security import verify_password, get_password_hash, create_access_token
from app.core.response import success, APIResponse
from app.core.database import get_database
from app.models.user import UserInDB
from app.schemas.token import Token
from app.schemas.user import UserCreate, UserResponse, UserLogin

router = APIRouter()

@router.post("/register", response_model=APIResponse[dict])
async def register(user_in: UserCreate) -> Any:
    db = get_database()
    
    # 1. Check trùng email
    existing_user = await db["users"].find_one({"email": user_in.email})
    if existing_user:
        raise HTTPException(status_code=400, detail="Email này đã được sử dụng")
    
    # 2. Chuẩn bị dữ liệu
    new_user = UserInDB(
        email=user_in.email,
        hashed_password=get_password_hash(user_in.password),
        full_name=user_in.full_name,
        role="client" # important
    )
    
    # 3. Insert vào DB
    result = await db["users"].insert_one(new_user.model_dump())
    
    return success(
        data={"id": str(result.inserted_id), "email": new_user.email}, 
        message="Đăng ký tài khoản thành công"
    )

@router.post("/login", response_model=APIResponse[dict])
async def login(form_data: UserLogin, response: Response, request: Request) -> Any:
    """
    Đăng nhập và Set HttpOnly Cookie
    """
    db = get_database()
    
    # 1. Tìm user
    user = await db["users"].find_one({"email": form_data.email})
    if not user:
        raise HTTPException(status_code=400, detail="Email hoặc mật khẩu không đúng")
    
    # 2. Check pass
    if not verify_password(form_data.password, user["hashed_password"]):
        raise HTTPException(status_code=400, detail="Email hoặc mật khẩu không đúng")
        
    # 3. Check active
    if not user.get("is_active", True):
        raise HTTPException(status_code=400, detail="Tài khoản đã bị khóa")

    # 4. Tạo token
    expire_minutes = 43200 if form_data.remember_me else settings.ACCESS_TOKEN_EXPIRE_MINUTES
    access_token_expires = timedelta(minutes=expire_minutes)
    
    token = create_access_token(
        subject=str(user["_id"]),
        expires_delta=access_token_expires
    )
    
    # 5. Set Cookie
    # Lưu ý: samesite="lax" cho localhost, secure=False nếu không có HTTPS
    response.set_cookie(
        key="access_token",
        value=token,
        httponly=True,
        max_age=expire_minutes * 60,
        expires=expire_minutes * 60,
        samesite="lax", 
        secure=False # Đặt True nếu chạy HTTPS (Production)
    )

    # 6. Ghi log hoạt động
    from app.services.logger import activity_logger
    user["id"] = str(user["_id"]) # Cast ID
    
    # Lấy IP thật
    ip = request.client.host if request.client else "unknown"

    await activity_logger.log_activity(
        action="LOGIN",
        user=user,
        target=str(user["_id"]),
        details={"ip": ip}, 
        request=request
    )
    
    return success(data={"logged_in": True, "role": user["role"]}, message="Đăng nhập thành công")

@router.post("/logout", response_model=APIResponse[dict])
async def logout(response: Response) -> Any:
    """
    Đăng xuất: Xóa cookie
    """
    response.delete_cookie("access_token")
    return success(data={"logged_out": True}, message="Đăng xuất thành công")
