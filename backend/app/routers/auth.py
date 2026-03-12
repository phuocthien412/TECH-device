# app/routers/auth.py
# Version: 2.0 - Cookie Auth

from datetime import timedelta, datetime, timezone
from typing import Any, Optional
from fastapi import APIRouter, HTTPException, status, Response, Request, Cookie
from app.core.config import settings
from app.core.security import verify_password, get_password_hash, create_access_token, create_refresh_token
from jose import jwt, JWTError
from app.core.response import success, APIResponse, fail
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
    Đăng nhập và Set HttpOnly Cookie (Access & Refresh)
    """
    db = get_database()
    
    # 1.1 Check lockout
    now = datetime.now(timezone.utc)
    lockout = await db["login_attempts"].find_one({"email": form_data.email})
    
    if lockout and lockout.get("locked_until"):
        locked_until = lockout["locked_until"].replace(tzinfo=timezone.utc)
        if now < locked_until:
            wait_time = int((locked_until - now).total_seconds() / 60) + 1
            raise HTTPException(
                status_code=403, 
                detail=f"Tài khoản đang bị tạm khóa. Vui lòng thử lại sau {wait_time} phút."
            )

    # 1.2 Identify user (We do this after lockout check to avoid leaking account existence if locked)
    user = await db["users"].find_one({"email": form_data.email})

    # 2. Check pass
    from app.services.logger import activity_logger

    if not user or not verify_password(form_data.password, user["hashed_password"]):
        # Increment failed attempts
        if not lockout:
            await db["login_attempts"].insert_one({
                "email": form_data.email,
                "attempts": 1,
                "last_attempt": now
            })
            new_attempts = 1
        else:
            new_attempts = lockout.get("attempts", 0) + 1
            update_data: dict = {
                "attempts": new_attempts,
                "last_attempt": now
            }
            if new_attempts >= 5:
                update_data["locked_until"] = now + timedelta(minutes=5)
            
            await db["login_attempts"].update_one(
                {"email": form_data.email},
                {"$set": update_data}
            )

        # Log failed attempt
        failed_user_info = {
            "id": str(user["_id"]) if user else "anonymous",
            "email": form_data.email,
            "role": user.get("role", "unknown") if user else "unknown"
        }
        await activity_logger.log_activity(
            action="LOGIN_FAILED",
            user=failed_user_info,
            target=form_data.email,
            details={"attempts": new_attempts, "reason": "Incorrect credentials"},
            request=request
        )

        if new_attempts >= 5:
            # Log lockout event
            await activity_logger.log_activity(
                action="ACCOUNT_LOCKOUT",
                user=failed_user_info,
                target=form_data.email,
                details={"attempts": new_attempts, "duration_minutes": 5},
                request=request
            )
            raise HTTPException(
                status_code=403, 
                detail="Bạn đã nhập sai quá 5 lần. Tài khoản bị tạm khóa 5 phút."
            )

        raise HTTPException(status_code=400, detail="Email hoặc mật khẩu không đúng")
        
    # 2.1 Reset failed attempts on success
    if lockout:
        await db["login_attempts"].delete_one({"email": form_data.email})

    # 3. Check active
    if not user.get("is_active", True):
        raise HTTPException(status_code=400, detail="Tài khoản đã bị khóa")

    # 4. Tạo token
    # Access Token: Ngắn hạn
    # Giảm từ 30 ngày (43200) xuống 1 ngày (1440)
    expire_minutes = 1440 if form_data.remember_me else settings.ACCESS_TOKEN_EXPIRE_MINUTES
    access_token_expires = timedelta(minutes=expire_minutes)
    
    access_token = create_access_token(
        subject=str(user["_id"]),
        expires_delta=access_token_expires
    )
    
    # Refresh Token: Dài hạn (7 ngày mặc định)
    refresh_token = create_refresh_token(subject=str(user["_id"]))
    
    # 5. Set Cookie
    # Access Token Cookie
    response.set_cookie(
        key="access_token",
        value=access_token,
        httponly=True,
        max_age=expire_minutes * 60,
        expires=expire_minutes * 60,
        samesite="lax", 
        secure=False # Đặt True nếu chạy HTTPS (Production)
    )

    # Refresh Token Cookie
    refresh_expire_seconds = settings.REFRESH_TOKEN_EXPIRE_DAYS * 24 * 60 * 60
    response.set_cookie(
        key="refresh_token",
        value=refresh_token,
        httponly=True,
        max_age=refresh_expire_seconds,
        expires=refresh_expire_seconds,
        samesite="lax",
        secure=False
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

@router.post("/refresh", response_model=APIResponse[dict])
async def refresh_token(
    response: Response,
    refresh_token: str = Cookie(None)
) -> Any:
    """
    Cấp lại Access Token mới từ Refresh Token
    """
    if not refresh_token:
        raise HTTPException(status_code=401, detail="Refresh token missing")
        
    try:
        payload = jwt.decode(refresh_token, settings.SECRET_KEY, algorithms=[settings.ALGORITHM])
        if payload.get("type") != "refresh":
             raise HTTPException(status_code=401, detail="Invalid token type")
        user_id = payload.get("sub")
        if not user_id:
            raise HTTPException(status_code=401, detail="Invalid token subject")
            
    except JWTError:
        raise HTTPException(status_code=401, detail="Invalid refresh token")
        
    # Tạo Access Token mới
    access_token_expires = timedelta(minutes=settings.ACCESS_TOKEN_EXPIRE_MINUTES)
    new_access_token = create_access_token(
        subject=user_id,
        expires_delta=access_token_expires
    )
    
    # Set Cookie mới
    response.set_cookie(
        key="access_token",
        value=new_access_token,
        httponly=True,
        max_age=settings.ACCESS_TOKEN_EXPIRE_MINUTES * 60,
        expires=settings.ACCESS_TOKEN_EXPIRE_MINUTES * 60,
        samesite="lax", 
        secure=False
    )
    
    return success(data={"refreshed": True}, message="Token refreshed successfully")

@router.post("/logout", response_model=APIResponse[dict])
async def logout(response: Response) -> Any:
    """
    Đăng xuất: Xóa cookie
    """
    response.delete_cookie("access_token")
    response.delete_cookie("refresh_token")
    return success(data={"logged_out": True}, message="Đăng xuất thành công")
