# app/routers/categories.py
# Version: 1.0 - Category Management
from typing import List, Any
from fastapi import APIRouter, Depends, HTTPException
from datetime import datetime
from bson import ObjectId
from app.core.response import success, APIResponse
from app.core.database import get_database
from app.dependencies import get_current_user
from app.schemas.category import CategoryCreate, CategoryUpdate, CategoryResponse

router = APIRouter()

@router.post("", response_model=APIResponse[dict])
async def create_category(
    payload: CategoryCreate,
    current_user = Depends(get_current_user)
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
    
    return success(
        data={"id": str(result.inserted_id), "name": payload.name},
        message="Category created successfully"
    )

@router.get("", response_model=APIResponse[List[CategoryResponse]])
async def get_categories(
    skip: int = 0,
    limit: int = 100,
    current_user = Depends(get_current_user)
) -> Any:
    db = get_database()
    cursor = db["cmp_categories"].find().skip(skip).limit(limit)
    categories = await cursor.to_list(length=limit)
    return success(data=categories, message="Categories retrieved successfully")

@router.put("/{category_id}", response_model=APIResponse[dict])
async def update_category(
    category_id: str,
    payload: CategoryUpdate,
    current_user = Depends(get_current_user)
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
        
    return success(message="Category updated successfully")

@router.delete("/{category_id}", response_model=APIResponse[dict])
async def delete_category(
    category_id: str,
    current_user = Depends(get_current_user)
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

    result = await db["cmp_categories"].delete_one({"_id": ObjectId(category_id)})
    
    if result.deleted_count == 0:
        raise HTTPException(status_code=404, detail="Category not found")
        
    return success(message="Category deleted successfully")
