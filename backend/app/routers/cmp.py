# app/routers/cmp.py
# Version: 3.2 - CMP Module with Notifications
from typing import Any, List, Optional, Dict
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

# ... (Upload Endpoint - Keep existing)

@router.post("/import/save", response_model=APIResponse[Any])
async def save_import(
    payload: Any = Body(...),
    current_user = Depends(require_permissions(["cmp.devices.manage"]))
) -> Any:
    db = get_database()
    
    items = payload if isinstance(payload, list) else [payload]
    results = []
    brand_cache: Dict[str, Optional[str]] = {}
    category_cache: Dict[str, Optional[str]] = {}
    
    def is_valid_objectid(id_string: str) -> bool:
        """Check if string is a valid ObjectId format"""
        try:
            ObjectId(id_string)
            return True
        except:
            return False
    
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
        
        # Handle brand - could be ID or name
        brand_value = item.get("brand_id") or item.get("brand")
        if brand_value:
            if is_valid_objectid(brand_value):
                brand_obj_id = ObjectId(brand_value)
                device_doc["brand_id"] = brand_obj_id
                if brand_value not in brand_cache:
                    brand_doc = await db["cmp_brands"].find_one({"_id": brand_obj_id}, {"name": 1})
                    brand_cache[brand_value] = brand_doc.get("name") if brand_doc else None
                if brand_cache.get(brand_value):
                    device_doc["brand"] = brand_cache[brand_value]
            else:
                device_doc["brand"] = brand_value
            
        # Handle category - could be ID or name
        category_value = item.get("category_id") or item.get("category")
        if category_value:
            if is_valid_objectid(category_value):
                category_obj_id = ObjectId(category_value)
                device_doc["category_id"] = category_obj_id
                if category_value not in category_cache:
                    category_doc = await db["cmp_categories"].find_one({"_id": category_obj_id}, {"name": 1})
                    category_cache[category_value] = category_doc.get("name") if category_doc else None
                if category_cache.get(category_value):
                    device_doc["category"] = category_cache[category_value]
            else:
                device_doc["category"] = category_value
        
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
        prompt_path = base_dir / "prompts" / "DEVICE_JSON_STANDARD_3.txt"
        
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
    current_user = Depends(require_permissions(["cmp.devices.manage"]))
) -> Any:
    db = get_database()
    query = {}
    
    def is_valid_objectid(id_string: str) -> bool:
        """Check if string is a valid ObjectId format"""
        try:
            ObjectId(id_string)
            return True
        except:
            return False
    
    if search:
        # Multi-field search: split search terms and search across multiple fields
        search_terms = search.strip().split()
        if search_terms:
            search_conditions = []
            for term in search_terms:
                term_conditions = [
                    {"name": {"$regex": term, "$options": "i"}},
                    {"brand": {"$regex": term, "$options": "i"}},
                    {"category": {"$regex": term, "$options": "i"}},
                    {"raw_data.general_info.Brand": {"$regex": term, "$options": "i"}},
                    {"raw_data.general_info.Product": {"$regex": term, "$options": "i"}},
                    {"raw_data.general_info.Product Type": {"$regex": term, "$options": "i"}},
                    {"raw_data.general_info.Switch Type": {"$regex": term, "$options": "i"}},
                    {"raw_data.general_info.Description": {"$regex": term, "$options": "i"}}
                ]
                search_conditions.append({"$or": term_conditions})
            
            # All search terms must match (AND logic between terms, OR logic within each term's fields)
            query["$and"] = search_conditions
        
    if brand_id:
        if is_valid_objectid(brand_id):
            query["brand_id"] = ObjectId(brand_id)
        else:
            query["brand"] = {"$regex": brand_id, "$options": "i"}
        
    if category_id:
        if is_valid_objectid(category_id):
            query["category_id"] = ObjectId(category_id)
        else:
            query["category"] = {"$regex": category_id, "$options": "i"}
        
    cursor = db["cmp_devices"].find(query).skip(skip).limit(limit)
    devices = await cursor.to_list(length=limit)
    return success(data=devices, message="Lấy danh sách thiết bị thành công")

