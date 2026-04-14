import asyncio
import json
from fastapi import APIRouter, Depends, HTTPException, Body, Request
from fastapi.responses import StreamingResponse
from app.core.response import success, APIResponse
from app.core.database import get_database
from app.core.auth import require_permissions
from app.schemas.smtp_config import (
    SMTPConfigUpdate,
    SMTPStatusUpdate,
    SMTPConfigResponse,
    SMTPTestRequest,
    SMTPTestResponse,
    SMTPEmailHistoryItem,
    ExpiryEmailManualSendRequest,
    ExpiryEmailManualSendResponse,
    SavedEmailRecipientItem,
    SavedEmailRecipientUpsertRequest,
)
from app.services.email_service import EmailService, get_email_service
from app.services.expiry_email_service import (
    get_expiry_milestone_preview,
    run_expiry_email_once,
    run_expiry_email_once_forced_window,
    run_expiry_email_once_for_recipients,
    run_srl_export_once_for_recipients,
)
from app.services.notification_service import create_notification
from app.models.notification import NotificationAction, NotificationModule, NotificationType
from app.core.security import encrypt_password, decrypt_password
from app.core.config import settings
from typing import Any, Dict
from typing import Literal
from datetime import datetime

router = APIRouter()


def _normalize_recipient_group(group: str) -> Literal["expiry", "srl"]:
    return "srl" if str(group).strip().lower() == "srl" else "expiry"


def _extract_user_identity(current_user: Any) -> tuple[str, str]:
    user_id = ""
    user_email = ""
    if hasattr(current_user, "id"):
        user_id = str(getattr(current_user, "id", "") or "")
        user_email = str(getattr(current_user, "email", "") or "")
    elif isinstance(current_user, dict):
        user_id = str(current_user.get("_id") or current_user.get("id") or "")
        user_email = str(current_user.get("email") or "")
    return user_id, user_email


def _extract_client_ip(request: Request) -> str:
    forwarded_for = request.headers.get("X-Forwarded-For")
    if forwarded_for:
        first_hop = forwarded_for.split(",")[0].strip()
        if first_hop:
            return first_hop
    if request.client and request.client.host:
        return request.client.host
    return "unknown"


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

@router.post("/configs/bulk", response_model=APIResponse[dict])
async def get_bulk_system_configs(
    keys: list[str] = Body(...),
    current_user = Depends(require_permissions(["configs.notifications.manage"]))
) -> Any:
    from app.services.system_config_service import system_config_service
    vals = await system_config_service.get_configs(keys)
    return success(data=vals, message="Get bulk configs success")

@router.put("/configs/bulk", response_model=APIResponse[dict])
async def update_bulk_system_configs(
    payload: Dict[str, Any] = Body(...),
    current_user = Depends(require_permissions(["configs.notifications.manage"]))
) -> Any:
    from app.services.system_config_service import system_config_service
    user_email = current_user.email if hasattr(current_user, 'email') else current_user.get('email')
    
    await system_config_service.update_configs(payload, user_email=user_email)
    
    # Activity Log
    from app.services.logger import activity_logger
    await activity_logger.log_activity(
        action="UPDATE_CONFIG_BULK",
        user={"id": str(current_user.id) if hasattr(current_user, 'id') else str(current_user.get('_id')), "email": user_email},
        target="Bulk Configs",
        details=payload
    )
    
    return success(data=payload, message="Update bulk configs success")

@router.get("/configs/{key}", response_model=APIResponse[dict])
async def get_system_config(
    key: str,
    current_user = Depends(require_permissions(["configs.notifications.manage"]))
) -> Any:
    db = get_database()
    config = await db["system_configs"].find_one({"key": key})
    
    if not config:
        fallback_value = getattr(settings, key, "")
        if isinstance(fallback_value, list):
            fallback_value = ",".join(str(item) for item in fallback_value)
        return success(
            data={"key": key, "value": fallback_value},
            message="Config not found in DB, returning settings fallback",
        )
        
    return success(data={"key": key, "value": config.get("value", "")}, message="Get config success")

@router.put("/configs/{key}", response_model=APIResponse[dict])
async def update_system_config(
    key: str,
    payload: Dict[str, Any] = Body(...),
    current_user = Depends(require_permissions(["configs.notifications.manage"]))
) -> Any:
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
        existing_config = await db["smtp_config"].find_one({})
        enabled_state = bool((existing_config or {}).get("enabled", False))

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
            enabled=enabled_state
        )
        
        return success(data=response_data, message="SMTP config updated successfully")
    
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Failed to update SMTP config: {str(e)}")


