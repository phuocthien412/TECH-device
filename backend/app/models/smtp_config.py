# app/models/smtp_config.py
# SMTP Configuration Model

from pydantic import BaseModel, EmailStr, Field
from datetime import datetime
from typing import Optional


class SMTPConfigInDB(BaseModel):
    """SMTP Configuration saved in MongoDB"""
    id: Optional[str] = None
    smtp_host: str
    smtp_port: int
    smtp_user: str
    smtp_password_encrypted: str  # Store encrypted password
    from_email: EmailStr
    use_tls: bool = True
    enabled: bool = False
    
    # Audit
    created_at: datetime = Field(default_factory=datetime.now)
    updated_at: datetime = Field(default_factory=datetime.now)
    created_by: Optional[str] = None  # Admin email
    
    class Config:
        arbitrary_types_allowed = True
