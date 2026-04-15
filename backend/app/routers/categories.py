# app/routers/categories.py
# Version: 1.2 - Category Management with Notifications
from typing import List, Any, Optional
from fastapi import APIRouter, Depends, HTTPException
from datetime import datetime
from bson import ObjectId
from app.core.response import success, APIResponse
from app.core.database import get_database
from app.dependencies import get_current_user
from app.core.auth import require_permissions
from app.schemas.category import CategoryCreate, CategoryUpdate, CategoryResponse
from app.services.notification_service import create_crud_notification
from app.models.notification import NotificationAction, NotificationModule

router = APIRouter()

@router.post("", response_model=APIResponse[dict])
async def create_category(
    payload: CategoryCreate,
    current_user = Depends(require_permissions(["categories.manage"]))
) -> Any:
    db = get_database()
    
    # Check slug uniqueness
    existing = await db["cmp_categories"].find_one({"slug": payload.slug})
    if existing:
        raise HTTPException(status_code=400, detail="Category slug already exists")
        
    cat_doc = payload.model_dump()
    cat_doc["created_at"] = datetime.now()
    cat_doc["updated_at"] = datetime.now()
    
    result = await db["cmp_categories"].insert_one(cat_doc)
    category_id = str(result.inserted_id)
    
    # Create notification
    user_id = None
    if hasattr(current_user, "id"):
        user_id = str(current_user.id)
    elif isinstance(current_user, dict):
        user_id = str(current_user.get("_id") or current_user.get("id", ""))
    
    await create_crud_notification(
        action=NotificationAction.CREATE,
        module=NotificationModule.CATEGORIES,
        resource_name=payload.name,
        resource_id=category_id,
        user_id=user_id
    )

    # Activity Log
    from app.services.logger import activity_logger
    await activity_logger.log_activity(
        action="CREATE_CATEGORY",
        user={"id": str(current_user.id) if hasattr(current_user, 'id') else str(current_user.get('_id')), "email": current_user.email if hasattr(current_user, 'email') else current_user.get('email')},
        target=category_id,
        details={"name": payload.name, "slug": payload.slug}
    )
    
    return success(
        data={"id": category_id, "name": payload.name},
        message="Category created successfully"
    )

@router.get("", response_model=APIResponse[List[CategoryResponse]])
async def get_categories(
    skip: int = 0,
    limit: int = 100,
    is_active: Optional[bool] = None,
    current_user = Depends(get_current_user)  # Mọ cho tất cả user đă đăng nhập
) -> Any:
    db = get_database()
    query = {}
    if is_active is not None:
        query["is_active"] = is_active
    cursor = db["cmp_categories"].find(query).skip(skip).limit(limit)
    categories = await cursor.to_list(length=limit)
    return success(data=categories, message="Categories retrieved successfully")

@router.put("/{category_id}", response_model=APIResponse[dict])
async def update_category(
    category_id: str,
    payload: CategoryUpdate,
    current_user = Depends(require_permissions(["categories.manage"]))
) -> Any:
    db = get_database()
    
    update_data = payload.model_dump(exclude_unset=True)
    if not update_data:
        return success(message="No changes detected")
        
    update_data["updated_at"] = datetime.now()
    
    result = await db["cmp_categories"].update_one(
        {"_id": ObjectId(category_id)},
        {"$set": update_data}
    )
    
    if result.matched_count == 0:
        raise HTTPException(status_code=404, detail="Category not found")
    
    # Get category name for notification
    category = await db["cmp_categories"].find_one({"_id": ObjectId(category_id)})
    category_name = category.get("name", "Category") if category else "Category"
    
    # Create notification
    user_id = None
    if hasattr(current_user, "id"):
        user_id = str(current_user.id)
    elif isinstance(current_user, dict):
        user_id = str(current_user.get("_id") or current_user.get("id", ""))
    
    await create_crud_notification(
        action=NotificationAction.UPDATE,
        module=NotificationModule.CATEGORIES,
        resource_name=category_name,
        resource_id=category_id,
        user_id=user_id
    )

    # Activity Log
    from app.services.logger import activity_logger
    await activity_logger.log_activity(
        action="UPDATE_CATEGORY",
        user={"id": str(current_user.id) if hasattr(current_user, 'id') else str(current_user.get('_id')), "email": current_user.email if hasattr(current_user, 'email') else current_user.get('email')},
        target=category_id,
        details={"name": category_name, "changes": update_data}
    )
        
    return success(message="Category updated successfully")

@router.delete("/{category_id}", response_model=APIResponse[dict])
async def delete_category(
    category_id: str,
    current_user = Depends(require_permissions(["categories.manage"]))
) -> Any:
    db = get_database()
    
    # Check if used by any device
    device_count = await db["cmp_devices"].count_documents({"category_id": category_id})
    if device_count > 0:
        raise HTTPException(status_code=400, detail=f"Cannot delete category. It is used by {device_count} devices.")
        
    # Check if has children
    child_count = await db["cmp_categories"].count_documents({"parent_id": category_id})
    if child_count > 0:
        raise HTTPException(status_code=400, detail=f"Cannot delete category. It has {child_count} sub-categories.")

    # Get category name before deletion
    category = await db["cmp_categories"].find_one({"_id": ObjectId(category_id)})
    category_name = category.get("name", "Category") if category else "Category"
    
    result = await db["cmp_categories"].delete_one({"_id": ObjectId(category_id)})
    
    if result.deleted_count == 0:
        raise HTTPException(status_code=404, detail="Category not found")
    
    # Create notification
    user_id = None
    if hasattr(current_user, "id"):
        user_id = str(current_user.id)
    elif isinstance(current_user, dict):
        user_id = str(current_user.get("_id") or current_user.get("id", ""))
    
    await create_crud_notification(
        action=NotificationAction.DELETE,
        module=NotificationModule.CATEGORIES,
        resource_name=category_name,
        resource_id=category_id,
        user_id=user_id
    )

    # Activity Log
    from app.services.logger import activity_logger
    await activity_logger.log_activity(
        action="DELETE_CATEGORY",
        user={"id": str(current_user.id) if hasattr(current_user, 'id') else str(current_user.get('_id')), "email": current_user.email if hasattr(current_user, 'email') else current_user.get('email')},
        target=category_id,
        details={"name": category_name}
    )
        
    return success(message="Category deleted successfully")
