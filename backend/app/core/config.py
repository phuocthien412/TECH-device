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
    # Comma-separated old JWT keys kept temporarily for verification during rotation
    SECRET_KEY_PREVIOUS_KEYS: str = ""
    # Optional dedicated key for SMTP password encryption at rest
    SMTP_ENCRYPTION_KEY: str = ""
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

    # --- Global API Rate Limit ---
    API_RATE_LIMIT_ENABLED: bool = True
    API_RATE_LIMIT_MAX_REQUESTS: int = 300
    API_RATE_LIMIT_WINDOW_SECONDS: int = 60

    # --- Expiring Count Cache ---
    EXPIRING_COUNT_CACHE_TTL_SECONDS: int = 60

    # --- Security Error Spike Alerts ---
    ERROR_SPIKE_ENABLED: bool = True
    ERROR_SPIKE_THRESHOLD_COUNT: int = 10
    ERROR_SPIKE_WINDOW_SECONDS: int = 60
    ERROR_SPIKE_ALERT_COOLDOWN_SECONDS: int = 120
    ERROR_SPIKE_STATUS_CODES: str = "401,403,429,500,502,503,504"

    # --- Public Lookup Security ---
    LOOKUP_SESSION_TTL_MINUTES: int = 30
    LOOKUP_RATE_LIMIT_MAX: int = 20
    LOOKUP_RATE_LIMIT_WINDOW: int = 60
    LOOKUP_BAN_DURATION: int = 1800 
    LOOKUP_QUERY_MAX_LEN: int = 300
    LOOKUP_MAX_TERMS: int = 20
    LOOKUP_MAX_TERM_LEN: int = 100

    # --- Expiry Email Notifications ---
    EXPIRY_EMAIL_ENABLED: bool = False
    EXPIRY_EMAIL_RECIPIENTS: str = ""
    SRL_EMAIL_RECIPIENTS: str = ""
    EXPIRY_EMAIL_DAILY_HOUR: int = 8
    EXPIRY_EMAIL_WEEKLY_DAY: int = 0
    EXPIRY_EMAIL_WEEKLY_HOUR: int = 8
    EXPIRY_EMAIL_MONTHLY_DAY: int = 1
    EXPIRY_EMAIL_MONTHLY_HOUR: int = 8
    EXPIRY_EMAIL_TIMEZONE: str = "Asia/Bangkok"
    EXPIRY_EMAIL_LOOKAHEAD_DAYS: int = 180
    EXPIRY_EMAIL_CORE_THRESHOLD_DAYS: int = 60
    EXPIRY_EMAIL_CORE_KEYWORDS: str = "core switch,firewall,server,core,router,wan"
    EXPIRY_EMAIL_RETRY_DELAY_MINUTES: int = 60
    EXPIRY_EMAIL_BATCH_LIMIT: int = 500
    EXPIRY_EMAIL_DEBOUNCE_SECONDS: int = 72000
    EXPIRY_EMAIL_IMMEDIATE_MILESTONES: bool = True
    EXPIRY_EMAIL_MANUAL_COOLDOWN_SECONDS: int = 3600
    EXPIRY_EMAIL_MANUAL_MAX_RECIPIENTS_PER_REQUEST: int = 50
    EXPIRY_EMAIL_MANUAL_ACTOR_THROTTLE_SECONDS: int = 30
    SRL_EXPORT_DEPARTMENT_CODE: str = "TEC"
    SRL_EXPORT_DOC_TYPE_CODE: str = "DOC"
    SRL_EXPORT_SPECIFIC_NAME: str = "ThietBiSRL"
    SRL_EXPORT_BASE_VERSION: str = "0.1"

    @model_validator(mode='after')
    def set_cors_origins(self):
        # Nếu VITE_BASE_URL chưa có trong list origins thì thêm vào
        if self.VITE_BASE_URL and self.VITE_BASE_URL not in self.BACKEND_CORS_ORIGINS:
            self.BACKEND_CORS_ORIGINS.append(self.VITE_BASE_URL)
        return self

    def get_expiry_email_recipients(self) -> list[str]:
        return [item.strip() for item in self.EXPIRY_EMAIL_RECIPIENTS.split(",") if item.strip()]

    def get_srl_email_recipients(self) -> list[str]:
        return [item.strip() for item in self.SRL_EMAIL_RECIPIENTS.split(",") if item.strip()]

    def get_expiry_email_core_keywords(self) -> list[str]:
        return [item.strip().lower() for item in self.EXPIRY_EMAIL_CORE_KEYWORDS.split(",") if item.strip()]

    def get_jwt_verification_keys(self) -> list[str]:
        keys: list[str] = []
        if self.SECRET_KEY:
            keys.append(self.SECRET_KEY)

        for item in self.SECRET_KEY_PREVIOUS_KEYS.split(","):
            key = item.strip()
            if key and key not in keys:
                keys.append(key)

        return keys

    def get_error_spike_status_codes(self) -> set[int]:
        codes: set[int] = set()
        for item in self.ERROR_SPIKE_STATUS_CODES.split(","):
            value = item.strip()
            if not value:
                continue
            try:
                codes.add(int(value))
            except ValueError:
                continue
        return codes

    model_config = SettingsConfigDict(env_file=".env", case_sensitive=True, extra="ignore")

@lru_cache()
def get_settings():
    return Settings()

settings = get_settings()