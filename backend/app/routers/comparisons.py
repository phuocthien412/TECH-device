# app/routers/comparisons.py
from typing import List, Any
from fastapi import APIRouter, Depends, HTTPException
from app.core.response import success, APIResponse
from app.core.database import get_database
from app.dependencies import get_current_user
from app.models.comparison import ComparisonUpdate
from datetime import datetime

router = APIRouter()

@router.get("/", response_model=APIResponse[List[str]])
async def get_comparison(
    current_user = Depends(get_current_user)
) -> Any:
    """Get current user's comparison list"""
    db = get_database()
    
    user_id = None
    if hasattr(current_user, "id"):
        user_id = current_user.id
    elif isinstance(current_user, dict) and "_id" in current_user:
        user_id = current_user["_id"]
        
    if not user_id:
        return success(data=[], message="User not identified")

    # Find comparison document for this user
    comp = await db["cmp_comparisons"].find_one({"user_id": str(user_id)})
    
    device_ids = comp.get("device_ids", []) if comp else []
    return success(data=device_ids, message="Get comparison list success")

@router.put("/", response_model=APIResponse[List[str]])
async def update_comparison(
    payload: ComparisonUpdate,
    current_user = Depends(get_current_user)
) -> Any:
    """Update (Upsert) user's comparison list"""
    db = get_database()
    
    user_id = None
    if hasattr(current_user, "id"):
        user_id = current_user.id
    elif isinstance(current_user, dict) and "_id" in current_user:
        user_id = current_user["_id"]
        
    if not user_id:
         return success(data=payload.device_ids, message="User not identified")

    # Upsert the comparison document
    await db["cmp_comparisons"].update_one(
        {"user_id": str(user_id)},
        {
            "$set": {
                "user_id": str(user_id),
                "device_ids": payload.device_ids,
                "updated_at": datetime.utcnow()
            }
        },
        upsert=True
    )
    
    return success(data=payload.device_ids, message="Update comparison list success")
