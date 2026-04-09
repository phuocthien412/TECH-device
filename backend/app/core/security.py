import re
import time
import asyncio
import uuid
import bcrypt
from datetime import datetime, timedelta, timezone
from typing import Optional, Any, Dict
from collections import defaultdict
from fastapi import Request, HTTPException
from jose import jwt, JWTError
from app.core.config import settings

# --- Public Lookup Security Logic ---

class PublicLookupRateLimiter:
    """Sliding-window rate limit + Ban mechanism for public endpoints."""
    def __init__(self):
        self._buckets: Dict[str, list] = defaultdict(list)    # ip -> [timestamps]
        self._warnings: Dict[str, int] = defaultdict(int)     # ip -> 429 count
        self._banned: Dict[str, float] = {}                   # ip -> ban expiry
        self._lock = asyncio.Lock()

    async def check(self, ip: str) -> None:
        now = time.monotonic()
        async with self._lock:
            # 1. Check if banned
            if ip in self._banned:
                if now < self._banned[ip]:
                    ra = int(self._banned[ip] - now) + 1
                    raise HTTPException(
                        status_code=403,
                        detail=f"IP Banned due to spam. Try again in {ra}s.",
                        headers={"Retry-After": str(ra)},
                    )
                else:
                    del self._banned[ip]

            # 2. Check Window
            bucket = self._buckets[ip]
            self._buckets[ip] = [t for t in bucket if now - t < settings.LOOKUP_RATE_LIMIT_WINDOW]
            
            if len(self._buckets[ip]) >= settings.LOOKUP_RATE_LIMIT_MAX:
                self._warnings[ip] += 1
                if self._warnings[ip] >= 3:
                    self._banned[ip] = now + settings.LOOKUP_BAN_DURATION
                    self._warnings[ip] = 0
                    raise HTTPException(
                        status_code=403,
                        detail=f"Too many attempts. Banned for {settings.LOOKUP_BAN_DURATION//60} mins.",
                    )
                
                oldest = self._buckets[ip][0]
                ra = int(settings.LOOKUP_RATE_LIMIT_WINDOW - (now - oldest)) + 1
                raise HTTPException(
                    status_code=429,
                    detail=f"Please wait {ra}s.",
                    headers={"Retry-After": str(ra)},
                )
            self._buckets[ip].append(now)


class ApiRateLimiter:
    """Lightweight in-memory sliding-window limiter for all API routes."""

    def __init__(self):
        self._buckets: Dict[str, list] = defaultdict(list)
        self._lock = asyncio.Lock()

    async def check(self, ip: str) -> tuple[bool, int]:
        now = time.monotonic()
        window = max(1, int(settings.API_RATE_LIMIT_WINDOW_SECONDS))
        limit = max(1, int(settings.API_RATE_LIMIT_MAX_REQUESTS))

        async with self._lock:
            # Keep only events in active window
            events = [t for t in self._buckets[ip] if now - t < window]
            self._buckets[ip] = events

            if len(events) >= limit:
                retry_after = int(window - (now - events[0])) + 1
                return False, max(1, retry_after)

            events.append(now)
            self._buckets[ip] = events

            # Best-effort cleanup to avoid unbounded memory growth
            if len(self._buckets) > 10000:
                stale_ips = [k for k, v in self._buckets.items() if not v or now - v[-1] >= window]
                for stale_ip in stale_ips:
                    self._buckets.pop(stale_ip, None)

            return True, 0

# Global singleton instance
lookup_limiter = PublicLookupRateLimiter()
api_rate_limiter = ApiRateLimiter()

def get_client_ip(request: Request) -> str:
    """Extract real client IP, respecting reverse-proxy headers."""
    if x_forwarded := request.headers.get("X-Forwarded-For"):
        return x_forwarded.split(",")[0].strip()
    if x_real := request.headers.get("X-Real-IP"):
        return x_real.strip()
    return request.client.host if request.client else "unknown"

_SAFE_QUERY_RE = re.compile(r"^[\w\s\-\./:\(\)\+]+$", re.UNICODE)

def validate_lookup_query(q: Optional[str]) -> Optional[str]:
    """Validate & sanitize search query."""
    if not q: return None
    q = q.strip()
    if len(q) < 2:
        raise HTTPException(status_code=400, detail="Query too short (min 2 chars).")
    if len(q) > settings.LOOKUP_QUERY_MAX_LEN:
        raise HTTPException(status_code=400, detail="Query too long.")
    if not _SAFE_QUERY_RE.match(q):
        raise HTTPException(status_code=400, detail="Invalid characters in query.")
    
    terms = q.split()
    if len(terms) > settings.LOOKUP_MAX_TERMS:
        raise HTTPException(status_code=400, detail="Too many search terms.")
    for t in terms:
        if len(t) > settings.LOOKUP_MAX_TERM_LEN:
            raise HTTPException(status_code=400, detail="Search term too long.")
    return q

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


def decode_jwt_with_rotation(token: str) -> Dict[str, Any]:
    """Decode JWT using current key first, then fallback keys during rotation."""
    last_error: Optional[Exception] = None
    for key in settings.get_jwt_verification_keys():
        try:
            return jwt.decode(token, key, algorithms=[settings.ALGORITHM])
        except JWTError as exc:
            last_error = exc
            continue

    if last_error is not None:
        raise last_error
    raise JWTError("No JWT verification keys configured")


def verify_access_token(token: str) -> Optional[Dict[str, Any]]:
    """Best-effort access-token verification used by maintenance middleware."""
    try:
        payload = decode_jwt_with_rotation(token)
        if payload.get("type") != "access":
            return None
        return payload
    except JWTError:
        return None

# --- SMTP Password Encryption (for storing sensitive data) ---

from cryptography.fernet import Fernet
import base64

def _get_cipher_key() -> bytes:
    """Get encryption key from SMTP_ENCRYPTION_KEY (fallback SECRET_KEY)."""
    source_key = settings.SMTP_ENCRYPTION_KEY or settings.SECRET_KEY
    # Use first 32 chars of source key, then pad to get a deterministic Fernet key
    key_material = source_key[:32].encode() if len(source_key) >= 32 else source_key.encode()
    # Pad to exactly 32 bytes
    key_material = (key_material * 4)[:32]
    # Fernet requires URL-safe base64 encoded 32-byte key
    return base64.urlsafe_b64encode(key_material)

def encrypt_password(plain_password: str) -> str:
    """Encrypt password for storage"""
    try:
        cipher = Fernet(_get_cipher_key())
        encrypted = cipher.encrypt(plain_password.encode())
        return encrypted.decode()
    except Exception as e:
        raise ValueError(f"Failed to encrypt password: {str(e)}")

def decrypt_password(encrypted_password: str) -> str:
    """Decrypt password from storage"""
    try:
        cipher = Fernet(_get_cipher_key())
        decrypted = cipher.decrypt(encrypted_password.encode())
        return decrypted.decode()
    except Exception as e:
        raise ValueError(f"Failed to decrypt password: {str(e)}")