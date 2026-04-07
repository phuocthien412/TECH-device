import asyncio
import json
from fastapi import APIRouter, Depends, HTTPException, Body, Request
from fastapi.responses import StreamingResponse
from app.core.response import success, APIResponse
from app.core.database import get_database
from app.core.auth import require_permissions
from app.schemas.smtp_config import (
    SMTPConfigUpdate,
    SMTPConfigResponse,
    SMTPTestRequest,
    SMTPTestResponse,
    SMTPEmailHistoryItem,
    ExpiryEmailManualSendRequest,
    ExpiryEmailManualSendResponse,
    SavedEmailRecipientItem,
    SavedEmailRecipientUpsertRequest,
)
from app.services.email_service import EmailService
from app.services.expiry_email_service import run_expiry_email_once_forced, run_expiry_email_once_for_recipients
from app.core.security import encrypt_password, decrypt_password
from typing import Any, Dict
from datetime import datetime

router = APIRouter()


async def _collect_system_stats(db) -> dict:
    """Collect lightweight system stats payload for dashboard usage."""
    user_count = await db["users"].count_documents({})
    device_count = await db["srl_devices"].count_documents({})

    system_stats = {
        "cpu": 0,
        "ram_percent": 0,
        "ram_used": 0,
        "ram_total": 0
    }

    try:
        import psutil
        memory = psutil.virtual_memory()
        system_stats = {
            "cpu": psutil.cpu_percent(interval=None),
            "ram_percent": memory.percent,
            "ram_used": round(memory.used / (1024**3), 2),
            "ram_total": round(memory.total / (1024**3), 2)
        }
    except Exception as e:
        print(f"Error getting system stats: {e}")

    return {
        "users": user_count,
        "devices": device_count,
        "system": system_stats
    }

@router.get("/configs/{key}", response_model=APIResponse[dict])
async def get_system_config(
    key: str,
    current_user = Depends(require_permissions(["configs.manage"]))
) -> Any:
    db = get_database()
    config = await db["system_configs"].find_one({"key": key})
    
    if not config:
        # Return default or empty if not found, or 404?
        # Let's return empty value for now to avoid blocking UI
        return success(data={"key": key, "value": ""}, message="Config not found, returning empty")
        
    return success(data={"key": key, "value": config.get("value", "")}, message="Get config success")

@router.put("/configs/{key}", response_model=APIResponse[dict])
async def update_system_config(
    key: str,
    payload: Dict[str, Any] = Body(...),
    current_user = Depends(require_permissions(["configs.manage"]))
) -> Any:
    db = get_database()
    value = payload.get("value")
    
    db = get_database()
    value = payload.get("value")
    
    if value is None:
        raise HTTPException(status_code=400, detail="Value is required")
        
    await db["system_configs"].update_one(
        {"key": key},
        {"$set": {"key": key, "value": value, "updated_at": datetime.now()}},
        upsert=True
    )
    
    # Activity Log
    from app.services.logger import activity_logger
    await activity_logger.log_activity(
        action="UPDATE_CONFIG",
        user={"id": str(current_user.id) if hasattr(current_user, 'id') else str(current_user.get('_id')), "email": current_user.email if hasattr(current_user, 'email') else current_user.get('email')},
        target=key,
        details={"value": value}
    )
    
    return success(data={"key": key, "value": value}, message="Update config success")

@router.get("/stats", response_model=APIResponse[dict])
async def get_system_stats(
    current_user = Depends(require_permissions(["configs.manage"]))
) -> Any:
    """Get System Stats (CPU, RAM, Users, Devices)"""
    db = get_database()
    stats_payload = await _collect_system_stats(db)
    
    return success(
        data=stats_payload,
        message="Get system stats success"
    )


@router.get("/stats/stream")
async def stream_system_stats(
    request: Request,
    current_user = Depends(require_permissions(["configs.manage"]))
):
    """Stream admin dashboard stats using SSE to replace interval polling."""
    db = get_database()

    async def event_generator():
        last_payload: dict | None = None
        heartbeat_seconds = 0

        yield "retry: 5000\n"
        yield "event: connected\ndata: {}\n\n"

        while True:
            if await request.is_disconnected():
                break

            payload = await _collect_system_stats(db)
            if payload != last_payload:
                last_payload = payload
                yield f"event: stats\ndata: {json.dumps(payload)}\n\n"

            await asyncio.sleep(2)
            heartbeat_seconds += 2
            if heartbeat_seconds >= 15:
                heartbeat_seconds = 0
                yield ": keep-alive\n\n"

    headers = {
        "Cache-Control": "no-cache, no-transform",
        "Connection": "keep-alive",
        "X-Accel-Buffering": "no",
    }

    return StreamingResponse(event_generator(), media_type="text/event-stream", headers=headers)


