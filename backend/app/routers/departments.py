# app/routers/departments.py
from fastapi import APIRouter, Depends, HTTPException, Body
import re
from typing import Any, List
from datetime import datetime
from bson import ObjectId

from app.core.response import success, APIResponse
from app.core.database import get_database
from app.core.auth import require_permissions, has_permissions, get_current_access_scope
from app.dependencies import get_current_user
from app.models.department import DepartmentCreate, DepartmentUpdate
from app.services.logger import activity_logger
from app.models.notification import NotificationAction, NotificationModule
from app.services.notification_service import create_crud_notification

router = APIRouter()

@router.get("", response_model=APIResponse[List[dict]])
async def list_departments(
    search: str | None = None,
    db = Depends(get_database),
    current_user = Depends(require_permissions(["departments.manage"]))
) -> Any:
    """
    Get all departments.
    """
    scope = await get_current_access_scope(current_user, db)
    query = {}
    if search:
        query["$text"] = {"$search": search}
    if scope["department_id"] and not scope["is_admin"]:
        try:
            query["_id"] = ObjectId(scope["department_id"])
        except Exception:
            return success(data=[], message="Successfully fetched departments")
        
    cursor = db["departments"].find(query)
    depts = await cursor.to_list(length=1000)
    
    # Enrich with role count
    for d in depts:
        if "_id" in d:
            d["_id"] = str(d["_id"])
        
        # Count roles in this department
        role_count = await db["roles"].count_documents({"department_id": str(d["_id"])})
        d["role_count"] = role_count

    return success(data=depts, message="Successfully fetched departments")

@router.post("", response_model=APIResponse[dict])
async def create_department(
    payload: DepartmentCreate,
    db = Depends(get_database),
    current_user = Depends(require_permissions(["departments.manage"])) # Updated permission
) -> Any:
    existing = None
    if payload.code:
        existing = await db["departments"].find_one({"code": payload.code})
        if existing:
            raise HTTPException(status_code=400, detail="Department code already exists")
    else:
        # Auto-generate code starting PB0001
        # Find latest code matching PBxxxx
        latest_dept = await db["departments"].find_one(
            {"code": {"$regex": "^PB\\d{4}$"}},
            sort=[("code", -1)]
        )
        
        if latest_dept:
            latest_code = latest_dept["code"]
            try:
                # Extract number
                num_str = latest_code[2:]
                next_num = int(num_str) + 1
                payload.code = f"PB{next_num:04d}"
            except:
                payload.code = "PB0001"
        else:
            payload.code = "PB0001"
    
    doc = payload.model_dump()
    doc["created_at"] = datetime.utcnow()
    doc["updated_at"] = datetime.utcnow()
    
    result = await db["departments"].insert_one(doc)
    doc["_id"] = str(result.inserted_id)

    # Activity Log
    await activity_logger.log_activity(
        action="CREATE_DEPARTMENT",
        user={"id": str(current_user.id) if hasattr(current_user, 'id') else str(current_user.get('_id')), "email": current_user.email if hasattr(current_user, 'email') else current_user.get('email')},
        target=payload.code,
        details={"name": payload.name}
    )
    
    # Notification
    await create_crud_notification(
        action=NotificationAction.CREATE,
        module=NotificationModule.SYSTEM, # or HRM if available
        resource_name="Department",
        resource_id=doc["_id"],
        user_id=str(current_user.id) if hasattr(current_user, 'id') else str(current_user.get('_id')),
        additional_info=f"Code: {payload.code}"
    )

    return success(data=doc, message="Department created successfully")

@router.put("/{dept_id}", response_model=APIResponse[dict])
async def update_department(
    dept_id: str,
    payload: DepartmentUpdate,
    db = Depends(get_database),
    current_user = Depends(require_permissions(["departments.manage"]))
) -> Any:
    try:
        oid = ObjectId(dept_id)
    except:
        raise HTTPException(status_code=400, detail="Invalid ID")

    update_data = payload.model_dump(exclude_unset=True)
    if not update_data:
        return success(message="No changes")
    
    update_data["updated_at"] = datetime.utcnow()
    
    result = await db["departments"].update_one(
        {"_id": oid},
        {"$set": update_data}
    )
    
    if result.matched_count == 0:
        raise HTTPException(status_code=404, detail="Department not found")
        
    dept = await db["departments"].find_one({"_id": oid})
    dept["_id"] = str(dept["_id"])

    # Activity Log
    await activity_logger.log_activity(
        action="UPDATE_DEPARTMENT",
        user={"id": str(current_user.id) if hasattr(current_user, 'id') else str(current_user.get('_id')), "email": current_user.email if hasattr(current_user, 'email') else current_user.get('email')},
        target=dept["code"],
        details={"changes": update_data}
    )

    # Notification
    await create_crud_notification(
        action=NotificationAction.UPDATE,
        module=NotificationModule.SYSTEM,
        resource_name="Department",
        resource_id=dept["_id"],
        user_id=str(current_user.id) if hasattr(current_user, 'id') else str(current_user.get('_id')),
    )

    return success(data=dept, message="Department updated successfully")

@router.delete("/{dept_id}", response_model=APIResponse[dict])
async def delete_department(
    dept_id: str,
    db = Depends(get_database),
    current_user = Depends(require_permissions(["departments.manage"]))
) -> Any:
    try:
        oid = ObjectId(dept_id)
    except:
        raise HTTPException(status_code=400, detail="Invalid ID")

    # Unassign roles first
    await db["roles"].update_many(
        {"department_id": dept_id},
        {"$set": {"department_id": None}}
    )

    result = await db["departments"].delete_one({"_id": oid})
    if result.deleted_count == 0:
        raise HTTPException(status_code=404, detail="Department not found")

    # Activity Log
    await activity_logger.log_activity(
        action="DELETE_DEPARTMENT",
        user={"id": str(current_user.id) if hasattr(current_user, 'id') else str(current_user.get('_id')), "email": current_user.email if hasattr(current_user, 'email') else current_user.get('email')},
        target=dept_id,
        details={}
    )
    
    # Notification
    await create_crud_notification(
        action=NotificationAction.DELETE,
        module=NotificationModule.SYSTEM,
        resource_name="Department",
        resource_id=dept_id,
        user_id=str(current_user.id) if hasattr(current_user, 'id') else str(current_user.get('_id')),
    )

    return success(message="Department deleted successfully")
