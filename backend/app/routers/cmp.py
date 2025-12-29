# app/routers/cmp.py
# Version: 3.0 - CMP Module (Smart Import, Search, Compare, CRUD)
from typing import Any, List, Optional, Dict
from fastapi import APIRouter, UploadFile, File, Depends, HTTPException, Form, Query, Body
from app.core.response import success, APIResponse
from app.core.database import get_database
from app.dependencies import get_current_user
from app.services.csv_parser import parse_csv_to_json
from app.schemas.device import DeviceResponse, DeviceUpdate, DeviceBase
from datetime import datetime
from bson import ObjectId

router = APIRouter()

# ... (Upload Endpoint - Keep existing)

@router.post("/import/save", response_model=APIResponse[Any])
async def save_import(
    payload: Any = Body(...),
    current_user = Depends(get_current_user)
) -> Any:
    db = get_database()
    
    items = payload if isinstance(payload, list) else [payload]
    results = []
    
    for item in items:
        device_name = item.get("name")
        if not device_name:
            continue # Skip invalid items
            
        device_doc = {
            "name": device_name,
            "specs": item.get("specs", {}),
            "raw_data": item.get("raw_data", {}),
            "updated_at": datetime.now()
        }
        
        brand_id = item.get("brand_id")
        if brand_id:
            device_doc["brand_id"] = ObjectId(brand_id)
            
        category_id = item.get("category_id")
        if category_id:
            device_doc["category_id"] = ObjectId(category_id)
        
        existing = await db["cmp_devices"].find_one({"name": device_name})
        
        if existing:
            await db["cmp_devices"].update_one(
                {"_id": existing["_id"]},
                {"$set": device_doc}
            )
            action = "Updated"
        else:
            device_doc["created_at"] = datetime.now()
            await db["cmp_devices"].insert_one(device_doc)
            action = "Created"
            
        results.append({"name": device_name, "action": action})
        
    return success(
        data=results,
        message=f"Imported {len(results)} devices successfully"
    )

@router.post("/upload", response_model=APIResponse[dict])
async def upload_device_csv(
    file: Optional[UploadFile] = File(None),
    content: Optional[str] = Form(None),
    brand_id: Optional[str] = Form(None),
    category_id: Optional[str] = Form(None),
    current_user = Depends(get_current_user)
) -> Any:
    # Deprecated or kept for backward compatibility? 
    # Let's redirect logic to preview/save if we wanted, but for now keep as "Quick Import"
    # Or better, rename this endpoint to /import/preview to reuse logic?
    # The user wants a 2-step process.
    # Let's implement /import/preview separately that returns the JSON.
    pass

@router.post("/import/preview", response_model=APIResponse[dict])
async def preview_import(
    file: Optional[UploadFile] = File(None),
    content: Optional[str] = Form(None),
    current_user = Depends(get_current_user)
) -> Any:
    if not file and not content:
        raise HTTPException(status_code=400, detail="Either file or text content is required")

    text_content = ""
    if file:
        if not file.filename.endswith('.csv'):
            raise HTTPException(status_code=400, detail="Chỉ chấp nhận file .csv")
        
        file_bytes = await file.read()
        try:
            text_content = file_bytes.decode('utf-8')
        except UnicodeDecodeError:
            text_content = file_bytes.decode('cp1252')
    elif content:
        text_content = content

    import json
    
    def transform_complex_json(data):
        """
        Transforms complex JSON (with general_info and specifications) 
        into flat structure (name, specs).
        """
        if "general_info" in data:
            # Extract Name
            product_name = data["general_info"].get("Product", "Unknown Device")
            # Handle multi-line names (take first line or full?) -> Let's take full for now, or first line + price
            # User example: "AP-503H\n$715 - $860"
            name = product_name.split('\n')[0]
            
            specs = {}
            # Flatten General Info
            for k, v in data["general_info"].items():
                if k != "Product":
                    specs[k] = v
            
            # Flatten Specifications
            if "specifications" in data and isinstance(data["specifications"], list):
                for category in data["specifications"]:
                    cat_name = category.get("category", "")
                    for attr in category.get("attributes", []):
                        key = attr.get("key")
                        val = attr.get("value")
                        if key:
                            # Option: Prefix with category? e.g. "Performance - Memory"
                            # For now, keep flat to match existing simple comparison, 
                            # or maybe the user WANTS category context.
                            # Given "Single Source of Trust" comment, let's just use the key.
                            specs[key] = val
                            
            return {
                "name": name,
                "specs": specs,
                "raw_data": data # Keep original structure
            }
        return data

    try:
        # Try parsing as JSON first
        parsed_data = json.loads(text_content)
        
        # Handle List of Devices
        if isinstance(parsed_data, list):
            transformed_list = []
            for item in parsed_data:
                transformed_item = transform_complex_json(item)
                
                # Basic Validation
                if "name" not in transformed_item:
                    transformed_item["name"] = "Unknown Device"
                if "specs" not in transformed_item:
                    transformed_item["specs"] = {}
                
                transformed_list.append(transformed_item)
            parsed_data = transformed_list
            
        else:
            # Handle Single Device
            parsed_data = transform_complex_json(parsed_data)
            
            if "name" not in parsed_data:
                parsed_data["name"] = "Unknown Device"
            if "specs" not in parsed_data:
                parsed_data["specs"] = {}
                
    except json.JSONDecodeError:
        # Fallback to CSV parsing (Single Device)
        parsed_data = parse_csv_to_json(text_content)
        
    return success(data=parsed_data, message="Preview generated successfully")
        
