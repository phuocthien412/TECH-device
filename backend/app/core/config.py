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
    
    DEBUG_MODE: bool = True 

    # Database
    MONGODB_URL: str
    DB_NAME: str
    
    # Security
    SECRET_KEY: str
    ALGORITHM: str = "HS256"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 30
    
    # CORS
    VITE_BASE_URL: str = "http://localhost:5174"
    BACKEND_CORS_ORIGINS: List[str] = []

    @model_validator(mode='after')
    def set_cors_origins(self):
        self.BACKEND_CORS_ORIGINS = [self.VITE_BASE_URL]
        return self

    model_config = SettingsConfigDict(env_file=".env", case_sensitive=True, extra="ignore")

@lru_cache()
def get_settings():
    return Settings()

settings = get_settings()