# app/dependencies.py
# Version: 2.0 - Cookie Auth Support

from typing import Annotated, Optional
from fastapi import Depends, HTTPException, status, Request, Cookie
from fastapi.security import OAuth2PasswordBearer
from jose import jwt, JWTError
from pydantic import ValidationError
from bson import ObjectId

from app.core.config import settings
from app.core.database import get_database
from app.models.user import UserInDB, UserRole
from app.schemas.token import TokenPayload

# Fallback cho Swagger UI (nó vẫn gửi Header)
reusable_oauth2 = OAuth2PasswordBearer(
    tokenUrl=f"{settings.API_V1_STR}/auth/login",
    auto_error=False 
)

async def get_token_from_cookie_or_header(
    request: Request,
    token_header: Optional[str] = Depends(reusable_oauth2)
) -> str:
    """
    Ưu tiên lấy Token từ Cookie 'access_token'.
    Nếu không có, thử lấy từ Header Authorization (Swagger).
    """
    token_cookie = request.cookies.get("access_token")
    
    # 1. Check Cookie (Ưu tiên)
    if token_cookie:
        # Cookie thường có dạng "Bearer <token>" hoặc chỉ "<token>" tùy ta set.
        # Ở đây ta sẽ set chỉ là raw token string.
        return token_cookie
    
    # 2. Check Header (Fallback)
    if token_header:
        return token_header
        
    raise HTTPException(
        status_code=status.HTTP_401_UNAUTHORIZED,
        detail="Not authenticated",
    )

async def get_current_user(token: Annotated[str, Depends(get_token_from_cookie_or_header)]) -> UserInDB:
    """
    Kiểm tra Token và trả về User tương ứng.
    """
    try:
        # Giải mã Token
        payload = jwt.decode(
            token, settings.SECRET_KEY, algorithms=[settings.ALGORITHM]
        )
        token_data = TokenPayload(**payload)
    except (JWTError, ValidationError):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Thông tin xác thực không hợp lệ",
        )

    # Chỉ chấp nhận access token — refresh token không được dùng để authenticate
    if token_data.type != "access":
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid token type",
        )
    
    # Tìm User trong DB
    db = get_database()
    try:
        user_id = ObjectId(token_data.sub)
    except Exception:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid token")

    user_doc = await db["users"].find_one({"_id": user_id})

    if not user_doc:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Thông tin xác thực không hợp lệ")

    user_doc['id'] = str(user_doc['_id'])
    user = UserInDB(**user_doc)

    if not user.is_active:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Tài khoản đang bị khóa")
        
    return user

async def get_current_admin(
    current_user: Annotated[UserInDB, Depends(get_current_user)]
) -> UserInDB:
    if current_user.role != UserRole.ADMIN:
        raise HTTPException(status_code=403, detail="Yêu cầu quyền Admin")
    return current_user
