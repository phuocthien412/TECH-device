# app/routers/prompts.py
# Version: 1.0 - Prompt Management API

from fastapi import APIRouter, HTTPException, Body, Depends
from app.core.response import success, APIResponse
from app.core.database import get_database
from app.dependencies import get_current_user
from app.core.auth import require_permissions
from typing import Any, Dict
from datetime import datetime
import os

router = APIRouter()

# Mapping key -> file path (fallback)
PROMPT_FILES = {
    "standard-import": "app/prompts/DEVICE_JSON_STANDARD.txt"
}

@router.get("", response_model=APIResponse[list])
async def list_prompts(
    current_user = Depends(require_permissions(["prompts.manage"]))
) -> Any:
    """List available prompts"""
    return success(
        data=[
            {"key": "standard-import", "name": "Standard Device Import Prompt"}
        ], 
        message="List prompts success"
    )

@router.get("/{key}", response_model=APIResponse[str])
async def get_prompt(
    key: str,
    current_user = Depends(require_permissions(["prompts.manage"]))
) -> Any:
    """Get prompt content (DB > File)"""
    if key not in PROMPT_FILES:
        raise HTTPException(status_code=404, detail="Prompt key not found")
        
    db = get_database()
    
    # 1. Try fetch from DB
    prompt_doc = await db["prompts"].find_one({"key": key})
    if prompt_doc:
        return success(data=prompt_doc["content"], message="Get prompt from DB success")
        
    # 2. Fallback to File
    file_path = PROMPT_FILES[key]
    if not os.path.exists(file_path):
         raise HTTPException(status_code=404, detail="Prompt file not found")
         
    with open(file_path, "r", encoding="utf-8") as f:
        content = f.read()
        
    return success(data=content, message="Get prompt from File success")

@router.put("/{key}", response_model=APIResponse[dict])
async def update_prompt(
    key: str,
    payload: Dict[str, Any] = Body(...),
    current_user = Depends(require_permissions(["prompts.manage"]))
) -> Any:
    """Update prompt content (Save to DB)"""
    if key not in PROMPT_FILES:
        raise HTTPException(status_code=404, detail="Prompt key not found")
        
    content = payload.get("content")
    if not content:
        raise HTTPException(status_code=400, detail="Content is required")
        
    db = get_database()
    
    await db["prompts"].update_one(
        {"key": key},
        {
            "$set": {
                "key": key, 
                "content": content, 
                "updated_at": datetime.now(),
                "updated_by": str(current_user.id) if hasattr(current_user, 'id') else str(current_user.get('_id'))
            }
        },
        upsert=True
    )
    
    # Activity Log
    from app.services.logger import activity_logger
    await activity_logger.log_activity(
        action="UPDATE_PROMPT",
        user={"id": str(current_user.id) if hasattr(current_user, 'id') else str(current_user.get('_id')), "email": current_user.email if hasattr(current_user, 'email') else current_user.get('email')},
        target=key,
        details={"content_len": len(content)}
    )
    
    return success(data={"key": key}, message="Update prompt success")
