# app/routers/auth.py
from datetime import timedelta, datetime, timezone
from typing import Any
import uuid, base64, random
from fastapi import APIRouter, HTTPException, Response, Request, Cookie
from bson import ObjectId
from app.core.config import settings
from app.core.security import verify_password, get_password_hash, create_access_token, create_refresh_token
from jose import jwt, JWTError
from app.core.response import success, APIResponse
from app.core.database import get_database
from app.models.user import UserInDB
from app.schemas.user import UserCreate, UserLogin

CAPTCHA_THRESHOLD = 3
_CAPTCHA_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'

router = APIRouter()

_COOKIE_BASE = dict(httponly=True, samesite="lax", secure=not settings.DEBUG_MODE)


@router.post("/register", response_model=APIResponse[dict])
async def register(user_in: UserCreate) -> Any:
    db = get_database()
    if await db["users"].find_one({"email": user_in.email}):
        raise HTTPException(status_code=400, detail="Email này đã được sử dụng")
    new_user = UserInDB(
        email=user_in.email,
        hashed_password=get_password_hash(user_in.password),
        full_name=user_in.full_name,
        role="client"
    )
    result = await db["users"].insert_one(new_user.model_dump())
    return success(data={"id": str(result.inserted_id), "email": new_user.email}, message="Đăng ký tài khoản thành công")


@router.get("/captcha", response_model=APIResponse[dict])
async def get_captcha() -> Any:
    from captcha.image import ImageCaptcha
    code = ''.join(random.choices(_CAPTCHA_CHARS, k=5))
    image = ImageCaptcha(width=240, height=70)
    data = image.generate(code)
    b64 = base64.b64encode(data.read()).decode()

    db = get_database()
    captcha_id = str(uuid.uuid4())
    now = datetime.now(timezone.utc)
    await db["captcha_challenges"].insert_one({
        "captcha_id": captcha_id,
        "code": code,
        "expires_at": now + timedelta(minutes=5),
    })
    return success(data={"captcha_id": captcha_id, "image": f"data:image/png;base64,{b64}"})


@router.post("/login", response_model=APIResponse[dict])
async def login(form_data: UserLogin, response: Response, request: Request) -> Any:
    from app.services.logger import activity_logger
    db = get_database()
    now = datetime.now(timezone.utc)

    lockout = await db["login_attempts"].find_one({"email": form_data.email})
    if lockout and lockout.get("locked_until"):
        locked_until = lockout["locked_until"].replace(tzinfo=timezone.utc)
        if now < locked_until:
            wait_time = int((locked_until - now).total_seconds() / 60) + 1
            raise HTTPException(status_code=403, detail=f"Tài khoản đang bị tạm khóa. Vui lòng thử lại sau {wait_time} phút.")

    current_attempts = lockout.get("attempts", 0) if lockout else 0

    # Validate captcha when attempts >= threshold
    if current_attempts >= CAPTCHA_THRESHOLD:
        if not form_data.captcha_id or not form_data.captcha_code:
            raise HTTPException(status_code=400, detail={
                "message": "Vui lòng nhập mã xác minh CAPTCHA", "attempts": current_attempts, "require_captcha": True
            })
        challenge = await db["captcha_challenges"].find_one({"captcha_id": form_data.captcha_id})
        if not challenge:
            raise HTTPException(status_code=400, detail={
                "message": "Mã CAPTCHA đã hết hạn, vui lòng tải lại", "attempts": current_attempts, "require_captcha": True
            })
        await db["captcha_challenges"].delete_one({"captcha_id": form_data.captcha_id})
        if challenge["code"] != form_data.captcha_code.upper():
            raise HTTPException(status_code=400, detail={
                "message": "Mã xác minh không đúng, vui lòng thử lại", "attempts": current_attempts, "require_captcha": True
            })

    user = await db["users"].find_one({"email": form_data.email})

    if not user or not verify_password(form_data.password, user["hashed_password"]):
        if not lockout:
            await db["login_attempts"].insert_one({"email": form_data.email, "attempts": 1, "last_attempt": now})
            new_attempts = 1
        else:
            new_attempts = lockout.get("attempts", 0) + 1
            update_data: dict = {"attempts": new_attempts, "last_attempt": now}
            if new_attempts >= settings.LOGIN_MAX_ATTEMPTS:
                update_data["locked_until"] = now + timedelta(minutes=settings.LOGIN_LOCKOUT_MINUTES)
            await db["login_attempts"].update_one({"email": form_data.email}, {"$set": update_data})

        failed_user_info = {
            "id": str(user["_id"]) if user else "anonymous",
            "email": form_data.email,
            "role": user.get("role", "unknown") if user else "unknown"
        }
        await activity_logger.log_activity(action="LOGIN_FAILED", user=failed_user_info, target=form_data.email,
                                            details={"attempts": new_attempts, "reason": "Incorrect credentials"}, request=request)
        if new_attempts >= settings.LOGIN_MAX_ATTEMPTS:
            await activity_logger.log_activity(action="ACCOUNT_LOCKOUT", user=failed_user_info, target=form_data.email,
                                                details={"attempts": new_attempts, "duration_minutes": settings.LOGIN_LOCKOUT_MINUTES}, request=request)
            raise HTTPException(status_code=403, detail=f"Bạn đã nhập sai quá {settings.LOGIN_MAX_ATTEMPTS} lần. Tài khoản bị tạm khóa {settings.LOGIN_LOCKOUT_MINUTES} phút.")
        raise HTTPException(status_code=400, detail={"message": "Email hoặc mật khẩu không đúng", "attempts": new_attempts})

    if lockout:
        await db["login_attempts"].delete_one({"email": form_data.email})

    if not user.get("is_active", True):
        raise HTTPException(status_code=400, detail="Tài khoản đã bị khóa")

    expire_minutes = settings.ACCESS_TOKEN_REMEMBER_ME_MINUTES if form_data.remember_me else settings.ACCESS_TOKEN_EXPIRE_MINUTES
    refresh_expire_seconds = (
        settings.REFRESH_TOKEN_EXPIRE_DAYS * 86400
        if form_data.remember_me
        else settings.REFRESH_TOKEN_SHORT_EXPIRE_DAYS * 86400
    )

    access_token = create_access_token(subject=str(user["_id"]), expires_delta=timedelta(minutes=expire_minutes))
    refresh_token = create_refresh_token(subject=str(user["_id"]), expires_delta=timedelta(seconds=refresh_expire_seconds))

    response.set_cookie(key="access_token", value=access_token, max_age=expire_minutes * 60, expires=expire_minutes * 60, **_COOKIE_BASE)
    response.set_cookie(key="refresh_token", value=refresh_token, max_age=refresh_expire_seconds, expires=refresh_expire_seconds, **_COOKIE_BASE)

    user["id"] = str(user["_id"])
    await activity_logger.log_activity(action="LOGIN", user=user, target=str(user["_id"]),
                                        details={"ip": request.client.host if request.client else "unknown"}, request=request)

    return success(data={"logged_in": True, "role": user["role"]}, message="Đăng nhập thành công")


