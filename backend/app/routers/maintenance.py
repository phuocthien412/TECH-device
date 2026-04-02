import asyncio
import json
from fastapi import APIRouter, Depends, Query, Request, HTTPException
from typing import Any, Dict, List, Optional
from datetime import datetime, timezone
from fastapi.responses import StreamingResponse

from app.core.response import success, APIResponse
from app.core.database import get_database
from app.core.auth import require_permissions
from app.schemas.maintenance import MaintenanceConfigUpdate, TrustedIPCreate
from app.dependencies import get_current_user

router = APIRouter()


async def _fetch_maintenance_logs_payload(db, page: int, limit: int, action: Optional[str]) -> dict:
    skip = (page - 1) * limit

    query = {}
    if action and action != "ALL":
        query["action"] = action

    cursor = db["maintenance_logs"].find(query).sort("ts", -1).skip(skip).limit(limit)
    logs = await cursor.to_list(length=limit)
    total = await db["maintenance_logs"].count_documents(query)

    for log in logs:
        if "_id" in log:
            log["_id"] = str(log["_id"])

    return {"logs": logs, "total": total}

async def get_maintenance_config_doc(db) -> dict:
    config = await db["system_configs"].find_one({"key": "maintenance"})
    if not config:
        # Default config
        config = {
            "key": "maintenance",
            "lockdown_enabled": False,
            "trusted_ips": [],
            "lockdown_enabled_at": None,
            "lockdown_enabled_by": None,
            "logging_enabled": True,
            "log_max_size_mb": 50,
            "log_max_archives": 5
        }
        await db["system_configs"].insert_one(config)
    return config

@router.get("", response_model=APIResponse[dict])
async def get_maintenance_config(
    db = Depends(get_database),
    current_user = Depends(require_permissions(["maintenance.manage"]))
) -> Any:
    config = await get_maintenance_config_doc(db)
    
    # Exclude _id
    if "_id" in config:
        del config["_id"]
        
    return success(data=config, message="Get maintenance config success")

@router.patch("", response_model=APIResponse[dict])
async def update_maintenance_config(
    payload: MaintenanceConfigUpdate,
    db = Depends(get_database),
    current_user = Depends(require_permissions(["maintenance.manage"]))
) -> Any:
    config = await get_maintenance_config_doc(db)
    update_data = {}
    
    if payload.lockdown_enabled is not None:
        update_data["lockdown_enabled"] = payload.lockdown_enabled
        if payload.lockdown_enabled and not config.get("lockdown_enabled"):
            update_data["lockdown_enabled_at"] = datetime.now(timezone.utc)
            update_data["lockdown_enabled_by"] = current_user.email
        elif not payload.lockdown_enabled:
            update_data["lockdown_enabled_at"] = None
            update_data["lockdown_enabled_by"] = None
            
    if payload.logging_enabled is not None:
        update_data["logging_enabled"] = payload.logging_enabled
    if payload.log_max_size_mb is not None:
        update_data["log_max_size_mb"] = payload.log_max_size_mb
    if payload.log_max_archives is not None:
        update_data["log_max_archives"] = payload.log_max_archives

    if update_data:
        await db["system_configs"].update_one(
            {"key": "maintenance"},
            {"$set": update_data}
        )
        
        # Log to activity
        from app.services.logger import activity_logger
        await activity_logger.log_activity(
            action="UPDATE_MAINTENANCE",
            user={"id": str(current_user.id) if hasattr(current_user, 'id') else str(current_user.get('_id')), "email": current_user.email},
            target="maintenance_config",
            details=update_data
        )

    updated_config = await get_maintenance_config_doc(db)
    if "_id" in updated_config:
        del updated_config["_id"]
        
    return success(data=updated_config, message="Cập nhật cấu hình bảo trì thành công")

@router.post("/trusted-ips", response_model=APIResponse[dict])
async def add_trusted_ip(
    payload: TrustedIPCreate,
    db = Depends(get_database),
    current_user = Depends(require_permissions(["maintenance.manage"]))
) -> Any:
    config = await get_maintenance_config_doc(db)
    trusted_ips = config.get("trusted_ips", [])
    
    # Check if exists
    if any(item.get("ip") == payload.ip for item in trusted_ips):
        raise HTTPException(status_code=400, detail="IP này đã tồn tại trong whitelist")
        
    new_ip = {
        "ip": payload.ip,
        "label": payload.label,
        "added_at": datetime.now(timezone.utc),
        "added_by": current_user.email
    }
    
    await db["system_configs"].update_one(
        {"key": "maintenance"},
        {"$push": {"trusted_ips": new_ip}}
    )
    
    return success(data=new_ip, message="Thêm IP thành công")

@router.delete("/trusted-ips/{ip:path}", response_model=APIResponse[dict])
async def delete_trusted_ip(
    ip: str,
    db = Depends(get_database),
    current_user = Depends(require_permissions(["maintenance.manage"]))
) -> Any:
    # URL decoding might be needed if IP contains dots, but FastAPI usually handles it.
    await db["system_configs"].update_one(
        {"key": "maintenance"},
        {"$pull": {"trusted_ips": {"ip": ip}}}
    )
    
    return success(message="Xóa IP thành công")

@router.get("/logs", response_model=APIResponse[dict])
async def get_maintenance_logs(
    page: int = 1,
    limit: int = 50,
    action: Optional[str] = None,
    db = Depends(get_database),
    current_user = Depends(require_permissions(["maintenance.manage"]))
) -> Any:
    payload = await _fetch_maintenance_logs_payload(db, page, limit, action)
    return success(data=payload, message="Get logs success")


@router.get("/logs/stream")
async def stream_maintenance_logs(
    request: Request,
    page: int = Query(1, ge=1),
    limit: int = Query(50, ge=1, le=200),
    action: Optional[str] = Query(None),
    db = Depends(get_database),
    current_user = Depends(require_permissions(["maintenance.manage"]))
):
    """Stream maintenance logs for realtime UI updates via SSE."""

    async def event_generator():
        last_signature: str | None = None
        heartbeat_seconds = 0.0

        yield "retry: 5000\n"
        yield "event: connected\ndata: {}\n\n"

        while True:
            if await request.is_disconnected():
                break

            payload = await _fetch_maintenance_logs_payload(db, page, limit, action)
            signature = json.dumps(payload, default=str, sort_keys=True)

            if signature != last_signature:
                last_signature = signature
                yield f"event: logs\ndata: {json.dumps(payload, default=str)}\n\n"

            await asyncio.sleep(1.5)
            heartbeat_seconds += 1.5
            if heartbeat_seconds >= 15:
                heartbeat_seconds = 0.0
                yield ": keep-alive\n\n"

    headers = {
        "Cache-Control": "no-cache, no-transform",
        "Connection": "keep-alive",
        "X-Accel-Buffering": "no",
    }

    return StreamingResponse(event_generator(), media_type="text/event-stream", headers=headers)
