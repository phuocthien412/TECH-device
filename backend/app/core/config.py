# app/core/config.py
# Version: 1.3 - Fix Missing Config Field & Indentation

from typing import List
from pydantic_settings import BaseSettings, SettingsConfigDict
from pydantic import model_validator
from functools import lru_cache

class Settings(BaseSettings):
    PROJECT_NAME: str = "Modern Tech Backend"
    PROJECT_VERSION: str = "4.1"
    API_V1_STR: str = "/api/v1"
    
    DEBUG_MODE: bool = False

    # Database
    MONGODB_URL: str
    DB_NAME: str
    
    # Security
    SECRET_KEY: str
    ALGORITHM: str = "HS256"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 15
    ACCESS_TOKEN_REMEMBER_ME_MINUTES: int = 1440
    REFRESH_TOKEN_EXPIRE_DAYS: int = 7
    REFRESH_TOKEN_SHORT_EXPIRE_DAYS: int = 1
    LOGIN_MAX_ATTEMPTS: int = 5
    LOGIN_LOCKOUT_MINUTES: int = 5
    # Đặt True khi deploy sau nginx/Caddy để tin X-Forwarded-For
    TRUSTED_PROXY: bool = False
    
    # CORS
    VITE_BASE_URL: str
    BACKEND_CORS_ORIGINS: List[str] = []

    # --- Maintenance / Lockdown ---
    MAINTENANCE_ALLOW_LOG_DEBOUNCE_SECONDS: int = 300  # Deduplicate ALLOW logs per IP/user (seconds)

    # --- Public Lookup Security ---
    LOOKUP_TOKEN: str = "" 
    LOOKUP_SESSION_TTL_MINUTES: int = 30
    LOOKUP_RATE_LIMIT_MAX: int = 20
    LOOKUP_RATE_LIMIT_WINDOW: int = 60
    LOOKUP_BAN_DURATION: int = 1800 
    LOOKUP_QUERY_MAX_LEN: int = 300
    LOOKUP_MAX_TERMS: int = 20
    LOOKUP_MAX_TERM_LEN: int = 100

    @model_validator(mode='after')
    def set_cors_origins(self):
        # Nếu VITE_BASE_URL chưa có trong list origins thì thêm vào
        if self.VITE_BASE_URL and self.VITE_BASE_URL not in self.BACKEND_CORS_ORIGINS:
            self.BACKEND_CORS_ORIGINS.append(self.VITE_BASE_URL)
        return self

    model_config = SettingsConfigDict(env_file=".env", case_sensitive=True, extra="ignore")

@lru_cache()
def get_settings():
    return Settings()

settings = get_settings()