@router.get("/devices/count", response_model=APIResponse[Dict[str, int]])
async def get_devices_count(
    search: Optional[str] = None,
    brand_id: Optional[str] = None,
    category_id: Optional[str] = None,
    current_user = Depends(require_permissions(["cmp.devices.manage"]))
) -> Any:
    """Get total count of devices with optional filters"""
    db = get_database()
    query = {}
    
    def is_valid_objectid(id_string: str) -> bool:
        """Check if string is a valid ObjectId format"""
        try:
            ObjectId(id_string)
            return True
        except:
            return False
    
    if search:
        # Multi-field search: split search terms and search across multiple fields
        search_terms = search.strip().split()
        if search_terms:
            search_conditions = []
            for term in search_terms:
                term_conditions = [
                    {"name": {"$regex": term, "$options": "i"}},
                    {"brand": {"$regex": term, "$options": "i"}},
                    {"category": {"$regex": term, "$options": "i"}},
                    {"raw_data.general_info.Brand": {"$regex": term, "$options": "i"}},
                    {"raw_data.general_info.Product": {"$regex": term, "$options": "i"}},
                    {"raw_data.general_info.Product Type": {"$regex": term, "$options": "i"}},
                    {"raw_data.general_info.Switch Type": {"$regex": term, "$options": "i"}},
                    {"raw_data.general_info.Description": {"$regex": term, "$options": "i"}}
                ]
                search_conditions.append({"$or": term_conditions})
            
            # All search terms must match (AND logic between terms, OR logic within each term's fields)
            query["$and"] = search_conditions
        
    if brand_id:
        if is_valid_objectid(brand_id):
            query["brand_id"] = ObjectId(brand_id)
        else:
            query["brand"] = {"$regex": brand_id, "$options": "i"}
        
    if category_id:
        if is_valid_objectid(category_id):
            query["category_id"] = ObjectId(category_id)
        else:
            query["category"] = {"$regex": category_id, "$options": "i"}
    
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
        
    update_data["updated_at"] = datetime.now()
    
    result = await db["cmp_devices"].update_one(
        {"_id": ObjectId(device_id)},
        {"$set": update_data}
    )
    
    if result.matched_count == 0:
        raise HTTPException(status_code=404, detail="Device not found")
    
    # Get device name for notification
    device = await db["cmp_devices"].find_one({"_id": ObjectId(device_id)})
    device_name = device.get("name", "Device") if device else "Device"
    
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
    
    # optimize: admin role bypass check in get_role_permissions/has_permissions usually, 
    # but here we do manual check. "admin" role usually has everything, so we can check role directly 
    # or just check permissions.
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
        """Extract all features from device using flat specs"""
        features = {}
        
        # 1. Add basic device info
        features["Brand"] = device.get("brand", "N/A")
        features["Category"] = device.get("category", "N/A")
        features["Created At"] = device.get("created_at", "N/A")
        features["Updated At"] = device.get("updated_at", "N/A")
        
        # 2. Add from flat specs (This is the Single Source of Truth for comparison now)
        # specs is already flattened from headers/general_info/specifications during import
        specs = device.get("specs", {})
        
        def add_specs(spec_dict, prefix=""):
            for k, v in spec_dict.items():
                if isinstance(v, dict):
                     # If nested (shouldn't be for standard imports, but legacy might), flatten it
                    add_specs(v, f"{prefix}{k}.")
                else:
                    # Use key directly, no prefixes unless nested
                    feature_key = f"{prefix}{k}"
                    
                    # Case-insensitive duplicate check to prevent "Brand" and "brand" both appearing
                    existing_keys_lower = {key.lower(): key for key in features.keys()}
                    feature_key_lower = feature_key.lower()
                    
                    if feature_key_lower in existing_keys_lower:
                        # Skip this key as we already have it (case-insensitive match)
                        continue
                    
                    features[feature_key] = str(v) if v is not None else "N/A"
        
        add_specs(specs)
        
        # Note: We INTENTIONALLY ignore raw_data crawling here to prevent 
        # duplicate fields (e.g. "Price" vs "General.Price").
        # The user wants a clean structure based on the imported columns.
        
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
        # Define priority order for specific keys (using suffix only or full key match)
        # We check if feature ends with these keys to handle category prefixes
        priority_order = [
            "Category",
            "Type",
            "Brand",
            "Price",
            "Description",
            "Number of Radios",
            "MIMO + Spatial Streams",
            "Spatial Streams",
            "Ports",
            "Wi-fi Alliance Certification",
            "Memory and Processor",
            "MAC Address Table Size",
            "Maximum Power Rating",
            "Power Inputs",
            "Antenna Connector",
            "Antenna",
            "Number of Internal Antennas",
            "Number of External Antennas",
            "Dimensions",
            "Weight",
            "Site"
        ]

        def get_priority_index(feature):
            # Check full match first (Case insensitive check might be safer but keys are usually standardized)
            if feature in priority_order:
                return priority_order.index(feature)
            
            # Check suffix match (e.g. "Ports.Ports" matches "Ports")
            suffix = feature.split(".")[-1] if "." in feature else feature
            if suffix in priority_order:
                return priority_order.index(suffix)
                
            # Handle strict lower case check for Site/Brand/etc if variance exists
            for i, p in enumerate(priority_order):
                if p.lower() == feature.lower() or p.lower() == suffix.lower():
                    return i
            
            return 9999 # Low priority

        prioritized_features = []
        
        for feature in features:
            index = get_priority_index(feature)
            if index < 9999:
                prioritized_features.append((index, feature))
            elif feature == "Category": # Keep Category as it's useful context
                 prioritized_features.append((1.5, feature)) # Slot after Product
        
        # Sort prioritized
        prioritized_features.sort(key=lambda x: x[0])
        sorted_prioritized = [x[1] for x in prioritized_features]
        
        # STRICT FILTERING: Only return fields in the priority list ( + Category)
        # created_at, updated_at, etc are REMOVED.
        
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
                    "name": d["name"],
                    "category": d.get("category"),
                    "brand": d.get("brand"),
                    "image": d.get("raw_data", {}).get("image") or d.get("image")
                } 
                for d in devices
            ],
            "matrix": matrix
        },
        message="So sánh thành công"
    )