@router.put("/smtp-config/status", response_model=APIResponse[SMTPConfigResponse])
async def update_smtp_status(
    payload: SMTPStatusUpdate,
    current_user = Depends(require_permissions(["smtp.manage"]))
) -> Any:
    """Update only SMTP enabled/disabled status."""
    db = get_database()

    config = await db["smtp_config"].find_one({})
    if not config:
        raise HTTPException(status_code=400, detail="SMTP configuration is required before changing status")

    now = datetime.now()
    await db["smtp_config"].update_one(
        {},
        {
            "$set": {
                "enabled": payload.enabled,
                "updated_at": now,
                "updated_by": current_user.email if hasattr(current_user, 'email') else current_user.get('email')
            }
        },
        upsert=False
    )

    from app.services.logger import activity_logger
    await activity_logger.log_activity(
        action="UPDATE_SMTP_STATUS",
        user={
            "id": str(current_user.id) if hasattr(current_user, 'id') else str(current_user.get('_id')),
            "email": current_user.email if hasattr(current_user, 'email') else current_user.get('email')
        },
        target="SMTP Configuration",
        details={"enabled": payload.enabled}
    )

    updated = await db["smtp_config"].find_one({})
    response_data = SMTPConfigResponse(
        mail_provider=updated.get('mail_provider', 'gmail'),
        smtp_host=updated['smtp_host'],
        smtp_port=updated['smtp_port'],
        smtp_user=updated['smtp_user'],
        from_email=updated['from_email'],
        use_tls=updated.get('use_tls', True),
        enabled=updated.get('enabled', False),
        created_at=updated.get('created_at'),
        updated_at=updated.get('updated_at')
    )

    return success(data=response_data, message="SMTP status updated successfully")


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
    force: bool = True,
    window: Literal["all", "daily", "weekly", "monthly"] = "all",
    current_user = Depends(require_permissions(["configs.notifications.test"]))
) -> Any:
    """Run expiry email digest immediately for manual validation."""
    result = await run_expiry_email_once_forced_window(window) if force else await run_expiry_email_once()
    return success(data=result, message="Expiry email run completed")


@router.get("/expiry-email/milestones-preview", response_model=APIResponse[dict])
async def get_expiry_email_milestones_preview(
    limit: int = 3,
    current_user = Depends(require_permissions(["configs.notifications.test"]))
) -> Any:
    """Preview current milestone distribution (180/90/30/7/0) with sample devices."""
    safe_limit = max(1, min(int(limit or 3), 10))
    payload = await get_expiry_milestone_preview(sample_limit=safe_limit)
    return success(data=payload, message="Expiry email milestone preview retrieved")