# --- SMTP Configuration Endpoints ---

@router.get("/smtp-config", response_model=APIResponse[SMTPConfigResponse | None])
async def get_smtp_config(
    current_user = Depends(require_permissions(["smtp.manage"]))
) -> Any:
    """Get current SMTP configuration (password not included)"""
    db = get_database()
    config = await db["smtp_config"].find_one({})
    
    if not config:
        return success(data=None, message="No SMTP configuration found")
    
    # Remove encrypted password from response
    response_data = SMTPConfigResponse(
        mail_provider=config.get('mail_provider', 'gmail'),
        smtp_host=config['smtp_host'],
        smtp_port=config['smtp_port'],
        smtp_user=config['smtp_user'],
        from_email=config['from_email'],
        use_tls=config.get('use_tls', True),
        enabled=config.get('enabled', False),
        created_at=config.get('created_at'),
        updated_at=config.get('updated_at')
    )
    
    return success(data=response_data, message="Get SMTP config success")


@router.put("/smtp-config", response_model=APIResponse[SMTPConfigResponse])
async def update_smtp_config(
    payload: SMTPConfigUpdate,
    current_user = Depends(require_permissions(["smtp.manage"]))
) -> Any:
    """Update SMTP configuration"""
    db = get_database()
    
    try:
        # Encrypt the password before storing
        encrypted_password = encrypt_password(payload.smtp_password)
        
        config_data = {
            "mail_provider": payload.mail_provider,
            "smtp_host": payload.smtp_host,
            "smtp_port": payload.smtp_port,
            "smtp_user": payload.smtp_user,
            "smtp_password_encrypted": encrypted_password,
            "from_email": payload.from_email,
            "use_tls": payload.use_tls,
            "enabled": payload.enabled,
            "updated_at": datetime.now(),
            "created_by": current_user.email if hasattr(current_user, 'email') else current_user.get('email')
        }
        
        # Upsert (update if exists, create if not)
        result = await db["smtp_config"].update_one(
            {},
            {"$set": config_data},
            upsert=True
        )
        
        # Activity Log
        from app.services.logger import activity_logger
        await activity_logger.log_activity(
            action="UPDATE_SMTP_CONFIG",
            user={"id": str(current_user.id) if hasattr(current_user, 'id') else str(current_user.get('_id')), 
                  "email": current_user.email if hasattr(current_user, 'email') else current_user.get('email')},
            target="SMTP Configuration",
            details={"smtp_host": payload.smtp_host, "smtp_user": payload.smtp_user}
        )
        
        response_data = SMTPConfigResponse(
            mail_provider=payload.mail_provider,
            smtp_host=payload.smtp_host,
            smtp_port=payload.smtp_port,
            smtp_user=payload.smtp_user,
            from_email=payload.from_email,
            use_tls=payload.use_tls,
            enabled=payload.enabled
        )
        
        return success(data=response_data, message="SMTP config updated successfully")
    
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Failed to update SMTP config: {str(e)}")


@router.post("/smtp-config/test", response_model=APIResponse[SMTPTestResponse])
async def test_smtp_config(
    payload: SMTPTestRequest,
    current_user = Depends(require_permissions(["smtp.manage"]))
) -> Any:
    """Test SMTP connection with provided credentials"""
    
    try:
        email_service = EmailService(
            mail_provider=payload.mail_provider,
            smtp_host=payload.smtp_host,
            smtp_port=payload.smtp_port,
            smtp_user=payload.smtp_user,
            smtp_password=payload.smtp_password,
            from_email=payload.from_email,
            use_tls=payload.use_tls
        )
        
        success_flag, message = await email_service.test_connection()
        
        test_response = SMTPTestResponse(success=success_flag, message=message)
        
        # Log test attempt
        from app.services.logger import activity_logger
        await activity_logger.log_activity(
            action="TEST_SMTP_CONFIG",
            user={"id": str(current_user.id) if hasattr(current_user, 'id') else str(current_user.get('_id')), 
                  "email": current_user.email if hasattr(current_user, 'email') else current_user.get('email')},
            target="SMTP Configuration",
            details={"success": success_flag, "smtp_host": payload.smtp_host}
        )
        
        return success(data=test_response, message="SMTP test completed")
    
    except Exception as e:
        test_response = SMTPTestResponse(success=False, message=str(e))
        return success(data=test_response, message="SMTP test completed")


