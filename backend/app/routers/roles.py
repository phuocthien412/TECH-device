# app/routers/roles.py
from fastapi import APIRouter, Depends, HTTPException
from typing import Any, List
from datetime import datetime

from app.core.response import success, APIResponse
from app.core.database import get_database
from app.core.auth import require_permissions, has_permissions
from app.dependencies import get_current_user
from app.models.role import RoleCreate, RoleUpdate
from app.services.notification_broker import notification_broker

router = APIRouter()

@router.get("", response_model=APIResponse[List[dict]])
async def list_roles(
    db = Depends(get_database),
    current_user = Depends(get_current_user)
) -> Any:
    """
    Cho phép mọi user đã đăng nhập xem danh sách role (để hiển thị lựa chọn).
    Chỉ các thao tác create/update/delete mới yêu cầu roles.manage.
    """
    can_manage_roles = await has_permissions(current_user, ["roles.manage"], db)
    projection = None
    if not can_manage_roles:
        # Include department_id so DepartmentList can match roles to departments.
        # Keep permissions minimal for non-managers.
        projection = {"key": 1, "name": 1, "permissions": 1, "department_id": 1}

    cursor = db["roles"].find({}, projection)
    roles = await cursor.to_list(length=200)
    for r in roles:
        if "_id" in r:
            r["_id"] = str(r["_id"])
    return success(data=roles, message="Lấy danh sách role thành công")

@router.post("", response_model=APIResponse[dict])
async def create_role(
    payload: RoleCreate,
    db = Depends(get_database),
    current_user = Depends(require_permissions(["roles.manage"]))
) -> Any:
    existing = await db["roles"].find_one({"key": payload.key})
    if existing:
        raise HTTPException(status_code=400, detail="Role key đã tồn tại")
    doc = payload.model_dump()
    doc["created_at"] = datetime.utcnow()
    doc["updated_at"] = datetime.utcnow()
    result = await db["roles"].insert_one(doc)
    doc["_id"] = str(result.inserted_id)

    # Activity Log
    from app.services.logger import activity_logger
    await activity_logger.log_activity(
        action="CREATE_ROLE",
        user={"id": str(current_user.id) if hasattr(current_user, 'id') else str(current_user.get('_id')), "email": current_user.email if hasattr(current_user, 'email') else current_user.get('email')},
        target=payload.key,
        details={"name": payload.name, "description": payload.description}
    )

    await notification_broker.publish(
        {
            "event": "permissions_updated",
            "role_key": payload.key,
            "updated_at": datetime.utcnow().isoformat(),
            "source": "roles.create",
        }
    )

    return success(data=doc, message="Tạo role thành công")

@router.put("/{role_key}", response_model=APIResponse[dict])
async def update_role(
    role_key: str,
    payload: RoleUpdate,
    db = Depends(get_database),
    current_user = Depends(require_permissions(["roles.manage"]))
) -> Any:
    # Normalize ID
    role_key = role_key.rstrip("/") if role_key else role_key
    
    update_data = payload.model_dump(exclude_unset=True)
    if not update_data:
        return success(message="Không có thay đổi")
    update_data["updated_at"] = datetime.utcnow()
    result = await db["roles"].update_one(
        {"key": role_key},
        {"$set": update_data}
    )
    if result.matched_count == 0:
        raise HTTPException(status_code=404, detail="Role không tồn tại")
    role = await db["roles"].find_one({"key": role_key})
    if role and "_id" in role:
        role["_id"] = str(role["_id"])

    # Activity Log
    from app.services.logger import activity_logger
    await activity_logger.log_activity(
        action="UPDATE_ROLE",
        user={"id": str(current_user.id) if hasattr(current_user, 'id') else str(current_user.get('_id')), "email": current_user.email if hasattr(current_user, 'email') else current_user.get('email')},
        target=role_key,
        details={"changes": update_data}
    )

    await notification_broker.publish(
        {
            "event": "permissions_updated",
            "role_key": role_key,
            "updated_at": datetime.utcnow().isoformat(),
            "source": "roles.update",
            "changed_fields": list(update_data.keys()),
        }
    )

    return success(data=role, message="Cập nhật role thành công")

@router.delete("/{role_key}", response_model=APIResponse[dict])
async def delete_role(
    role_key: str,
    db = Depends(get_database),
    current_user = Depends(require_permissions(["roles.manage"]))
) -> Any:
    result = await db["roles"].delete_one({"key": role_key})
    if result.deleted_count == 0:
        raise HTTPException(status_code=404, detail="Role không tồn tại")

    # Activity Log
    from app.services.logger import activity_logger
    await activity_logger.log_activity(
        action="DELETE_ROLE",
        user={"id": str(current_user.id) if hasattr(current_user, 'id') else str(current_user.get('_id')), "email": current_user.email if hasattr(current_user, 'email') else current_user.get('email')},
        target=role_key,
        details={}
    )

    await notification_broker.publish(
        {
            "event": "permissions_updated",
            "role_key": role_key,
            "updated_at": datetime.utcnow().isoformat(),
            "source": "roles.delete",
        }
    )

    return success(message="Xóa role thành công")