@router.post("/expiry-email/send", response_model=APIResponse[ExpiryEmailManualSendResponse])
async def send_expiry_email_to_recipients(
    payload: ExpiryEmailManualSendRequest,
    request: Request,
    current_user = Depends(require_permissions(["expiry.email.manage"]))
) -> Any:
    """Send manual email for expiry digest or SRL export to provided recipients."""
    db = get_database()
    recipients = [str(email).strip().lower() for email in payload.recipients if str(email).strip()]
    recipients = list(dict.fromkeys(recipients))
    if not recipients:
        raise HTTPException(status_code=400, detail="At least one recipient email is required")
    if len(recipients) > settings.EXPIRY_EMAIL_MANUAL_MAX_RECIPIENTS_PER_REQUEST:
        raise HTTPException(
            status_code=400,
            detail=(
                "Maximum "
                f"{settings.EXPIRY_EMAIL_MANUAL_MAX_RECIPIENTS_PER_REQUEST} recipients per request"
            ),
        )

    recipient_group = _normalize_recipient_group(payload.send_type)

    email_service = await get_email_service(db)
    if not email_service:
        return success(
            data=ExpiryEmailManualSendResponse(
                success=False,
                sent=0,
                skipped=True,
                reason="smtp_disabled",
                attempted=len(recipients),
                accepted_recipients=[],
                blocked_recipients=[],
                blocked_cooldown_seconds={},
            ),
            message="Expiry email send completed",
        )

    now = datetime.utcnow()
    user_id, user_email = _extract_user_identity(current_user)
    client_ip = _extract_client_ip(request)

    actor_scope = user_id or user_email or client_ip
    throttle_key = f"{recipient_group}:{actor_scope}".lower()
    throttle_row = await db["email_manual_send_throttle"].find_one({"key": throttle_key})
    if throttle_row and isinstance(throttle_row.get("last_sent_at"), datetime):
        elapsed_seconds = int((now - throttle_row["last_sent_at"]).total_seconds())
        if elapsed_seconds < settings.EXPIRY_EMAIL_MANUAL_ACTOR_THROTTLE_SECONDS:
            remaining = max(0, settings.EXPIRY_EMAIL_MANUAL_ACTOR_THROTTLE_SECONDS - elapsed_seconds)
            from app.services.logger import activity_logger
            await activity_logger.log_activity(
                action="MANUAL_EMAIL_SEND_RATE_LIMITED",
                user={"id": user_id or "", "email": user_email or ""},
                target="Manual Expiry Email Send",
                details={
                    "recipient_group": recipient_group,
                    "actor_scope": actor_scope,
                    "client_ip": client_ip,
                    "remaining_seconds": remaining,
                    "attempted_recipients": len(recipients),
                },
            )
            raise HTTPException(
                status_code=429,
                detail=f"Manual send rate limited. Try again in {remaining}s",
            )

    base_query: Dict[str, Any]
    if recipient_group == "expiry":
        base_query = {
            "$or": [
                {"recipient_group": "expiry"},
                {"recipient_group": {"$exists": False}},
            ]
        }
    else:
        base_query = {"recipient_group": recipient_group}

    saved_rows = await db["email_recipients"].find(
        {
            **base_query,
            "email": {"$in": recipients},
        },
        {"email": 1, "last_sent_at": 1},
    ).to_list(length=1000)

    saved_email_set = {str(row.get("email") or "").strip().lower() for row in saved_rows}
    unknown_recipients = [email for email in recipients if email not in saved_email_set]
    if unknown_recipients:
        raise HTTPException(
            status_code=400,
            detail=f"Recipients must exist in saved list: {', '.join(unknown_recipients)}",
        )

    row_by_email = {str(row.get("email") or "").strip().lower(): row for row in saved_rows}
    allowed_recipients: list[str] = []
    blocked_recipients: list[str] = []
    blocked_cooldown_seconds: dict[str, int] = {}

    for email in recipients:
        row = row_by_email.get(email)
        last_sent_at = row.get("last_sent_at") if row else None
        if not isinstance(last_sent_at, datetime):
            allowed_recipients.append(email)
            continue
        elapsed_seconds = int((now - last_sent_at).total_seconds())
        remaining = max(0, settings.EXPIRY_EMAIL_MANUAL_COOLDOWN_SECONDS - elapsed_seconds)
        if remaining > 0:
            blocked_recipients.append(email)
            blocked_cooldown_seconds[email] = remaining
        else:
            allowed_recipients.append(email)

    if not allowed_recipients:
        await create_notification(
            type=NotificationType.WARNING,
            action=NotificationAction.STATUS_CHANGE,
            module=NotificationModule.SYSTEM,
            title="Manual email bị giới hạn theo thời gian",
            message=(
                f"{recipient_group.upper()} manual send bị chặn do cooldown "
                f"{settings.EXPIRY_EMAIL_MANUAL_COOLDOWN_SECONDS}s. "
                f"Blocked: {', '.join(blocked_recipients)}"
            ),
            user_id=user_id or None,
            metadata={
                "translation_key": "admin.notifications.email.manual_send_blocked",
                "translation_params": {
                    "group": recipient_group.upper(),
                    "blocked": len(blocked_recipients),
                },
                "title_translation_key": "admin.notifications.email.manual_send_blocked_title",
                "title_translation_params": {"group": recipient_group.upper()},
                "recipient_group": recipient_group,
                "blocked_recipients": blocked_recipients,
                "actor": user_email,
            },
        )
        return success(
            data=ExpiryEmailManualSendResponse(
                success=False,
                sent=0,
                skipped=True,
                reason="cooldown_active",
                attempted=len(recipients),
                accepted_recipients=[],
                blocked_recipients=blocked_recipients,
                blocked_cooldown_seconds=blocked_cooldown_seconds,
            ),
            message="Expiry email send completed",
        )

    if recipient_group == "srl":
        result = await run_srl_export_once_for_recipients(allowed_recipients)
    else:
        result = await run_expiry_email_once_for_recipients(allowed_recipients)

    # Only update last_sent_at for recipients that actually received the email.
    # result.accepted_recipients contains only those successfully sent (not debounce-skipped).
    actually_sent: list[str] = [
        str(e).strip().lower()
        for e in (result.get("accepted_recipients") or [])
        if str(e).strip()
    ]
    if not actually_sent:
        # Fallback: if service didn't return accepted list, use allowed when sent > 0
        if not bool(result.get("skipped")) and int(result.get("sent", 0) or 0) > 0:
            actually_sent = allowed_recipients

    if actually_sent:
        update_query: Dict[str, Any]
        if recipient_group == "expiry":
            update_query = {
                "email": {"$in": actually_sent},
                "$or": [
                    {"recipient_group": "expiry"},
                    {"recipient_group": {"$exists": False}},
                ],
            }
        else:
            update_query = {"email": {"$in": actually_sent}, "recipient_group": recipient_group}
        await db["email_recipients"].update_many(
            update_query,
            {
                "$set": {
                    "last_sent_at": now,
                    "updated_at": now,
                    "recipient_group": recipient_group,
                },
                "$inc": {"send_count": 1},
            },
        )

    await create_notification(
        type=NotificationType.SUCCESS if int(result.get("sent", 0) or 0) > 0 else NotificationType.INFO,
        action=NotificationAction.STATUS_CHANGE,
        module=NotificationModule.SYSTEM,
        title="Manual email đã thực thi",
        message=(
            f"{recipient_group.upper()} send: sent={int(result.get('sent', 0) or 0)}, "
            f"allowed={len(allowed_recipients)}, blocked={len(blocked_recipients)}"
        ),
        user_id=user_id or None,
        metadata={
            "translation_key": "admin.notifications.email.manual_send_done",
            "translation_params": {
                "group": recipient_group.upper(),
                "sent": int(result.get("sent", 0) or 0),
                "allowed": len(allowed_recipients),
                "blocked": len(blocked_recipients),
            },
            "title_translation_key": "admin.notifications.email.manual_send_done_title",
            "title_translation_params": {"group": recipient_group.upper()},
            "recipient_group": recipient_group,
            "sent": int(result.get("sent", 0) or 0),
            "allowed_recipients": allowed_recipients,
            "blocked_recipients": blocked_recipients,
            "actor": user_email,
        },
    )

    response_data = ExpiryEmailManualSendResponse(
        success=not bool(result.get("skipped")),
        sent=int(result.get("sent", 0) or 0),
        skipped=bool(result.get("skipped", False)),
        reason=result.get("reason"),
        attempted=len(recipients),
        accepted_recipients=allowed_recipients,
        blocked_recipients=blocked_recipients,
        blocked_cooldown_seconds=blocked_cooldown_seconds,
    )

    await db["email_manual_send_throttle"].update_one(
        {"key": throttle_key},
        {
            "$set": {
                "key": throttle_key,
                "recipient_group": recipient_group,
                "actor_scope": actor_scope,
                "client_ip": client_ip,
                "last_sent_at": now,
                "updated_at": now,
            },
            "$setOnInsert": {"created_at": now},
        },
        upsert=True,
    )

    return success(data=response_data, message="Expiry email send completed")


