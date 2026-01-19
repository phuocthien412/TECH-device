# app/routers/cmp.py
# Version: 3.2 - CMP Module with Notifications
from typing import Any, List, Optional, Dict
from fastapi import APIRouter, UploadFile, File, Depends, HTTPException, Form, Query, Body
from app.core.response import success, APIResponse
from app.core.database import get_database
from app.dependencies import get_current_user
from app.core.auth import require_permissions
from app.services.csv_parser import parse_csv_to_json
from app.schemas.device import DeviceResponse, DeviceUpdate, DeviceBase
from app.schemas.service_action import ServiceActionCreate, ServiceActionUpdate, ServiceActionResponse
from app.services.notification_service import create_crud_notification, create_notification
from app.models.notification import NotificationAction, NotificationModule, NotificationType
from datetime import datetime, date
from bson import ObjectId

router = APIRouter()

# Helper to normalize date into datetime (midnight UTC)
def to_datetime(value: date) -> datetime:
    return datetime.combine(value, datetime.min.time())

def normalize_action(doc: Dict[str, Any]) -> Dict[str, Any]:
    if not doc:
        return doc
    if "_id" in doc:
        doc["_id"] = str(doc["_id"])
    if "device_id" in doc:
        doc["device_id"] = str(doc["device_id"])
    return doc

# ... (Upload Endpoint - Keep existing)

@router.post("/import/save", response_model=APIResponse[Any])
async def save_import(
    payload: Any = Body(...),
    current_user = Depends(require_permissions(["devices.manage"]))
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

        service_status = item.get("service_status")
        if service_status:
            device_doc["service_status"] = service_status
        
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
        user_id=user_id
    )
    
    # Activity Log
    from app.services.logger import activity_logger
    await activity_logger.log_activity(
        action="IMPORT_DEVICES",
        user={"id": str(current_user.id) if hasattr(current_user, 'id') else str(current_user.get('_id')), "email": current_user.email if hasattr(current_user, 'email') else current_user.get('email')},
        target="BATCH_IMPORT",
        details={"count": len(results), "items": [r["name"] for r in results[:10]]} # Log first 10 names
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
    current_user = Depends(require_permissions(["devices.manage"]))  # Only admin/manager/staff can preview imports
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
        import os
        from pathlib import Path
        
        base_dir = Path(__file__).resolve().parent.parent
        prompt_path = base_dir / "prompts" / "DEVICE_JSON_STANDARD_2.txt"
        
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
    await ensure_expiry_notifications(devices)
    return success(data=devices, message="Lấy danh sách thiết bị thành công")


async def ensure_expiry_notifications(devices: List[Dict[str, Any]]) -> None:
    """Create notifications when devices are nearing expiry thresholds."""
    db = get_database()
    thresholds = [90, 10]
    today = datetime.now().date()

    for device in devices:
        specs = device.get("specs") or {}
        if not isinstance(specs, dict):
            continue

        end_date_value = specs.get("End Date") or specs.get("end_date")
        if not end_date_value:
            continue

        try:
            expiry_date = datetime.fromisoformat(str(end_date_value)).date()
        except Exception:
            continue

        days_left = (expiry_date - today).days
        if days_left not in thresholds:
            continue

        device_id = str(device.get("_id") or "")
        if not device_id:
            continue

        existing = await db["notifications"].find_one({
            "module": NotificationModule.DEVICES.value,
            "target_id": device_id,
            "metadata.threshold": days_left
        })
        if existing:
            continue

        name = device.get("name") or specs.get("Product Model") or "Thiết bị"
        await create_notification(
            type=NotificationType.WARNING,
            action=NotificationAction.STATUS_CHANGE,
            module=NotificationModule.DEVICES,
            title=f"{name} sắp hết hạn",
            message=f"Thiết bị còn {days_left} ngày nữa hết hạn.",
            target_id=device_id,
            target_name=name,
            metadata={"threshold": days_left}
        )

@router.get("/devices/count", response_model=APIResponse[Dict[str, int]])
async def get_devices_count(
    search: Optional[str] = None,
    brand_id: Optional[str] = None,
    category_id: Optional[str] = None,
    current_user = Depends(get_current_user)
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
    current_user = Depends(require_permissions(["devices.manage"]))
) -> Any:
    db = get_database()
    existing_device = await db["cmp_devices"].find_one({"_id": ObjectId(device_id)})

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
        
    def normalize_value(value: Any) -> str:
        if value is None:
            return ""
        if isinstance(value, list):
            return ", ".join(normalize_value(v) for v in value)
        if isinstance(value, dict):
            import json
            return json.dumps(value, ensure_ascii=True)
        return str(value)

    changes: List[Dict[str, str]] = []
    if existing_device:
        for field, label in (
            ("name", "Name"),
            ("brand", "Brand"),
            ("category", "Category"),
            ("service_status", "Service status"),
        ):
            if field in update_data and existing_device.get(field) != update_data.get(field):
                changes.append({
                    "field": label,
                    "from": normalize_value(existing_device.get(field)),
                    "to": normalize_value(update_data.get(field))
                })

        if "specs" in update_data and isinstance(update_data["specs"], dict):
            old_specs = existing_device.get("specs") or {}
            for key, new_val in update_data["specs"].items():
                old_val = old_specs.get(key)
                if old_val != new_val:
                    changes.append({
                        "field": str(key),
                        "from": normalize_value(old_val),
                        "to": normalize_value(new_val)
                    })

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
        user_id=user_id,
        metadata={"changes": changes} if changes else None
    )

    # Activity Log
    from app.services.logger import activity_logger
    await activity_logger.log_activity(
        action="UPDATE_DEVICE",
        user={"id": str(current_user.id) if hasattr(current_user, 'id') else str(current_user.get('_id')), "email": current_user.email if hasattr(current_user, 'email') else current_user.get('email')},
        target=device_id,
        details={"device_name": device_name, "changes": changes}
    )
        
    return success(message="Device updated successfully")