@router.post("/expiry-email/run", response_model=APIResponse[dict])
async def run_expiry_email_now(
    current_user = Depends(require_permissions(["expiry.email.manage"]))
) -> Any:
    """Run expiry email digest immediately for manual validation."""
    result = await run_expiry_email_once_forced()
    return success(data=result, message="Expiry email run completed")


@router.post("/expiry-email/send", response_model=APIResponse[ExpiryEmailManualSendResponse])
async def send_expiry_email_to_recipients(
    payload: ExpiryEmailManualSendRequest,
    current_user = Depends(require_permissions(["expiry.email.manage"]))
) -> Any:
    """Send expiry digest immediately to manually provided recipient emails."""
    db = get_database()
    recipients = [str(email).strip().lower() for email in payload.recipients if str(email).strip()]
    if not recipients:
        raise HTTPException(status_code=400, detail="At least one recipient email is required")

    result = await run_expiry_email_once_for_recipients(recipients)
    if not bool(result.get("skipped")) and int(result.get("sent", 0) or 0) > 0:
        now = datetime.utcnow()
        await db["email_recipients"].update_many(
            {"email": {"$in": recipients}},
            {
                "$set": {"last_sent_at": now, "updated_at": now},
                "$inc": {"send_count": 1},
            },
        )
    response_data = ExpiryEmailManualSendResponse(
        success=not bool(result.get("skipped")),
        sent=int(result.get("sent", 0) or 0),
        skipped=bool(result.get("skipped", False)),
        reason=result.get("reason"),
    )
    return success(data=response_data, message="Expiry email send completed")


@router.get("/email-recipients", response_model=APIResponse[list[SavedEmailRecipientItem]])
async def list_saved_email_recipients(
    current_user = Depends(require_permissions(["expiry.email.manage"]))
) -> Any:
    """Get saved email recipients that can be reused for future sends."""
    db = get_database()
    cursor = db["email_recipients"].find({}).sort("updated_at", -1)
    rows = await cursor.to_list(length=500)
    normalized: list[SavedEmailRecipientItem] = []
    for row in rows:
        row["id"] = str(row.get("_id"))
        row.pop("_id", None)
        normalized.append(SavedEmailRecipientItem(**row))
    return success(data=normalized, message="Saved email recipients retrieved")


@router.post("/email-recipients", response_model=APIResponse[SavedEmailRecipientItem])
async def upsert_saved_email_recipient(
    payload: SavedEmailRecipientUpsertRequest,
    current_user = Depends(require_permissions(["expiry.email.manage"]))
) -> Any:
    """Save or update a reusable recipient email."""
    db = get_database()
    now = datetime.utcnow()
    email = str(payload.email).strip().lower()
    existing = await db["email_recipients"].find_one({"email": email})
    created_at = existing.get("created_at") if existing else now
    last_sent_at = existing.get("last_sent_at") if existing else None
    send_count = int(existing.get("send_count", 0)) if existing else 0

    await db["email_recipients"].update_one(
        {"email": email},
        {
            "$set": {
                "email": email,
                "updated_at": now,
                "last_sent_at": last_sent_at,
                "send_count": send_count,
            },
            "$setOnInsert": {"created_at": now},
        },
        upsert=True,
    )

    saved = await db["email_recipients"].find_one({"email": email})
    saved["id"] = str(saved.get("_id"))
    saved.pop("_id", None)
    return success(data=SavedEmailRecipientItem(**saved), message="Saved email recipient upserted")


@router.delete("/email-recipients/{email}", response_model=APIResponse[dict])
async def delete_saved_email_recipient(
    email: str,
    current_user = Depends(require_permissions(["expiry.email.manage"]))
) -> Any:
    """Delete a reusable recipient email."""
    db = get_database()
    normalized_email = email.strip().lower()
    await db["email_recipients"].delete_one({"email": normalized_email})
    return success(data={"email": normalized_email}, message="Saved email recipient deleted")


@router.get("/smtp-email-history", response_model=APIResponse[list[SMTPEmailHistoryItem]])
async def get_smtp_email_history(
    skip: int = 0,
    limit: int = 100,
    current_user = Depends(require_permissions(["expiry.email.manage"]))
) -> Any:
    """Get SMTP email send history for audit and troubleshooting."""
    db = get_database()
    cursor = db["smtp_email_history"].find({}).sort("created_at", -1).skip(skip).limit(limit)
    rows = await cursor.to_list(length=limit)
    normalized: list[SMTPEmailHistoryItem] = []
    for row in rows:
        row["id"] = str(row.get("_id"))
        row.pop("_id", None)
        normalized.append(SMTPEmailHistoryItem(**row))
    return success(data=normalized, message="SMTP email history retrieved")
