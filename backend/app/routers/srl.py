# app/routers/srl.py
import asyncio
import hashlib
import json
import secrets
import logging
from typing import Any, List, Optional, Dict
import re
from fastapi import APIRouter, UploadFile, File, Depends, HTTPException, Form, Query, Body, Request
from fastapi.responses import Response, StreamingResponse
from app.core.response import success, APIResponse
from app.core.database import get_database
from app.dependencies import get_current_user
from app.core.auth import require_permissions, require_client_portal_read_access
from app.services.csv_parser import parse_csv_to_json
from app.schemas.device import DeviceResponse, DeviceUpdate, DeviceBase
from app.schemas.service_action import ServiceActionCreate, ServiceActionUpdate, ServiceActionResponse
from app.services.notification_service import (
    create_crud_notification,
    create_notification,
    ensure_expiry_notifications,
    publish_srl_devices_changed,
    scan_all_devices_for_expiry_notifications,
)
from app.services.expiry_email_service import queue_expiry_email_for_data_change, queue_immediate_crud_notification
from app.models.notification import NotificationAction, NotificationModule, NotificationType
from datetime import datetime, date, timedelta
from bson import ObjectId
from app.core.config import settings
from app.core.security import validate_lookup_query, lookup_limiter, get_client_ip

router = APIRouter()
LOOKUP_SESSION_COOKIE = "lookup_session"
logger = logging.getLogger(__name__)

_expiring_count_cache: Optional[Dict[str, int]] = None
_expiring_count_cache_updated_at: Optional[datetime] = None
_expiring_count_cache_lock = asyncio.Lock()

def build_slug(value: str) -> str:
    return re.sub(r"[^a-z0-9-]", "", re.sub(r"\s+", "-", value.strip().lower()))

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

def get_note_key_and_value(display: Optional[Dict[str, Any]]) -> tuple[Optional[str], Optional[Any]]:
    if not isinstance(display, dict):
        return None, None
    for key, value in display.items():
        if str(key).strip().lower() == "note":
            return key, value
    return None, None


def _parse_date_safe(value: Any) -> Optional[datetime]:
    if not value:
        return None
    if isinstance(value, datetime):
        return value

    raw = str(value).strip()
    for fmt in ("%Y-%m-%d", "%d/%m/%Y", "%Y/%m/%d"):
        try:
            return datetime.strptime(raw, fmt)
        except ValueError:
            continue
    return None


def _days_remaining(end_date_value: Any) -> Optional[int]:
    parsed = _parse_date_safe(end_date_value)
    if not parsed:
        return None
    today = datetime.utcnow().date()
    return (parsed.date() - today).days


async def _is_smtp_service_enabled(db) -> bool:
    config = await db["smtp_config"].find_one({}, {"enabled": 1})
    return bool(config and config.get("enabled", False))


async def _get_expiring_count(db) -> Dict[str, int]:
    cursor = db["srl_devices"].find({}, {"display": 1})
    devices = await cursor.to_list(length=100000)

    within_30 = 0
    within_90 = 0
    within_180 = 0
    expired_count = 0
    for device in devices:
        display = device.get("display") if isinstance(device.get("display"), dict) else {}
        end_value = display.get("End Date") or display.get("end_date")
        days = _days_remaining(end_value)
        if days is None:
            continue
        if days < 0:
            expired_count += 1
        elif days <= 30:
            within_30 += 1
        elif days <= 90:
            within_90 += 1
        elif days <= 180:
            within_180 += 1

    count = within_30 + within_90 + within_180
    return {
        "count": count,
        "within_30": within_30,
        "within_90": within_90,
        "within_180": within_180,
        "expired_count": expired_count,
    }


