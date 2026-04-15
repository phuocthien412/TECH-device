# app/routers/brands.py
# Version: 1.2 - Brand Management with Notifications
from typing import List, Any, Optional
from fastapi import APIRouter, Depends, HTTPException
from datetime import datetime
from bson import ObjectId
from app.core.response import success, APIResponse
from app.core.database import get_database
from app.dependencies import get_current_user
from app.core.auth import require_permissions
from app.schemas.brand import BrandCreate, BrandUpdate, BrandResponse
from app.services.notification_service import create_crud_notification
from app.models.notification import NotificationAction, NotificationModule

router = APIRouter()

@router.post("", response_model=APIResponse[dict])
async def create_brand(
    payload: BrandCreate,
    current_user = Depends(require_permissions(["brands.manage"]))
) -> Any:
    db = get_database()
    
    # Check slug uniqueness
    existing = await db["cmp_brands"].find_one({"slug": payload.slug})
    if existing:
        raise HTTPException(status_code=400, detail="Brand slug already exists")
        
    brand_doc = payload.model_dump()
    brand_doc["created_at"] = datetime.now()
    brand_doc["updated_at"] = datetime.now()
    
    result = await db["cmp_brands"].insert_one(brand_doc)
    brand_id = str(result.inserted_id)
    
    # Create notification
    user_id = None
    if hasattr(current_user, "id"):
        user_id = str(current_user.id)
    elif isinstance(current_user, dict):
        user_id = str(current_user.get("_id") or current_user.get("id", ""))
    
    await create_crud_notification(
        action=NotificationAction.CREATE,
        module=NotificationModule.BRANDS,
        resource_name=payload.name,
        resource_id=brand_id,
        user_id=user_id
    )

    # Activity Log
    from app.services.logger import activity_logger
    await activity_logger.log_activity(
        action="CREATE_BRAND",
        user={"id": str(current_user.id) if hasattr(current_user, 'id') else str(current_user.get('_id')), "email": current_user.email if hasattr(current_user, 'email') else current_user.get('email')},
        target=brand_id,
        details={"name": payload.name, "slug": payload.slug}
    )
    
    return success(
        data={"id": brand_id, "name": payload.name},
        message="Brand created successfully"
    )

@router.get("", response_model=APIResponse[List[BrandResponse]])
async def get_brands(
    skip: int = 0,
    limit: int = 100,
    is_active: Optional[bool] = None,
    current_user = Depends(get_current_user)  # Mọ cho tất cả user đă đăng nhập
) -> Any:
    db = get_database()
    query = {}
    if is_active is not None:
        query["is_active"] = is_active
    cursor = db["cmp_brands"].find(query).skip(skip).limit(limit)
    brands = await cursor.to_list(length=limit)
    return success(data=brands, message="Brands retrieved successfully")

@router.put("/{brand_id}", response_model=APIResponse[dict])
async def update_brand(
    brand_id: str,
    payload: BrandUpdate,
    current_user = Depends(require_permissions(["brands.manage"]))
) -> Any:
    db = get_database()
    
    update_data = payload.model_dump(exclude_unset=True)
    if not update_data:
        return success(message="No changes detected")
        
    update_data["updated_at"] = datetime.now()
    
    result = await db["cmp_brands"].update_one(
        {"_id": ObjectId(brand_id)},
        {"$set": update_data}
    )
    
    if result.matched_count == 0:
        raise HTTPException(status_code=404, detail="Brand not found")
    
    # Get brand name for notification
    brand = await db["cmp_brands"].find_one({"_id": ObjectId(brand_id)})
    brand_name = brand.get("name", "Brand") if brand else "Brand"
    
    # Create notification
    user_id = None
    if hasattr(current_user, "id"):
        user_id = str(current_user.id)
    elif isinstance(current_user, dict):
        user_id = str(current_user.get("_id") or current_user.get("id", ""))
    
    await create_crud_notification(
        action=NotificationAction.UPDATE,
        module=NotificationModule.BRANDS,
        resource_name=brand_name,
        resource_id=brand_id,
        user_id=user_id
    )

    # Activity Log
    from app.services.logger import activity_logger
    await activity_logger.log_activity(
        action="UPDATE_BRAND",
        user={"id": str(current_user.id) if hasattr(current_user, 'id') else str(current_user.get('_id')), "email": current_user.email if hasattr(current_user, 'email') else current_user.get('email')},
        target=brand_id,
        details={"name": brand_name, "changes": update_data}
    )
        
    return success(message="Brand updated successfully")

@router.delete("/{brand_id}", response_model=APIResponse[dict])
async def delete_brand(
    brand_id: str,
    current_user = Depends(require_permissions(["brands.manage"]))
) -> Any:
    db = get_database()
    
    # Check if used by any device
    device_count = await db["cmp_devices"].count_documents({"brand_id": brand_id})
    if device_count > 0:
        raise HTTPException(status_code=400, detail=f"Cannot delete brand. It is used by {device_count} devices.")
        
    # Get brand name before deletion
    brand = await db["cmp_brands"].find_one({"_id": ObjectId(brand_id)})
    brand_name = brand.get("name", "Brand") if brand else "Brand"
    
    result = await db["cmp_brands"].delete_one({"_id": ObjectId(brand_id)})
    
    if result.deleted_count == 0:
        raise HTTPException(status_code=404, detail="Brand not found")
    
    # Create notification
    user_id = None
    if hasattr(current_user, "id"):
        user_id = str(current_user.id)
    elif isinstance(current_user, dict):
        user_id = str(current_user.get("_id") or current_user.get("id", ""))
    
    await create_crud_notification(
        action=NotificationAction.DELETE,
        module=NotificationModule.BRANDS,
        resource_name=brand_name,
        resource_id=brand_id,
        user_id=user_id
    )

    # Activity Log
    from app.services.logger import activity_logger
    await activity_logger.log_activity(
        action="DELETE_BRAND",
        user={"id": str(current_user.id) if hasattr(current_user, 'id') else str(current_user.get('_id')), "email": current_user.email if hasattr(current_user, 'email') else current_user.get('email')},
        target=brand_id,
        details={"name": brand_name}
    )
        
    return success(message="Brand deleted successfully")