@router.get("/email-recipients", response_model=APIResponse[list[SavedEmailRecipientItem]])
async def list_saved_email_recipients(
    group: str = "expiry",
    current_user = Depends(require_permissions(["expiry.email.manage"]))
) -> Any:
    """Get saved email recipients that can be reused for future sends."""
    db = get_database()
    recipient_group = _normalize_recipient_group(group)
    query: Dict[str, Any]
    if recipient_group == "expiry":
        query = {
            "$or": [
                {"recipient_group": "expiry"},
                {"recipient_group": {"$exists": False}},
            ]
        }
    else:
        query = {"recipient_group": recipient_group}
    cursor = db["email_recipients"].find(query).sort("updated_at", -1)
    rows = await cursor.to_list(length=500)
    normalized: list[SavedEmailRecipientItem] = []
    now = datetime.utcnow()
    for row in rows:
        row["id"] = str(row.get("_id"))
        row.pop("_id", None)
        last_sent_at = row.get("last_sent_at")
        cooldown_remaining_seconds = 0
        if isinstance(last_sent_at, datetime):
            elapsed_seconds = int((now - last_sent_at).total_seconds())
            cooldown_remaining_seconds = max(0, settings.EXPIRY_EMAIL_MANUAL_COOLDOWN_SECONDS - elapsed_seconds)
        row["cooldown_remaining_seconds"] = cooldown_remaining_seconds
        row["can_send_now"] = cooldown_remaining_seconds == 0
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
    recipient_group = _normalize_recipient_group(payload.recipient_group)
    if recipient_group == "expiry":
        existing_query = {
            "email": email,
            "$or": [
                {"recipient_group": "expiry"},
                {"recipient_group": {"$exists": False}},
            ],
        }
    else:
        existing_query = {"email": email, "recipient_group": recipient_group}
    existing = await db["email_recipients"].find_one(existing_query)
    created_at = existing.get("created_at") if existing else now
    last_sent_at = existing.get("last_sent_at") if existing else None
    send_count = int(existing.get("send_count", 0)) if existing else 0

    await db["email_recipients"].update_one(
        existing_query,
        {
            "$set": {
                "email": email,
                "recipient_group": recipient_group,
                "updated_at": now,
                "last_sent_at": last_sent_at,
                "send_count": send_count,
            },
            "$setOnInsert": {"created_at": now},
        },
        upsert=True,
    )

    user_id, user_email = _extract_user_identity(current_user)
    await create_notification(
        type=NotificationType.SUCCESS,
        action=NotificationAction.UPDATE if existing else NotificationAction.CREATE,
        module=NotificationModule.SYSTEM,
        title="Recipient đã được lưu",
        message=f"{recipient_group.upper()} recipient: {email}",
        user_id=user_id or None,
        target_name=email,
        metadata={
            "translation_key": "admin.notifications.email.recipient_saved",
            "translation_params": {
                "group": recipient_group.upper(),
                "email": email,
            },
            "title_translation_key": "admin.notifications.email.recipient_saved_title",
            "title_translation_params": {"group": recipient_group.upper()},
            "recipient_group": recipient_group,
            "email": email,
            "actor": user_email,
        },
    )

    saved = await db["email_recipients"].find_one({"email": email, "recipient_group": recipient_group})
    saved["id"] = str(saved.get("_id"))
    saved.pop("_id", None)
    last_sent_at = saved.get("last_sent_at")
    cooldown_remaining_seconds = 0
    if isinstance(last_sent_at, datetime):
        elapsed_seconds = int((datetime.utcnow() - last_sent_at).total_seconds())
        cooldown_remaining_seconds = max(0, settings.EXPIRY_EMAIL_MANUAL_COOLDOWN_SECONDS - elapsed_seconds)
    saved["cooldown_remaining_seconds"] = cooldown_remaining_seconds
    saved["can_send_now"] = cooldown_remaining_seconds == 0
    return success(data=SavedEmailRecipientItem(**saved), message="Saved email recipient upserted")