async def _get_expiring_count_cached(db, force_refresh: bool = False) -> Dict[str, int]:
    global _expiring_count_cache
    global _expiring_count_cache_updated_at

    ttl_seconds = max(5, int(getattr(settings, "EXPIRING_COUNT_CACHE_TTL_SECONDS", 60)))
    now = datetime.utcnow()

    if (
        not force_refresh
        and _expiring_count_cache is not None
        and _expiring_count_cache_updated_at is not None
        and (now - _expiring_count_cache_updated_at).total_seconds() < ttl_seconds
    ):
        return dict(_expiring_count_cache)

    async with _expiring_count_cache_lock:
        now = datetime.utcnow()
        if (
            not force_refresh
            and _expiring_count_cache is not None
            and _expiring_count_cache_updated_at is not None
            and (now - _expiring_count_cache_updated_at).total_seconds() < ttl_seconds
        ):
            return dict(_expiring_count_cache)

        fresh_stats = await _get_expiring_count(db)
        _expiring_count_cache = fresh_stats
        _expiring_count_cache_updated_at = now
        return dict(fresh_stats)


def _hash_lookup_session_token(raw_token: str) -> str:
    return hashlib.sha256(raw_token.encode("utf-8")).hexdigest()


async def _validate_lookup_session(request: Request, db) -> tuple[bool, str]:
    raw_token = request.cookies.get(LOOKUP_SESSION_COOKIE)
    if not raw_token:
        return False, "Missing lookup session cookie."

    session_hash = _hash_lookup_session_token(raw_token)
    now = datetime.utcnow()
    session_doc = await db["public_lookup_sessions"].find_one({
        "session_hash": session_hash,
    })
    
    if not session_doc:
        return False, "Session not found or invalid."
    
    if session_doc.get("expires_at") and session_doc["expires_at"] < now:
        return False, "Lookup session has expired."

    await db["public_lookup_sessions"].update_one(
        {"session_hash": session_hash},
        {"$set": {"last_seen_at": now, "expires_at": now + timedelta(minutes=settings.LOOKUP_SESSION_TTL_MINUTES)}}
    )
    return True, "OK"


async def _issue_lookup_session_cookie(response: Response, db) -> None:
    raw_token = secrets.token_urlsafe(32)
    session_hash = _hash_lookup_session_token(raw_token)
    now = datetime.utcnow()
    expires_at = now + timedelta(minutes=settings.LOOKUP_SESSION_TTL_MINUTES)

    await db["public_lookup_sessions"].insert_one({
        "session_hash": session_hash,
        "created_at": now,
        "last_seen_at": now,
        "expires_at": expires_at,
    })

    response.set_cookie(
        key=LOOKUP_SESSION_COOKIE,
        value=raw_token,
        max_age=settings.LOOKUP_SESSION_TTL_MINUTES * 60,
        httponly=True,
        secure=not settings.DEBUG_MODE,
        samesite="none" if not settings.DEBUG_MODE else "lax",
        path="/",
    )

# ... (Upload Endpoint - Keep existing)

