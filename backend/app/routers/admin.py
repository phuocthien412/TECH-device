import asyncio
import json
from fastapi import APIRouter, Depends, HTTPException, Body, Request
from fastapi.responses import StreamingResponse
from app.core.response import success, APIResponse
from app.core.database import get_database
from app.core.auth import require_permissions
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