@router.delete("/email-recipients/{email}", response_model=APIResponse[dict])
async def delete_saved_email_recipient(
    email: str,
    group: str = "expiry",
    current_user = Depends(require_permissions(["expiry.email.manage"]))
) -> Any:
    """Delete a reusable recipient email."""
    db = get_database()
    normalized_email = email.strip().lower()
    recipient_group = _normalize_recipient_group(group)
    deleted_count = 0
    if recipient_group == "expiry":
        result = await db["email_recipients"].delete_one(
            {
                "email": normalized_email,
                "$or": [
                    {"recipient_group": "expiry"},
                    {"recipient_group": {"$exists": False}},
                ],
            }
        )
        deleted_count = result.deleted_count
    else:
        result = await db["email_recipients"].delete_one({"email": normalized_email, "recipient_group": recipient_group})
        deleted_count = result.deleted_count

    if deleted_count > 0:
        user_id, user_email = _extract_user_identity(current_user)
        await create_notification(
            type=NotificationType.WARNING,
            action=NotificationAction.DELETE,
            module=NotificationModule.SYSTEM,
            title="Recipient đã bị xóa",
            message=f"{recipient_group.upper()} recipient: {normalized_email}",
            user_id=user_id or None,
            target_name=normalized_email,
            metadata={
                "translation_key": "admin.notifications.email.recipient_deleted",
                "translation_params": {
                    "group": recipient_group.upper(),
                    "email": normalized_email,
                },
                "title_translation_key": "admin.notifications.email.recipient_deleted_title",
                "title_translation_params": {"group": recipient_group.upper()},
                "recipient_group": recipient_group,
                "email": normalized_email,
                "actor": user_email,
            },
        )
    return success(data={"email": normalized_email, "recipient_group": recipient_group}, message="Saved email recipient deleted")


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
