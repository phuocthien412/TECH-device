# app/schemas/smtp_config.py
# SMTP Configuration Schemas

from pydantic import BaseModel, EmailStr, Field
from typing import Optional
from typing import Literal
from datetime import datetime


class SMTPConfigUpdate(BaseModel):
    """Request schema for updating SMTP config"""
    mail_provider: Literal["gmail", "outlookmail"] = "gmail"
    smtp_host: str = Field(..., min_length=1)
    smtp_port: int = Field(..., ge=1, le=65535)
    smtp_user: str = Field(..., min_length=1)
    smtp_password: str = Field(..., min_length=1)  # Plain password from frontend
    from_email: EmailStr
    use_tls: bool = True


class SMTPStatusUpdate(BaseModel):
    enabled: bool


class SMTPConfigResponse(BaseModel):
    """Response schema - password is NOT included"""
    mail_provider: Literal["gmail", "outlookmail"] = "gmail"
    smtp_host: str
    smtp_port: int
    smtp_user: str
    from_email: EmailStr
    use_tls: bool
    enabled: bool
    created_at: Optional[datetime] = None
    updated_at: Optional[datetime] = None


class SMTPTestRequest(BaseModel):
    """Request schema for testing SMTP connection"""
    mail_provider: Literal["gmail", "outlookmail"] = "gmail"
    smtp_host: str
    smtp_port: int
    smtp_user: str
    smtp_password: str
    from_email: EmailStr
    use_tls: bool = True


class SMTPTestResponse(BaseModel):
    """Response schema for SMTP test"""
    success: bool
    message: str


class SMTPEmailHistoryItem(BaseModel):
    id: Optional[str] = None
    mail_provider: Optional[str] = None
    smtp_user: Optional[str] = None
    from_email: Optional[EmailStr] = None
    to_emails: list[str] = Field(default_factory=list)
    subject: str
    status: Literal["sent", "failed"]
    error: Optional[str] = None
    context: dict = Field(default_factory=dict)
    created_at: Optional[datetime] = None


class ExpiryEmailManualSendRequest(BaseModel):
    recipients: list[EmailStr] = Field(default_factory=list)
    send_type: Literal["expiry", "srl"] = "expiry"


class ExpiryEmailManualSendResponse(BaseModel):
    success: bool
    sent: int = 0
    skipped: bool = False
    reason: Optional[str] = None
    attempted: int = 0
    accepted_recipients: list[str] = Field(default_factory=list)
    blocked_recipients: list[str] = Field(default_factory=list)
    blocked_cooldown_seconds: dict[str, int] = Field(default_factory=dict)


class SavedEmailRecipientItem(BaseModel):
    id: Optional[str] = None
    email: EmailStr
    recipient_group: Literal["expiry", "srl"] = "expiry"
    created_at: Optional[datetime] = None
    updated_at: Optional[datetime] = None
    last_sent_at: Optional[datetime] = None
    send_count: int = 0
    can_send_now: bool = True
    cooldown_remaining_seconds: int = 0


class SavedEmailRecipientUpsertRequest(BaseModel):
    email: EmailStr
    recipient_group: Literal["expiry", "srl"] = "expiry"
