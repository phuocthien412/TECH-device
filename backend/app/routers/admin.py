from fastapi import APIRouter, Depends, HTTPException, Body
from app.core.response import success, APIResponse
from app.core.database import get_database
from app.dependencies import get_current_user
from app.core.auth import get_admin_user, get_manager_or_admin_user
from typing import Any, Dict
from datetime import datetime

router = APIRouter()

@router.get("/configs/{key}", response_model=APIResponse[dict])
async def get_system_config(
    key: str,
    current_user = Depends(get_manager_or_admin_user)  # Only admin/manager can access configs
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
    current_user = Depends(get_manager_or_admin_user)  # Only admin/manager can update configs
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
    
    return success(data={"key": key, "value": value}, message="Update config success")

@router.get("/stats", response_model=APIResponse[dict])
async def get_system_stats(
    current_user = Depends(get_admin_user)  # Only admin/manager/staff can view system stats
) -> Any:
    """Get System Stats (CPU, RAM, Users, Devices)"""
    db = get_database()
    
    # 1. DB Counts
    user_count = await db["users"].count_documents({})
    device_count = await db["cmp_devices"].count_documents({})
    
    # 2. System Resources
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
            "ram_used": round(memory.used / (1024**3), 2), # GB
            "ram_total": round(memory.total / (1024**3), 2) # GB
        }
    except Exception as e:
        print(f"Error getting system stats: {e}")
    
    return success(
        data={
            "users": user_count,
            "devices": device_count,
            "system": system_stats
        },
        message="Get system stats success"
    )