@router.post("/import/save", response_model=APIResponse[Any])
async def save_import(
    payload: Any = Body(...),
    current_user = Depends(require_permissions(["devices.manage"]))
) -> Any:
    db = get_database()
    
    items = payload if isinstance(payload, list) else [payload]
    results = []
    note_updated_devices: List[str] = []
    note_change_details: List[Dict[str, str]] = []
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
            continue # Skip invalid items
            
        device_doc = {
            "name": device_name,
            "display": item.get("display", item.get("specs", {})),
            "spec_order": item.get("spec_order", []),
            "images": item.get("images", []),
            "image": item.get("image") or (item.get("images")[0] if item.get("images") else None),
            "updated_at": datetime.now()
        }

        # Validate dates
        display_data = device_doc.get("display", {})
        if display_data:
            start_date_raw = display_data.get("start_date") or display_data.get("Start Date")
            end_date_raw = display_data.get("end_date") or display_data.get("End Date")
            
            def parse_date(d_str):
                if not d_str: return None
                for fmt in ("%Y-%m-%d", "%d/%m/%Y", "%Y/%m/%d"):
                    try:
                        return datetime.strptime(str(d_str), fmt)
                    except ValueError:
                        continue
                return None

            s_date = parse_date(start_date_raw)
            e_date = parse_date(end_date_raw)

            # Validating only logical consistency (End > Start), allowing past dates for imports
            if s_date and e_date and e_date < s_date:
                 raise HTTPException(status_code=400, detail=f"Device '{device_name}': End date must be after start date")

        service_status = item.get("service_status")
        if service_status:
            device_doc["service_status"] = service_status
        else:
            device_doc["service_status"] = "normal"
        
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
        
        # Check duplicate by name OR by Serial Number
        incoming_sn = None
        if isinstance(display_data, dict):
            raw_sn = display_data.get("Serial Number") or display_data.get("serial_number") or display_data.get("SERIAL NUMBER")
            if raw_sn:
                incoming_sn = str(raw_sn).strip()

        lookup_conditions = [{"name": device_name}]
        if incoming_sn:
            lookup_conditions.append({"display.Serial Number": incoming_sn})
            lookup_conditions.append({"display.serial_number": incoming_sn})
            lookup_conditions.append({"display.SERIAL NUMBER": incoming_sn})

        existing = await db["srl_devices"].find_one({"$or": lookup_conditions})
        
        if existing:
            # Preserve existing image/images if incoming item doesn't provide new ones
            if not item.get("images") and not item.get("image"):
                if "images" in existing:
                    device_doc["images"] = existing.get("images", [])
                if "image" in existing:
                    device_doc["image"] = existing.get("image")

            # Preserve note edited on web: do not overwrite existing non-empty note from import.
            existing_display = existing.get("display") if isinstance(existing.get("display"), dict) else {}
            incoming_display = device_doc.get("display") if isinstance(device_doc.get("display"), dict) else {}

            existing_note_key, existing_note_val = get_note_key_and_value(existing_display)
            incoming_note_key, _ = get_note_key_and_value(incoming_display)

            if isinstance(existing_note_val, str):
                should_preserve_note = bool(existing_note_val.strip())
            else:
                should_preserve_note = existing_note_val is not None

            if should_preserve_note and existing_note_key:
                target_note_key = incoming_note_key or existing_note_key
                incoming_display[target_note_key] = existing_note_val

                if target_note_key not in device_doc.get("spec_order", []):
                    device_doc["spec_order"] = [*device_doc.get("spec_order", []), target_note_key]

                device_doc["display"] = incoming_display

            _, final_note_val = get_note_key_and_value(device_doc.get("display"))
            if existing_note_val != final_note_val:
                note_updated_devices.append(device_name)
                note_change_details.append({
                    "field": f"{device_name} / Note",
                    "from": "" if existing_note_val is None else str(existing_note_val),
                    "to": "" if final_note_val is None else str(final_note_val),
                })

            await db["srl_devices"].update_one(
                {"_id": existing["_id"]},
                {"$set": device_doc}
            )
            action = "Updated"
        else:
            device_doc["created_at"] = datetime.now()
            await db["srl_devices"].insert_one(device_doc)
            action = "Created"
            
        results.append({
            "name": device_name,
            "action": action,
            "serial": incoming_sn,
            "is_duplicate_serial": bool(existing and incoming_sn),
        })

    if results:
        await publish_srl_devices_changed("imported")
        asyncio.create_task(scan_all_devices_for_expiry_notifications())
    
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

    if note_updated_devices:
        await create_notification(
            type=NotificationType.SUCCESS,
            action=NotificationAction.UPDATE,
            module=NotificationModule.DEVICES,
            title="Device Notes Updated",
            message=f"Updated notes for {len(note_updated_devices)} device(s)",
            user_id=user_id,
            metadata={
                "title_translation_key": "admin.notifications.note_update_title",
                "translation_key": "admin.notifications.note_update_message",
                "translation_params": {
                    "count": len(note_updated_devices),
                    "devices": note_updated_devices[:10],
                },
                "devices": note_updated_devices[:10],
                "changes": note_change_details[:10],
                "note_changes": [
                    {
                        "device": d["field"].replace(" / Note", ""),
                        "from": d["from"],
                        "to": d["to"],
                    }
                    for d in note_change_details[:10]
                ],
            }
        )
    
    # Activity Log
    from app.services.logger import activity_logger
    await activity_logger.log_activity(
        action="IMPORT_DEVICES",
        user={"id": str(current_user.id) if hasattr(current_user, 'id') else str(current_user.get('_id')), "email": current_user.email if hasattr(current_user, 'email') else current_user.get('email')},
        target="BATCH_IMPORT",
        details={"count": len(results), "items": [r["name"] for r in results[:10]]} # Log first 10 names
    )

    if results and await _is_smtp_service_enabled(db):
        # Only send ONE consolidated notification with the attachment
        user_email = current_user.email if hasattr(current_user, "email") else current_user.get("email", "Unknown")
        queue_immediate_crud_notification(
            action_title="Imported Devices",
            resource_name=f"{len(results)} device(s)",
            actor_email=user_email,
            include_srl_export=True
        )

    created_count = sum(1 for r in results if r["action"] == "Created")
    updated_count = sum(1 for r in results if r["action"] == "Updated")
    duplicate_serials = [r["serial"] for r in results if r.get("serial") and r.get("is_duplicate_serial")]
    duplicate_serials_unique = list(dict.fromkeys(duplicate_serials))

    if updated_count > 0:
        message = f"Đã nhập {created_count} thiết bị mới và cập nhật {updated_count} thiết bị trùng Serial Number/Tên."
    else:
        message = f"Đã nhập thành công {created_count} thiết bị."

    return success(
        data={
            "items": results,
            "created_count": created_count,
            "updated_count": updated_count,
            "duplicate_serials": duplicate_serials_unique,
        },
        message=message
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
                            
                            specs[key] = val
                            
            return {
                "name": name,
                "display": specs,
                "spec_order": list(specs.keys()),
                "image": data.get("image"),
                "images": data.get("images", [])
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
    current_user = Depends(require_permissions(["prompts.manage"]))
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
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@router.get("/devices", response_model=APIResponse[List[DeviceResponse]])
async def get_devices(
    skip: int = 0,
    limit: int = 10000,
    search: Optional[str] = None,
    brand_id: Optional[str] = None,
    category_id: Optional[str] = None,
    current_user = Depends(require_client_portal_read_access(["devices.manage"]))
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
        # High-performance Text Search replacing multi-field regex iteration
        query["$text"] = {"$search": search}
        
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
        
    cursor = db["srl_devices"].find(query).skip(skip).limit(limit)
    devices = await cursor.to_list(length=limit)
    return success(data=devices, message="Lấy danh sách thiết bị thành công")


@router.get("/devices/count", response_model=APIResponse[Dict[str, int]])
async def get_devices_count(
    search: Optional[str] = None,
    brand_id: Optional[str] = None,
    category_id: Optional[str] = None,
    current_user = Depends(require_client_portal_read_access(["devices.manage"]))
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
        # High-performance Text Search replacing multi-field regex iteration
        query["$text"] = {"$search": search}
        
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
    
    count = await db["srl_devices"].count_documents(query)
    return success(data={"count": count}, message="Lấy số lượng thiết bị thành công")


@router.get("/devices/expiring-count", response_model=APIResponse[Dict[str, Any]])
async def get_expiring_devices_count(
    current_user = Depends(require_permissions(["devices.manage"]))
) -> Any:
    """Get expiring devices stats for 180/90/30 day milestones."""
    db = get_database()
    stats = await _get_expiring_count_cached(db)
    return success(
        data={
            "count": stats["count"],
            "milestones": {
                "within_30": stats["within_30"],
                "within_90": stats["within_90"],
                "within_180": stats["within_180"],
            },
            "expired_count": stats["expired_count"],
        },
        message="Lấy số lượng thiết bị sắp hết hạn thành công"
    )


@router.get("/devices/expiring-count/stream")
async def stream_expiring_devices_count(
    request: Request,
    current_user = Depends(require_permissions(["devices.manage"]))
):
    """Stream expiring devices count via SSE for client layout badge."""
    db = get_database()

    async def event_generator():
        last_payload: Optional[Dict[str, Any]] = None
        heartbeat_seconds = 0
        client_ip = request.client.host if request.client else "unknown"

        logger.debug("SSE client connected from %s for expiring-count", client_ip)
        yield "retry: 10000\n"
        yield "event: connected\ndata: {}\n\n"

        try:
            while True:
                if await request.is_disconnected():
                    logger.debug("SSE client disconnected: %s", client_ip)
                    break

                stats = await _get_expiring_count_cached(db)
                payload = {
                    "count": stats["count"],
                    "milestones": {
                        "within_30": stats["within_30"],
                        "within_90": stats["within_90"],
                        "within_180": stats["within_180"],
                    },
                    "expired_count": stats["expired_count"],
                }
                if payload != last_payload:
                    last_payload = payload
                    logger.debug("SSE push expiring_count=%s to %s", payload["count"], client_ip)
                    yield f"event: expiring_count\ndata: {json.dumps(payload)}\n\n"

                await asyncio.sleep(60)
                heartbeat_seconds += 60
                if heartbeat_seconds >= 120:
                    heartbeat_seconds = 0
                    yield ": keep-alive\n\n"
        except asyncio.CancelledError:
            logger.debug("SSE task cancelled for %s", client_ip)
        except Exception as e:
            logger.warning("SSE error for %s: %s", client_ip, str(e))

    headers = {
        "Content-Type": "text/event-stream",
        "Cache-Control": "no-cache, no-transform, must-revalidate",
        "Connection": "keep-alive",
        "X-Accel-Buffering": "no",
        "Access-Control-Allow-Origin": request.headers.get("Origin", "*"),
        "Access-Control-Allow-Credentials": "true",
    }

    return StreamingResponse(event_generator(), media_type="text/event-stream", headers=headers)

@router.get("/devices/{device_id}", response_model=APIResponse[DeviceResponse])
async def get_device_detail(
    device_id: str,
    current_user = Depends(require_permissions(["devices.manage"]))
) -> Any:
    db = get_database()
    device = await db["srl_devices"].find_one({"_id": ObjectId(device_id)})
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
    existing_device = await db["srl_devices"].find_one({"_id": ObjectId(device_id)})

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
    
    # Auto-sync 'image' if 'images' is being updated
    if "images" in update_data:
        images = update_data["images"]
        if isinstance(images, list) and len(images) > 0:
            update_data["image"] = images[0]
        elif images == []: # Explicitly cleared
            update_data["image"] = None
            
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


        if "display" in update_data and isinstance(update_data["display"], dict):
            old_display = existing_device.get("display") or {}
            for key, new_val in update_data["display"].items():
                old_val = old_display.get(key)
                if old_val != new_val:
                    changes.append({
                        "field": str(key),
                        "from": normalize_value(old_val),
                        "to": normalize_value(new_val)
                    })

    update_data["updated_at"] = datetime.now()
    
    result = await db["srl_devices"].update_one(
        {"_id": ObjectId(device_id)},
        {"$set": update_data}
    )
    
    if result.matched_count == 0:
        raise HTTPException(status_code=404, detail="Device not found")

    await publish_srl_devices_changed("updated", device_id)
    
    # Get device name for notification
    device = await db["srl_devices"].find_one({"_id": ObjectId(device_id)})
    if device:
        asyncio.create_task(ensure_expiry_notifications([device]))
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

    if await _is_smtp_service_enabled(db):
        # Only send ONE consolidated notification with the attachment
        user_email = current_user.email if hasattr(current_user, "email") else current_user.get("email", "Unknown")
        queue_immediate_crud_notification(
            action_title="Device Updated",
            resource_name=device_name,
            actor_email=user_email,
            changes=changes,
            include_srl_export=True
        )

    return success(message="Device updated successfully")

@router.delete("/devices/{device_id}", response_model=APIResponse[dict])
async def delete_device(
    device_id: str,
    current_user = Depends(require_permissions(["devices.manage"]))
) -> Any:
    db = get_database()
    
    # Get device name before deletion
    device = await db["srl_devices"].find_one({"_id": ObjectId(device_id)})
    device_name = device.get("name", "Device") if device else "Device"
    
    result = await db["srl_devices"].delete_one({"_id": ObjectId(device_id)})
    
    if result.deleted_count == 0:
        raise HTTPException(status_code=404, detail="Device not found")

    await publish_srl_devices_changed("deleted", device_id)
    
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

    if await _is_smtp_service_enabled(db):
        # Only send ONE consolidated notification with the attachment
        user_email = current_user.email if hasattr(current_user, "email") else current_user.get("email", "Unknown")
        queue_immediate_crud_notification(
            action_title="Device Deleted",
            resource_name=device_name,
            actor_email=user_email,
            include_srl_export=True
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

    device = await db["srl_devices"].find_one({"_id": ObjectId(payload.device_id)})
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

    result = await db["service_actions"].insert_one(doc)
    doc["_id"] = result.inserted_id
    doc["device_name"] = device.get("name")
    doc["device_brand"] = device.get("brand")
    doc["device_category"] = device.get("category")

    user_id = None
    if hasattr(current_user, "id"):
        user_id = str(current_user.id)
    elif isinstance(current_user, dict):
        user_id = str(current_user.get("_id") or current_user.get("id", ""))

    await create_notification(
        type=NotificationType.SUCCESS,
        action=NotificationAction.CREATE,
        module=NotificationModule.SYSTEM,
        title="Service Schedule Created",
        message=f"Created service schedule for {device.get('name', 'Device')}",
        user_id=user_id,
        target_id=payload.device_id,
        target_name=device.get("name"),
        metadata={
            "title_translation_key": "admin.notifications.service_calendar.create_title",
            "translation_key": "admin.notifications.service_calendar.create_message",
            "translation_params": {
                "device": device.get("name", "Device"),
                "status": payload.status,
                "start_date": payload.start_date.isoformat(),
                "end_date": payload.end_date.isoformat() if payload.end_date else "",
            },
            "target_type": "service_calendar",
            "start_date": payload.start_date.isoformat(),
            "end_date": payload.end_date.isoformat() if payload.end_date else None,
            "status": payload.status,
        }
    )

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

    cursor = db["service_actions"].find(query).sort("start_date", -1)
    actions = await cursor.to_list(length=500)

    device_ids = list({str(action.get("device_id")) for action in actions if action.get("device_id")})
    device_map: Dict[str, Dict[str, Any]] = {}
    if device_ids:
        device_cursor = db["srl_devices"].find({"_id": {"$in": [ObjectId(i) for i in device_ids if ObjectId.is_valid(i)]}})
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

    existing = await db["service_actions"].find_one({"_id": ObjectId(action_id)})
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

    await db["service_actions"].update_one({"_id": ObjectId(action_id)}, {"$set": update_data})
    updated = await db["service_actions"].find_one({"_id": ObjectId(action_id)})

    device = None
    if updated and updated.get("device_id"):
        device = await db["srl_devices"].find_one({"_id": updated["device_id"]})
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

    existing = await db["service_actions"].find_one({"_id": ObjectId(action_id)})
    device = None
    if existing and existing.get("device_id"):
        device = await db["srl_devices"].find_one({"_id": existing["device_id"]})

    result = await db["service_actions"].delete_one({"_id": ObjectId(action_id)})
    if result.deleted_count == 0:
        raise HTTPException(status_code=404, detail="Service action not found")

    user_id = None
    if hasattr(current_user, "id"):
        user_id = str(current_user.id)
    elif isinstance(current_user, dict):
        user_id = str(current_user.get("_id") or current_user.get("id", ""))

    device_name = device.get("name") if device else "Device"
    start_date = existing.get("start_date").date().isoformat() if existing and existing.get("start_date") else ""
    end_date = existing.get("end_date").date().isoformat() if existing and existing.get("end_date") else ""

    await create_notification(
        type=NotificationType.WARNING,
        action=NotificationAction.DELETE,
        module=NotificationModule.SYSTEM,
        title="Service Schedule Deleted",
        message=f"Deleted service schedule for {device_name}",
        user_id=user_id,
        target_id=str(existing.get("device_id")) if existing and existing.get("device_id") else None,
        target_name=device_name,
        metadata={
            "title_translation_key": "admin.notifications.service_calendar.delete_title",
            "translation_key": "admin.notifications.service_calendar.delete_message",
            "translation_params": {
                "device": device_name,
                "status": existing.get("status") if existing else "",
                "start_date": start_date,
                "end_date": end_date,
            },
            "target_type": "service_calendar",
            "start_date": start_date,
            "end_date": end_date,
            "status": existing.get("status") if existing else None,
        }
    )

    return success(message="Service action deleted")


@router.get("/public/lookup")
async def public_lookup(
    request: Request,
    q: Optional[str] = Query(None, max_length=settings.LOOKUP_QUERY_MAX_LEN),
    email: Optional[str] = Query(None), # Honey pot field
) -> Any:
    """
    Public endpoint — Hardened against spam.
    Features: Refactored to use centralized security logic.
    """
    # ── Layer 1: Bot (Honey pot) trap ────────────────────────────────────
    if email or request.query_params.get("hp_trap"):
        raise HTTPException(status_code=403, detail="Bot interaction detected.")

    # ── Layer 2: HttpOnly session cookie ─────────────────────────────────
    db = get_database()
    is_valid, detail = await _validate_lookup_session(request, db)
    if not is_valid:
        raise HTTPException(status_code=403, detail=detail)

    # ── Layer 3: Rate limit + Ban ────────────────────────────────────────
    client_ip = get_client_ip(request)
    await lookup_limiter.check(client_ip)

    # ── Layer 4: Validate & sanitise query ────────────────────────────────
    clean_q = validate_lookup_query(q)
    if not clean_q:
        raise HTTPException(status_code=400, detail="Query is required.")

    # ── Layer 5: Database Query ──────────────────────────────────────────
    mongo_query = {"$text": {"$search": clean_q}}

    projection = {
        "_id": 0,
        "name": 1,
        "display.Serial Number": 1,
        "display.serial_number": 1,
        "display.SN": 1,
        "display.SerialNumber": 1,
        "display.start_date": 1,
        "display.Start Date": 1,
        "display.end_date": 1,
        "display.End Date": 1,
    }

    _RESULT_CAP = 50
    cursor = db["srl_devices"].find(mongo_query, projection).limit(_RESULT_CAP)
    raw_docs = await cursor.to_list(length=_RESULT_CAP)

    results = []
    for doc in raw_docs:
        display = doc.get("display") or {}
        serial = (
            display.get("Serial Number")
            or display.get("serial_number")
            or display.get("SN")
            or display.get("SerialNumber")
            or ""
        )
        raw_date = display.get("start_date") or display.get("Start Date")
        start_date_str = ""
        if raw_date:
            if hasattr(raw_date, "strftime"):
                start_date_str = raw_date.strftime("%d/%m/%Y")
            else:
                start_date_str = str(raw_date)

        raw_end_date = display.get("end_date") or display.get("End Date")
        end_date_str = ""
        if raw_end_date:
            if hasattr(raw_end_date, "strftime"):
                end_date_str = raw_end_date.strftime("%d/%m/%Y")
            else:
                end_date_str = str(raw_end_date)

        results.append({
            "serial_number": serial,
            "name": doc.get("name", ""),
            "start_date": start_date_str,
            "end_date": end_date_str,
        })

    return {"success": True, "data": results, "message": "OK"}


@router.get("/public/lookup/session")
async def public_lookup_session(
    request: Request,
    response: Response,
) -> Any:
    """Create or refresh the public lookup session cookie."""
    db = get_database()

    is_valid, _ = await _validate_lookup_session(request, db)
    if is_valid:
        return success(message="Lookup session already active")

    await _issue_lookup_session_cookie(response, db)
    return success(message="Lookup session created")
