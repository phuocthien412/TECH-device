# app/routers/cmp.py
# Version: 3.2 - CMP Module with Notifications
from typing import Any, List, Optional, Dict
import re
from fastapi import APIRouter, UploadFile, File, Depends, HTTPException, Form, Query, Body
from app.core.response import success, APIResponse
from app.core.database import get_database
from app.dependencies import get_current_user
from app.core.auth import get_admin_user, require_permissions, get_role_permissions
from app.services.csv_parser import parse_csv_to_json
from app.schemas.device import DeviceResponse, DeviceUpdate, DeviceBase
from app.services.notification_service import create_crud_notification, create_notification
from app.models.notification import NotificationAction, NotificationModule, NotificationType
from datetime import datetime
from bson import ObjectId

router = APIRouter()


def build_slug(value: str) -> str:
    return re.sub(r"[^a-z0-9-]", "", re.sub(r"\s+", "-", value.strip().lower()))

# ... (Upload Endpoint - Keep existing)

@router.post("/import/save", response_model=APIResponse[Any])
async def save_import(
    payload: Any = Body(...),
    current_user = Depends(require_permissions(["cmp.devices.manage"]))
) -> Any:
    db = get_database()
    
    items = payload if isinstance(payload, list) else [payload]
    results = []
    brand_cache: Dict[str, Dict[str, str]] = {}
    category_cache: Dict[str, Dict[str, str]] = {}
    
    def is_valid_objectid(id_string: str) -> bool:
        """Check if string is a valid ObjectId format"""
        try:
            ObjectId(id_string)
            return True
        except:
            return False

    async def ensure_category(category_name: str) -> Optional[Dict[str, str]]:
        normalized_name = str(category_name).strip()
        if not normalized_name:
            return None

        cached = category_cache.get(normalized_name)
        if cached:
            return cached

        slug = build_slug(normalized_name)
        existing = await db["cmp_categories"].find_one(
            {
                "$or": [
                    {"slug": slug},
                    {"name": {"$regex": f"^{re.escape(normalized_name)}$", "$options": "i"}},
                ]
            },
            {"name": 1}
        )

        if existing:
            result = {"id": str(existing["_id"]), "name": existing.get("name") or normalized_name}
            category_cache[normalized_name] = result
            return result

        now = datetime.now()
        doc = {
            "name": normalized_name,
            "slug": slug or build_slug(f"category-{normalized_name}"),
            "is_active": True,
            "created_at": now,
            "updated_at": now,
        }
        inserted = await db["cmp_categories"].insert_one(doc)
        result = {"id": str(inserted.inserted_id), "name": normalized_name}
        category_cache[normalized_name] = result
        return result

    async def ensure_brand(brand_name: str) -> Optional[Dict[str, str]]:
        normalized_name = str(brand_name).strip()
        if not normalized_name:
            return None

        cached = brand_cache.get(normalized_name)
        if cached:
            return cached

        slug = build_slug(normalized_name)
        existing = await db["cmp_brands"].find_one(
            {
                "$or": [
                    {"slug": slug},
                    {"name": {"$regex": f"^{re.escape(normalized_name)}$", "$options": "i"}},
                ]
            },
            {"name": 1}
        )

        if existing:
            result = {"id": str(existing["_id"]), "name": existing.get("name") or normalized_name}
            brand_cache[normalized_name] = result
            return result

        now = datetime.now()
        doc = {
            "name": normalized_name,
            "slug": slug or build_slug(f"brand-{normalized_name}"),
            "is_active": True,
            "created_at": now,
            "updated_at": now,
        }
        inserted = await db["cmp_brands"].insert_one(doc)
        result = {"id": str(inserted.inserted_id), "name": normalized_name}
        brand_cache[normalized_name] = result
        return result
    
    for item in items:
        device_name = item.get("name")
        if not device_name:
            continue  # Skip invalid items

        display_block = item.get("display")
        display: Dict[str, Any] = {}

        if isinstance(display_block, dict):
            display = dict(display_block)
        
        # Ensure display is never None
        if display is None:
            display = {}

        # Derive name from display.Product if missing
        if (not device_name) and isinstance(display.get("Product"), str):
            product_name = display.get("Product") or ""
            if product_name.strip():
                device_name = product_name.split("\n")[0].strip()

        # spec_order
        spec_order = item.get("spec_order")
        if not spec_order:
             # Generate from display keys if missing
             spec_order = list(display.keys()) if display else []
        elif isinstance(spec_order, list):
             pass # Use provided list
        else:
             spec_order = list(display.keys()) if display else []

        # filter: lấy từ Filter / filter (format mới)
        filter_block = item.get("Filter") or item.get("filter")

        device_doc: Dict[str, Any] = {
            "name": device_name,
            "display": display,
            "spec_order": spec_order,
            "images": item.get("images", []),
            "updated_at": datetime.now(),
        }

        if filter_block is not None:
            device_doc["filter"] = filter_block
        
        # Handle brand - could be ID or name
        brand_value = item.get("brand_id") or item.get("brand")
        if brand_value:
            if is_valid_objectid(brand_value):
                brand_obj_id = ObjectId(brand_value)
                device_doc["brand_id"] = brand_obj_id
                brand_doc = await db["cmp_brands"].find_one({"_id": brand_obj_id}, {"name": 1})
                if brand_doc:
                    device_doc["brand"] = brand_doc.get("name")
            else:
                ensured_brand = await ensure_brand(str(brand_value))
                if ensured_brand:
                    device_doc["brand"] = ensured_brand["name"]
                    device_doc["brand_id"] = ObjectId(ensured_brand["id"])
            
        # Handle category - could be ID or name
        category_value = item.get("category_id") or item.get("category")
        if category_value:
            if is_valid_objectid(category_value):
                category_obj_id = ObjectId(category_value)
                device_doc["category_id"] = category_obj_id
                category_doc = await db["cmp_categories"].find_one({"_id": category_obj_id}, {"name": 1})
                if category_doc:
                    device_doc["category"] = category_doc.get("name")
            else:
                ensured_category = await ensure_category(str(category_value))
                if ensured_category:
                    device_doc["category"] = ensured_category["name"]
                    device_doc["category_id"] = ObjectId(ensured_category["id"])
        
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
    
    # Create notification for bulk import
    user_id = None
    if hasattr(current_user, "id"):
        user_id = str(current_user.id)
    elif isinstance(current_user, dict):
        user_id = str(current_user.get("_id") or current_user.get("id", ""))
    
    await create_notification(
        type=NotificationType.SUCCESS,
        action=NotificationAction.CREATE,
        module=NotificationModule.DEVICES,
        title=f"Devices Imported",
        message=f"Successfully imported {len(results)} device(s)",
        user_id=user_id,
        metadata={
            "title_translation_key": "admin.notifications.import_title",
            "translation_key": "admin.notifications.import_success",
            "translation_params": {"count": len(results)}
        }
    )
        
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
    # This endpoint is deprecated, redirect to the new preview/save flow
    raise HTTPException(status_code=410, detail="This endpoint is deprecated. Use /import/preview and /import/save instead.")