@router.post("/refresh", response_model=APIResponse[dict])
async def refresh_token(response: Response, refresh_token: str = Cookie(None)) -> Any:
    if not refresh_token:
        raise HTTPException(status_code=401, detail="Refresh token missing")

    try:
        payload = jwt.decode(refresh_token, settings.SECRET_KEY, algorithms=[settings.ALGORITHM])
        if payload.get("type") != "refresh":
            raise HTTPException(status_code=401, detail="Invalid token type")
        user_id = payload.get("sub")
        jti = payload.get("jti")
        if not user_id:
            raise HTTPException(status_code=401, detail="Invalid token subject")
    except JWTError:
        raise HTTPException(status_code=401, detail="Invalid refresh token")

    db = get_database()

    if jti and await db["revoked_tokens"].find_one({"jti": jti}):
        raise HTTPException(status_code=401, detail="Refresh token has been revoked")

    try:
        user = await db["users"].find_one({"_id": ObjectId(user_id)})
    except Exception:
        raise HTTPException(status_code=401, detail="Invalid user")

    if not user:
        raise HTTPException(status_code=401, detail="User not found")
    if not user.get("is_active", True):
        raise HTTPException(status_code=401, detail="Account is disabled")

    if jti:
        await db["revoked_tokens"].insert_one({"jti": jti, "expires_at": datetime.fromtimestamp(payload["exp"], tz=timezone.utc)})

    remaining_seconds = max(int((datetime.fromtimestamp(payload["exp"], tz=timezone.utc) - datetime.now(timezone.utc)).total_seconds()), 0)

    new_access_token = create_access_token(subject=user_id, expires_delta=timedelta(minutes=settings.ACCESS_TOKEN_EXPIRE_MINUTES))
    new_refresh_token = create_refresh_token(subject=user_id, expires_delta=timedelta(seconds=remaining_seconds))

    response.set_cookie(key="access_token", value=new_access_token,
                        max_age=settings.ACCESS_TOKEN_EXPIRE_MINUTES * 60, expires=settings.ACCESS_TOKEN_EXPIRE_MINUTES * 60, **_COOKIE_BASE)
    response.set_cookie(key="refresh_token", value=new_refresh_token,
                        max_age=remaining_seconds, expires=remaining_seconds, **_COOKIE_BASE)

    return success(data={"refreshed": True}, message="Token refreshed successfully")


@router.post("/logout", response_model=APIResponse[dict])
async def logout(response: Response, refresh_token: str = Cookie(None)) -> Any:
    if refresh_token:
        try:
            payload = jwt.decode(refresh_token, settings.SECRET_KEY, algorithms=[settings.ALGORITHM])
            jti = payload.get("jti")
            if jti:
                db = get_database()
                await db["revoked_tokens"].insert_one({"jti": jti, "expires_at": datetime.fromtimestamp(payload["exp"], tz=timezone.utc)})
        except JWTError:
            pass

    response.delete_cookie("access_token", samesite="lax")
    response.delete_cookie("refresh_token", samesite="lax")
    return success(data={"logged_out": True}, message="Đăng xuất thành công")
