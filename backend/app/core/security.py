# app/core/security.py
# Version: 1.1 - Replace Passlib with Direct Bcrypt (Fix ValueError)

from datetime import datetime, timedelta, timezone
from typing import Optional, Any
import uuid
import bcrypt
from jose import jwt
from app.core.config import settings

# --- BỎ PASSLIB, DÙNG BCRYPT TRỰC TIẾP ---

def verify_password(plain_password: str, hashed_password: str) -> bool:
    """
    Kiểm tra mật khẩu nhập vào có khớp với mật khẩu đã mã hóa không.
    Lưu ý: Bcrypt yêu cầu input là bytes, không phải string.
    """
    # Chuyển đổi string sang bytes trước khi so sánh
    password_byte_enc = plain_password.encode('utf-8')
    hashed_password_byte_enc = hashed_password.encode('utf-8')
    
    return bcrypt.checkpw(password=password_byte_enc, hashed_password=hashed_password_byte_enc)

def get_password_hash(password: str) -> str:
    """
    Mã hóa mật khẩu trước khi lưu xuống DB.
    """
    # 1. Chuyển pass sang bytes
    pwd_bytes = password.encode('utf-8')
    # 2. Tạo salt
    salt = bcrypt.gensalt()
    # 3. Hash password
    hashed_bytes = bcrypt.hashpw(password=pwd_bytes, salt=salt)
    
    # 4. Trả về dạng string để lưu vào MongoDB
    return hashed_bytes.decode('utf-8')

def create_access_token(subject: Any, expires_delta: Optional[timedelta] = None) -> str:
    """Tạo JWT Token (Thẻ bài ra vào cổng)"""
    if expires_delta:
        expire = datetime.now(timezone.utc) + expires_delta
    else:
        expire = datetime.now(timezone.utc) + timedelta(minutes=settings.ACCESS_TOKEN_EXPIRE_MINUTES)
    
    to_encode = {"exp": expire, "sub": str(subject), "type": "access"}
    encoded_jwt = jwt.encode(to_encode, settings.SECRET_KEY, algorithm=settings.ALGORITHM)
    return encoded_jwt

def create_refresh_token(subject: Any, expires_delta: Optional[timedelta] = None) -> str:
    """Tạo Refresh Token (Vé dài hạn để đổi vé ngắn hạn)"""
    if expires_delta:
        expire = datetime.now(timezone.utc) + expires_delta
    else:
        expire = datetime.now(timezone.utc) + timedelta(days=settings.REFRESH_TOKEN_EXPIRE_DAYS)
    
    to_encode = {"exp": expire, "sub": str(subject), "type": "refresh", "jti": str(uuid.uuid4())}
    encoded_jwt = jwt.encode(to_encode, settings.SECRET_KEY, algorithm=settings.ALGORITHM)
    return encoded_jwt