@router.get("/import/standard-prompt", response_model=APIResponse[str])
async def get_standard_prompt(
    current_user = Depends(get_current_user)
) -> Any:
    try:
        # Path to the standard prompt file
        # Assuming backend/app/routers/cmp.py -> backend/app/prompts/DEVICE_JSON_STANDARD.txt
        # ../prompts/DEVICE_JSON_STANDARD.txt
        import os
        from pathlib import Path
        
        base_dir = Path(__file__).resolve().parent.parent
        prompt_path = base_dir / "prompts" / "DEVICE_JSON_STANDARD.txt"
        
        if not prompt_path.exists():
             raise HTTPException(status_code=404, detail="Standard prompt file not found")
             
        with open(prompt_path, "r", encoding="utf-8") as f:
            content = f.read()
            
        return success(data=content, message="Standard prompt retrieved")
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


@router.get("/devices", response_model=APIResponse[List[DeviceResponse]])
async def get_devices(
    skip: int = 0,
    limit: int = 100,
    search: Optional[str] = None,
    brand_id: Optional[str] = None,
    category_id: Optional[str] = None,
    current_user = Depends(get_current_user)
) -> Any:
    db = get_database()
    query = {}
    
    if search:
        query["name"] = {"$regex": search, "$options": "i"}
        
    if brand_id:
        query["brand_id"] = ObjectId(brand_id)
        
    if category_id:
        query["category_id"] = ObjectId(category_id)
        
    cursor = db["cmp_devices"].find(query).skip(skip).limit(limit)
    devices = await cursor.to_list(length=limit)
    return success(data=devices, message="Lấy danh sách thiết bị thành công")

@router.get("/devices/{device_id}", response_model=APIResponse[DeviceResponse])
async def get_device_detail(
    device_id: str,
    current_user = Depends(get_current_user)
) -> Any:
    db = get_database()
    device = await db["cmp_devices"].find_one({"_id": ObjectId(device_id)})
    if not device:
        raise HTTPException(status_code=404, detail="Device not found")
    return success(data=device, message="Get device detail success")

@router.put("/devices/{device_id}", response_model=APIResponse[dict])
async def update_device(
    device_id: str,
    payload: DeviceUpdate,
    current_user = Depends(get_current_user)
) -> Any:
    db = get_database()
    
    update_data = payload.model_dump(exclude_unset=True)
    if not update_data:
        return success(message="No changes")
        
    # Convert IDs if present
    if "brand_id" in update_data and update_data["brand_id"]:
        update_data["brand_id"] = ObjectId(update_data["brand_id"])
    if "category_id" in update_data and update_data["category_id"]:
        update_data["category_id"] = ObjectId(update_data["category_id"])
        
    update_data["updated_at"] = datetime.now()
    
    result = await db["cmp_devices"].update_one(
        {"_id": ObjectId(device_id)},
        {"$set": update_data}
    )
    
    if result.matched_count == 0:
        raise HTTPException(status_code=404, detail="Device not found")
        
    return success(message="Device updated successfully")

@router.post("/compare", response_model=APIResponse[dict])
async def compare_devices(
    device_ids: List[str] = Body(..., embed=True),
    current_user = Depends(get_current_user)
) -> Any:
    if len(device_ids) < 2:
        raise HTTPException(status_code=400, detail="Cần ít nhất 2 thiết bị để so sánh")
    if len(device_ids) > 5:
        raise HTTPException(status_code=400, detail="Tối đa 5 thiết bị")
        
    db = get_database()
    object_ids = [ObjectId(id) for id in device_ids]
    
    cursor = db["cmp_devices"].find({"_id": {"$in": object_ids}})
    devices = await cursor.to_list(length=len(device_ids))
    
    if not devices:
        raise HTTPException(status_code=404, detail="Không tìm thấy thiết bị")
        
    all_specs_keys = set()
    
    def get_flat_keys(d, prefix=""):
        keys = set()
        for k, v in d.items():
            if isinstance(v, dict):
                keys.update(get_flat_keys(v, f"{prefix}{k}."))
            else:
                keys.add(f"{prefix}{k}")
        return keys

    for d in devices:
        specs = d.get("specs", {})
        all_specs_keys.update(get_flat_keys(specs))
        
    sorted_keys = sorted(list(all_specs_keys))
    
    matrix = {}
    for key in sorted_keys:
        row_values = []
        parts = key.split(".")
        
        for d in devices:
            val = d.get("specs", {})
            for part in parts:
                if isinstance(val, dict):
                    val = val.get(part)
                else:
                    val = None
                    break
            row_values.append(val or "N/A")
            
        matrix[key] = row_values
        
    return success(
        data={
            "devices": [{"id": str(d["_id"]), "name": d["name"]} for d in devices],
            "matrix": matrix
        },
        message="So sánh thành công"
    )