@router.delete("/devices/{device_id}", response_model=APIResponse[dict])
async def delete_device(
    device_id: str,
    current_user = Depends(require_permissions(["devices.manage"]))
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


@router.post("/service-actions", response_model=APIResponse[ServiceActionResponse])
async def create_service_action(
    payload: ServiceActionCreate,
    current_user = Depends(require_permissions(["service.calendar.manage"]))
) -> Any:
    db = get_database()

    if not ObjectId.is_valid(payload.device_id):
        raise HTTPException(status_code=400, detail="Invalid device_id")

    device = await db["cmp_devices"].find_one({"_id": ObjectId(payload.device_id)})
    if not device:
        raise HTTPException(status_code=404, detail="Device not found")

    today = datetime.utcnow().date()
    if payload.start_date < today:
        raise HTTPException(status_code=400, detail="Start date cannot be in the past")
    if payload.end_date and payload.end_date < payload.start_date:
        raise HTTPException(status_code=400, detail="End date must be on or after start date")

    doc = {
        "device_id": ObjectId(payload.device_id),
        "status": payload.status,
        "start_date": to_datetime(payload.start_date),
        "end_date": to_datetime(payload.end_date) if payload.end_date else None,
        "created_at": datetime.utcnow(),
        "updated_at": datetime.utcnow(),
    }

    result = await db["cmp_service_actions"].insert_one(doc)
    doc["_id"] = result.inserted_id
    doc["device_name"] = device.get("name")
    doc["device_brand"] = device.get("brand")
    doc["device_category"] = device.get("category")

    return success(data=normalize_action(doc), message="Service action created")


@router.get("/service-actions", response_model=APIResponse[List[ServiceActionResponse]])
async def list_service_actions(
    device_id: Optional[str] = Query(None),
    start_date: Optional[str] = Query(None),
    end_date: Optional[str] = Query(None),
    current_user = Depends(require_permissions(["service.calendar.manage"]))
) -> Any:
    db = get_database()
    query: Dict[str, Any] = {}

    if device_id:
        if not ObjectId.is_valid(device_id):
            raise HTTPException(status_code=400, detail="Invalid device_id")
        query["device_id"] = ObjectId(device_id)

    parsed_start: Optional[date] = None
    parsed_end: Optional[date] = None

    if start_date:
        try:
            parsed_start = date.fromisoformat(start_date)
        except ValueError:
            raise HTTPException(status_code=400, detail="Invalid start_date")

    if end_date:
        try:
            parsed_end = date.fromisoformat(end_date)
        except ValueError:
            raise HTTPException(status_code=400, detail="Invalid end_date")

    if parsed_start or parsed_end:
        if parsed_start and parsed_end:
            query["$or"] = [
                {"start_date": {"$gte": to_datetime(parsed_start), "$lte": to_datetime(parsed_end)}},
                {"end_date": {"$gte": to_datetime(parsed_start), "$lte": to_datetime(parsed_end)}},
                {"start_date": {"$lte": to_datetime(parsed_start)}, "end_date": {"$gte": to_datetime(parsed_end)}},
            ]
        elif parsed_start:
            query["$or"] = [
                {"start_date": {"$gte": to_datetime(parsed_start)}},
                {"end_date": {"$gte": to_datetime(parsed_start)}},
            ]
        else:
            query["$or"] = [
                {"start_date": {"$lte": to_datetime(parsed_end)}},
                {"end_date": {"$lte": to_datetime(parsed_end)}},
            ]

    cursor = db["cmp_service_actions"].find(query).sort("start_date", -1)
    actions = await cursor.to_list(length=500)

    device_ids = list({str(action.get("device_id")) for action in actions if action.get("device_id")})
    device_map: Dict[str, Dict[str, Any]] = {}
    if device_ids:
        device_cursor = db["cmp_devices"].find({"_id": {"$in": [ObjectId(i) for i in device_ids if ObjectId.is_valid(i)]}})
        devices = await device_cursor.to_list(length=len(device_ids))
        device_map = {str(d.get("_id")): d for d in devices}

    normalized = []
    for action in actions:
        device = device_map.get(str(action.get("device_id")))
        if device:
            action["device_name"] = device.get("name")
            action["device_brand"] = device.get("brand")
            action["device_category"] = device.get("category")
        normalized.append(normalize_action(action))

    return success(data=normalized, message="Service actions loaded")


@router.put("/service-actions/{action_id}", response_model=APIResponse[ServiceActionResponse])
async def update_service_action(
    action_id: str,
    payload: ServiceActionUpdate,
    current_user = Depends(require_permissions(["service.calendar.manage"]))
) -> Any:
    db = get_database()

    if not ObjectId.is_valid(action_id):
        raise HTTPException(status_code=400, detail="Invalid action_id")

    existing = await db["cmp_service_actions"].find_one({"_id": ObjectId(action_id)})
    if not existing:
        raise HTTPException(status_code=404, detail="Service action not found")

    today = datetime.utcnow().date()
    start_date_value = payload.start_date or (existing.get("start_date").date() if existing.get("start_date") else None)
    end_date_value = payload.end_date or (existing.get("end_date").date() if existing.get("end_date") else None)

    if start_date_value and start_date_value < today:
        raise HTTPException(status_code=400, detail="Start date cannot be in the past")
    if start_date_value and end_date_value and end_date_value < start_date_value:
        raise HTTPException(status_code=400, detail="End date must be on or after start date")

    update_data: Dict[str, Any] = {"updated_at": datetime.utcnow()}
    if payload.status is not None:
        update_data["status"] = payload.status
    if payload.start_date is not None:
        update_data["start_date"] = to_datetime(payload.start_date)
    if payload.end_date is not None:
        update_data["end_date"] = to_datetime(payload.end_date)

    await db["cmp_service_actions"].update_one({"_id": ObjectId(action_id)}, {"$set": update_data})
    updated = await db["cmp_service_actions"].find_one({"_id": ObjectId(action_id)})

    device = None
    if updated and updated.get("device_id"):
        device = await db["cmp_devices"].find_one({"_id": updated["device_id"]})
    if updated and device:
        updated["device_name"] = device.get("name")
        updated["device_brand"] = device.get("brand")
        updated["device_category"] = device.get("category")

    return success(data=normalize_action(updated), message="Service action updated")


@router.delete("/service-actions/{action_id}", response_model=APIResponse[dict])
async def delete_service_action(
    action_id: str,
    current_user = Depends(require_permissions(["service.calendar.manage"]))
) -> Any:
    db = get_database()

    if not ObjectId.is_valid(action_id):
        raise HTTPException(status_code=400, detail="Invalid action_id")

    result = await db["cmp_service_actions"].delete_one({"_id": ObjectId(action_id)})
    if result.deleted_count == 0:
        raise HTTPException(status_code=404, detail="Service action not found")

    return success(message="Service action deleted")
