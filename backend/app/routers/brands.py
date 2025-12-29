# app/routers/brands.py
# Version: 1.0 - Brand Management
from typing import List, Any
from fastapi import APIRouter, Depends, HTTPException
from datetime import datetime
from bson import ObjectId
from app.core.response import success, APIResponse
from app.core.database import get_database
from app.dependencies import get_current_user
from app.schemas.brand import BrandCreate, BrandUpdate, BrandResponse

router = APIRouter()

@router.post("", response_model=APIResponse[dict])
async def create_brand(
    payload: BrandCreate,
    current_user = Depends(get_current_user)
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
    
    return success(
        data={"id": str(result.inserted_id), "name": payload.name},
        message="Brand created successfully"
    )

@router.get("", response_model=APIResponse[List[BrandResponse]])
async def get_brands(
    skip: int = 0,
    limit: int = 100,
    current_user = Depends(get_current_user)
) -> Any:
    db = get_database()
    cursor = db["cmp_brands"].find().skip(skip).limit(limit)
    brands = await cursor.to_list(length=limit)
    return success(data=brands, message="Brands retrieved successfully")

@router.put("/{brand_id}", response_model=APIResponse[dict])
async def update_brand(
    brand_id: str,
    payload: BrandUpdate,
    current_user = Depends(get_current_user)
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
        
    return success(message="Brand updated successfully")

@router.delete("/{brand_id}", response_model=APIResponse[dict])
async def delete_brand(
    brand_id: str,
    current_user = Depends(get_current_user)
) -> Any:
    db = get_database()
    
    # Check if used by any device
    device_count = await db["cmp_devices"].count_documents({"brand_id": brand_id})
    if device_count > 0:
        raise HTTPException(status_code=400, detail=f"Cannot delete brand. It is used by {device_count} devices.")
        
    result = await db["cmp_brands"].delete_one({"_id": ObjectId(brand_id)})
    
    if result.deleted_count == 0:
        raise HTTPException(status_code=404, detail="Brand not found")
        
    return success(message="Brand deleted successfully")