@router.post("/import/preview", response_model=APIResponse[dict])
async def preview_import(
    file: Optional[UploadFile] = File(None),
    content: Optional[str] = Form(None),
    current_user = Depends(require_permissions(["cmp.devices.manage"]))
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
                            specs[key] = val
                            
                            # Given "Single Source of Trust" comment, let's just use the key.
                            specs[key] = val
                            
            # Preserve filter if exists
            filter_data = data.get("filter") or data.get("Filter")
            
            result = {
                "name": name,
                "display": specs, # Renamed from specs
                "spec_order": list(specs.keys()), # Added spec_order
            }
            
            if filter_data:
                result["filter"] = filter_data
                
            return result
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
                if "display" not in transformed_item:
                    transformed_item["display"] = {}
                
                transformed_list.append(transformed_item)
            parsed_data = transformed_list
            
        else:
            # Handle Single Device
            parsed_data = transform_complex_json(parsed_data)
            
            if "name" not in parsed_data:
                parsed_data["name"] = "Unknown Device"
            if "display" not in parsed_data:
                parsed_data["display"] = {}
                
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
        prompt_path = base_dir / "prompts" / "DEVICE_JSON_STANDARD_4.txt"
        
        if not prompt_path.exists():
             raise HTTPException(status_code=404, detail="Standard prompt file not found")
             
        with open(prompt_path, "r", encoding="utf-8") as f:
            content = f.read()
            
        return success(data=content, message="Standard prompt retrieved")
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


@router.get("/devices", response_model=APIResponse[List[DeviceResponse]])
@router.get("/devices", response_model=APIResponse[List[DeviceResponse]])
async def get_devices(
    skip: int = 0,
    limit: int = 10000,
    search: Optional[str] = None,
    # Standard Filters
    brand_id: Optional[str] = None,
    category_id: Optional[str] = None,
    brands: Optional[List[str]] = Query(None),
    categories: Optional[List[str]] = Query(None),
    # Advanced Filters
    wifi6: Optional[bool] = None,
    wifi6e: Optional[bool] = None,
    wifi7: Optional[bool] = None,
    mimo: Optional[List[str]] = Query(None),
    device_type: Optional[str] = None,
    internal_antenna: Optional[bool] = None,
    external_antenna: Optional[bool] = None,
    spatial_streams: Optional[int] = None,
    power_sources: Optional[List[str]] = Query(None), # New
    current_user = Depends(require_permissions(["cmp.devices.manage"]))
) -> Any:
    db = get_database()
    
    # Main AND container for all top-level logic
    and_conditions = []
    
    def is_valid_objectid(id_string: str) -> bool:
        try:
            ObjectId(id_string)
            return True
        except:
            return False
    
    # 1. Search Logic
    if search:
        search_terms = search.strip().split()
        if search_terms:
            search_conditions = []
            for term in search_terms:
                term_conditions = [
                    # Prioritize display.Product
                    {"display.Product": {"$regex": term, "$options": "i"}},
                    {"display.Brand": {"$regex": term, "$options": "i"}},
                    {"display.Type": {"$regex": term, "$options": "i"}},
                    {"display.Description": {"$regex": term, "$options": "i"}},
                    # Fallback to other fields
                    {"brand": {"$regex": term, "$options": "i"}},
                    {"category": {"$regex": term, "$options": "i"}},
                ]
                search_conditions.append({"$or": term_conditions})
            and_conditions.append({"$and": search_conditions})
    
    # 2. Brand Filter
    brand_conditions = []
    if brand_id:
        if is_valid_objectid(brand_id): brand_conditions.append({"brand_id": ObjectId(brand_id)})
        else: brand_conditions.append({"brand": {"$regex": brand_id, "$options": "i"}})
    if brands: brand_conditions.append({"brand": {"$in": brands}})
    
    if brand_conditions:
        if len(brand_conditions) > 1: and_conditions.append({"$or": brand_conditions})
        else: and_conditions.append(brand_conditions[0])

    # 3. Category Filter
    category_conditions = []
    if category_id:
        if is_valid_objectid(category_id): category_conditions.append({"category_id": ObjectId(category_id)})
        else: category_conditions.append({"category": {"$regex": category_id, "$options": "i"}})
    if categories: category_conditions.append({"category": {"$in": categories}})

    if category_conditions:
        if len(category_conditions) > 1: and_conditions.append({"$or": category_conditions})
        else: and_conditions.append(category_conditions[0])

    # 4. Advanced Filters
    if wifi6 is not None: and_conditions.append({"filter.Wifi 6": wifi6})
    if wifi6e is not None: and_conditions.append({"filter.Wifi 6E": wifi6e})
    if wifi7 is not None: and_conditions.append({"filter.Wifi 7": wifi7})
    if mimo: and_conditions.append({"filter.MIMO": {"$in": mimo}})
    
    if device_type:
        and_conditions.append({"filter.Type": {"$regex": device_type, "$options": "i"}})
        
    if internal_antenna is not None: and_conditions.append({"filter.Internal Antenna": internal_antenna})
    if external_antenna is not None: and_conditions.append({"filter.External Antenna": external_antenna})

    if spatial_streams is not None:
         and_conditions.append({"filter.Spatial Streams": spatial_streams})

    # 5. Power Source Filter
    if power_sources:
        power_or_conditions = []
        for src in power_sources:
            # Check for non-null/exists in filter.Power.<src>.Normal
            power_or_conditions.append({f"filter.Power.{src}.Normal": {"$ne": None}})
        
        if power_or_conditions:
            and_conditions.append({"$or": power_or_conditions})
    
    # Final Query Construction
    query = {}
    if and_conditions:
        query["$and"] = and_conditions
        
    cursor = db["cmp_devices"].find(query).skip(skip).limit(limit)
    devices = await cursor.to_list(length=limit)

    # Enforce Name from display.Product
    for d in devices:
        display = d.get("display") or {}
        product_name = display.get("Product")
        
        if isinstance(product_name, str) and product_name.strip():
            d["name"] = product_name.strip()
        else:
            # Fallback only if Display Product is missing
            if not d.get("name"):
                 d["name"] = "Unknown Device"

    return success(data=devices, message="Lấy danh sách thiết bị thành công")

@router.get("/devices/count", response_model=APIResponse[Dict[str, int]])
async def get_devices_count(
    search: Optional[str] = None,
    brand_id: Optional[str] = None,
    category_id: Optional[str] = None,
    brands: Optional[List[str]] = Query(None),
    categories: Optional[List[str]] = Query(None),
    wifi6: Optional[bool] = None,
    wifi6e: Optional[bool] = None,
    wifi7: Optional[bool] = None,
    mimo: Optional[List[str]] = Query(None),
    device_type: Optional[str] = None,
    internal_antenna: Optional[bool] = None,
    external_antenna: Optional[bool] = None,
    spatial_streams: Optional[int] = None,
    power_sources: Optional[List[str]] = Query(None), # New
    current_user = Depends(require_permissions(["cmp.devices.manage"]))
) -> Any:
    db = get_database()
    and_conditions = []
    
    if search:
        search_terms = search.strip().split()
        if search_terms:
            search_conditions = []
            for term in search_terms:
                term_conditions = [
                    {"name": {"$regex": term, "$options": "i"}},
                    {"brand": {"$regex": term, "$options": "i"}},
                    {"category": {"$regex": term, "$options": "i"}},
                    {"display.Brand": {"$regex": term, "$options": "i"}},
                    {"display.Product": {"$regex": term, "$options": "i"}},
                    {"display.Type": {"$regex": term, "$options": "i"}},
                    {"display.Description": {"$regex": term, "$options": "i"}},
                ]
                search_conditions.append({"$or": term_conditions})
            and_conditions.append({"$and": search_conditions})
            
    # Brand
    brand_conditions = []
    if brand_id: brand_conditions.append({"brand": {"$regex": brand_id, "$options": "i"}})
    if brands: brand_conditions.append({"brand": {"$in": brands}})
    if brand_conditions:
        if len(brand_conditions) > 1: and_conditions.append({"$or": brand_conditions})
        else: and_conditions.append(brand_conditions[0])

    # Category
    category_conditions = []
    if category_id: category_conditions.append({"category": {"$regex": category_id, "$options": "i"}})
    if categories: category_conditions.append({"category": {"$in": categories}})
    if category_conditions:
        if len(category_conditions) > 1: and_conditions.append({"$or": category_conditions})
        else: and_conditions.append(category_conditions[0])

    # Advanced
    if wifi6 is not None: and_conditions.append({"filter.Wifi 6": wifi6})
    if wifi6e is not None: and_conditions.append({"filter.Wifi 6E": wifi6e})
    if wifi7 is not None: and_conditions.append({"filter.Wifi 7": wifi7})
    if mimo: and_conditions.append({"filter.MIMO": {"$in": mimo}})
    if device_type: and_conditions.append({"filter.Type": {"$regex": device_type, "$options": "i"}})
    if internal_antenna is not None: and_conditions.append({"filter.Internal Antenna": internal_antenna})
    if external_antenna is not None: and_conditions.append({"filter.External Antenna": external_antenna})
    if spatial_streams is not None: and_conditions.append({"filter.Spatial Streams": spatial_streams})
    
    if power_sources:
        power_or = []
        for src in power_sources:
            power_or.append({f"filter.Power.{src}.Normal": {"$ne": None}})
        if power_or:
            and_conditions.append({"$or": power_or})
    
    query = {}
    if and_conditions:
        query["$and"] = and_conditions
            
    count = await db["cmp_devices"].count_documents(query)
    return success(data={"count": count}, message="Lấy số lượng thiết bị thành công")

@router.get("/devices/{device_id}", response_model=APIResponse[DeviceResponse])
async def get_device_detail(
    device_id: str,
    current_user = Depends(require_permissions(["cmp.devices.manage"]))
) -> Any:
    db = get_database()
    device = await db["cmp_devices"].find_one({"_id": ObjectId(device_id)})
    if not device:
        raise HTTPException(status_code=404, detail="Device not found")

    # Enforce Name from display.Product
    display = device.get("display") or {}
    product_name = display.get("Product")
    
    if isinstance(product_name, str) and product_name.strip():
        device["name"] = product_name.strip()
    else:
        # Fallback only if Display Product is missing
        if not device.get("name"):
            device["name"] = "Unknown Device"

    return success(data=device, message="Get device detail success")

@router.put("/devices/{device_id}", response_model=APIResponse[dict])
async def update_device(
    device_id: str,
    payload: DeviceUpdate,
    current_user = Depends(require_permissions(["cmp.devices.manage"]))
) -> Any:
    db = get_database()
    
    update_data = payload.model_dump(exclude_unset=True)
    if not update_data:
        return success(message="No changes")
    
    # Do NOT update 'name' at root level. 
    # If it is in update_data, remove it.
    if "name" in update_data:
        update_data.pop("name")

    def is_valid_objectid(id_string: str) -> bool:
        """Check if string is a valid ObjectId format"""
        try:
            ObjectId(id_string)
            return True
        except:
            return False
        
    # Convert IDs if present and valid
    if "brand_id" in update_data and update_data["brand_id"]:
        if is_valid_objectid(update_data["brand_id"]):
            update_data["brand_id"] = ObjectId(update_data["brand_id"])
        else:
            # If not valid ObjectId, remove brand_id and use brand field instead
            brand_name = update_data.pop("brand_id")
            update_data["brand"] = brand_name
            
    if "category_id" in update_data and update_data["category_id"]:
        if is_valid_objectid(update_data["category_id"]):
            update_data["category_id"] = ObjectId(update_data["category_id"])
        else:
            # If not valid ObjectId, remove category_id and use category field instead
            category_name = update_data.pop("category_id")
            update_data["category"] = category_name
        
    # Auto-sync 'image' from 'images' - REMOVED as per user request to only use images
    # If images is updated, we rely on images[0] in frontend


    update_data["updated_at"] = datetime.now()
    
    # Construct Update Operation
    update_ops = {
        "$set": update_data,
        "$unset": {"name": ""} # Remove 'name' field from DB
    }
    
    result = await db["cmp_devices"].update_one(
        {"_id": ObjectId(device_id)},
        update_ops
    )
    
    if result.matched_count == 0:
        raise HTTPException(status_code=404, detail="Device not found")
    
    # Get device name for notification (from new display data or DB)
    device = await db["cmp_devices"].find_one({"_id": ObjectId(device_id)})
    
    display = device.get("display") or {}
    product_name = display.get("Product")
    device_name = product_name if product_name else "Device"
    
    # Create notification
    user_id = None
    if hasattr(current_user, "id"):
        user_id = str(current_user.id)
    elif isinstance(current_user, dict):
        user_id = str(current_user.get("_id") or current_user.get("id", ""))
    
    await create_crud_notification(
        action=NotificationAction.UPDATE,
        module=NotificationModule.DEVICES,
        resource_name=device_name,
        resource_id=device_id,
        user_id=user_id
    )
        
    return success(message="Device updated successfully")

@router.delete("/devices/{device_id}", response_model=APIResponse[dict])
async def delete_device(
    device_id: str,
    current_user = Depends(require_permissions(["cmp.devices.manage"]))
) -> Any:
    db = get_database()
    
    # Get device name before deletion
    device = await db["cmp_devices"].find_one({"_id": ObjectId(device_id)})
    device_name = device.get("name", "Device") if device else "Device"
    
    result = await db["cmp_devices"].delete_one({"_id": ObjectId(device_id)})
    
    if result.deleted_count == 0:
        raise HTTPException(status_code=404, detail="Device not found")
    
    # Create notification
    user_id = None
    if hasattr(current_user, "id"):
        user_id = str(current_user.id)
    elif isinstance(current_user, dict):
        user_id = str(current_user.get("_id") or current_user.get("id", ""))
    
    await create_crud_notification(
        action=NotificationAction.DELETE,
        module=NotificationModule.DEVICES,
        resource_name=device_name,
        resource_id=device_id,
        user_id=user_id
    )
        
    return success(message="Device deleted successfully")

@router.post("/compare", response_model=APIResponse[dict])
async def compare_devices(
    device_ids: List[str] = Body(..., embed=True),
    current_user = Depends(get_current_user)
) -> Any:
    # Check permissions manually: Admin/Staff need 'cmp.comparison.manage', Clients need 'client.comparison.view'
    db = get_database()
    if current_user.role != "admin":
        perms = await get_role_permissions(db, current_user.role)
        if "cmp.comparison.manage" not in perms and "client.comparison.view" not in perms:
             raise HTTPException(
                status_code=403, 
                detail="Access denied. Missing permission 'cmp.comparison.manage' or 'client.comparison.view'"
            )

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
        
    all_features = set()
    
    def get_flat_keys(d, prefix=""):
        keys = set()
        for k, v in d.items():
            if isinstance(v, dict):
                keys.update(get_flat_keys(v, f"{prefix}{k}."))
            else:
                keys.add(f"{prefix}{k}")
        return keys
    
    def extract_all_features(device):
        """Extract all features from device using structured filter field"""
        features = {}
        
        # 1. Add basic device info
        features["Brand"] = device.get("brand", "N/A")
        features["Category"] = device.get("category", "N/A")
        
        # 2. Add from structured filter (Single Source of Truth for comparison)
        filter_data = device.get("filter") or {}
        
        def flatten_value(value):
            """Convert complex values to display strings"""
            if value is None:
                return "N/A"
            elif isinstance(value, bool):
                return "Yes" if value else "No"
            elif isinstance(value, (int, float)):
                return str(value)
            elif isinstance(value, dict):
                # Check if it's a MongoDB number type first
                if '$numberLong' in value:
                    return str(int(value['$numberLong']))
                elif '$numberInt' in value:
                    return str(int(value['$numberInt']))
                elif '$numberDouble' in value:
                    return str(float(value['$numberDouble']))
                
                # For regular objects, create a formatted string
                parts = []
                
                # Sort keys to ensure Class appears last
                sorted_keys = sorted(value.keys(), key=lambda k: (k == "Class", k))
                
                for k in sorted_keys:
                    v = value[k]
                    if isinstance(v, list):
                        # Handle arrays within objects (e.g., Class in Power)
                        array_str = ", ".join(str(item) for item in v)
                        parts.append(f"{k}: {array_str}")
                    elif isinstance(v, dict):
                        # Check for MongoDB types in nested values
                        if '$numberLong' in v:
                            v = int(v['$numberLong'])
                        elif '$numberInt' in v:
                            v = int(v['$numberInt'])
                        elif '$numberDouble' in v:
                            v = float(v['$numberDouble'])
                        
                        if isinstance(v, dict):
                            # Still a nested object (e.g., Power.DC.Normal)
                            sub_parts = []
                            for sk, sv in v.items():
                                if isinstance(sv, dict) and '$numberLong' in sv:
                                    sv = int(sv['$numberLong'])
                                elif isinstance(sv, dict) and '$numberInt' in sv:
                                    sv = int(sv['$numberInt'])
                                elif isinstance(sv, dict) and '$numberDouble' in sv:
                                    sv = float(sv['$numberDouble'])
                                if sv is not None:
                                    sub_parts.append(f"{sk}: {sv}")
                            if sub_parts:
                                parts.append(f"{k} ({', '.join(sub_parts)})")
                        elif v is not None:
                            parts.append(f"{k}: {v}")
                    elif v is not None:
                        parts.append(f"{k}: {v}")
                return " ".join(parts) if parts else "N/A"
            elif isinstance(value, list):
                # For arrays, join elements
                return ", ".join(str(item) for item in value)
            else:
                return str(value)
        
        def add_filter_fields(data, prefix=""):
            """Recursively add filter fields with proper formatting"""
            for key, value in data.items():
                full_key = f"{prefix}{key}" if prefix else key
                
                # Skip if already exists (case-insensitive)
                existing_keys_lower = {k.lower(): k for k in features.keys()}
                if full_key.lower() in existing_keys_lower:
                    continue
                
                # Handle nested objects specially for certain fields
                if isinstance(value, dict) and key in ["DC", "802.3at", "802.3af", "802.3bt, Type 3", "802.3bt, Type 4"]:
                    # For Power and its sub-objects, flatten one level
                    features[full_key] = flatten_value(value)
                elif isinstance(value, dict) and key == "Price":
                    # Special handling for Price object
                    # Extract numeric values from potential MongoDB types
                    def extract_number(val):
                        if val is None:
                            return None
                        if isinstance(val, (int, float)):
                            return val
                        if isinstance(val, dict):
                            # Handle MongoDB $numberLong, $numberInt, $numberDouble
                            if '$numberLong' in val:
                                return int(val['$numberLong'])
                            elif '$numberInt' in val:
                                return int(val['$numberInt'])
                            elif '$numberDouble' in val:
                                return float(val['$numberDouble'])
                        return val
                    
                    price_parts = []
                    min_val = extract_number(value.get("Min"))
                    max_val = extract_number(value.get("Max"))
                    
                    if min_val is not None:
                        price_parts.append(f"${min_val}")
                    if max_val is not None:
                        price_parts.append(f"${max_val}")
                    features[full_key] = " - ".join(price_parts) if price_parts else "N/A"
                elif isinstance(value, dict):
                    # For other nested objects, add them with dot notation
                    add_filter_fields(value, f"{full_key}.")
                else:
                    # Primitive values, arrays, booleans
                    features[full_key] = flatten_value(value)
        
        add_filter_fields(filter_data)
        
        return features

    # Extract features from all devices
    all_device_features = []
    for device in devices:
        device_features = extract_all_features(device)
        all_device_features.append(device_features)
        all_features.update(device_features.keys())
    
    # Sort features logically
    def sort_features(features):
        """Sort features with logical grouping and custom priority"""
        priority_order = [
            "Category",
            "Brand",
            "Type",
            "Price",
            "Wifi 6",
            "Wifi 6E",
            "Wifi 7",
            "Internal Antenna",
            "External Antenna",
            "MIMO",
            "Spatial Streams",
            "Power",
            "DC",
            "802.3at",
            "802.3af",
            "802.3bt, Type 3",
            "802.3bt, Type 4",
            "Class"
        ]

        def get_priority_index(feature):
            # Check full match first
            if feature in priority_order:
                return priority_order.index(feature)
            
            # Check suffix match (e.g. "Power.DC" matches "DC")
            suffix = feature.split(".")[-1] if "." in feature else feature
            if suffix in priority_order:
                return priority_order.index(suffix)
                
            # Handle case-insensitive match
            for i, p in enumerate(priority_order):
                if p.lower() == feature.lower() or p.lower() == suffix.lower():
                    return i
            
            return 9999 # Low priority

        prioritized_features = []
        
        for feature in features:
            index = get_priority_index(feature)
            prioritized_features.append((index, feature))
        
        # Sort by priority index, then alphabetically for same priority
        prioritized_features.sort(key=lambda x: (x[0], x[1]))
        sorted_prioritized = [x[1] for x in prioritized_features]
        
        return sorted_prioritized
    
    sorted_features = sort_features(all_features)
    
    # Build matrix
    matrix = {}
    for feature in sorted_features:
        row_values = []
        for device_features in all_device_features:
            value = device_features.get(feature, "N/A")
            row_values.append(value)
        matrix[feature] = row_values
        
    return success(
        data={
            "devices": [
                {
                    "id": str(d["_id"]), 
                    "name": d.get("name") or (d.get("display", {}).get("Product")) or "Unknown Device",
                    "category": d.get("category"),
                    "brand": d.get("brand"),
                    "image": d.get("image") or (d.get("images") or [None])[0],
                    "display": d.get("display", {})
                } 
                for d in devices
            ],
            "matrix": matrix
        },
        message="So sánh thành công"
    )
