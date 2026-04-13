# app/routers/users.py
# Version: 1.2 - User management with Notifications

from typing import List, Any
from fastapi import APIRouter, Depends, HTTPException, status, Body
from datetime import datetime
from bson import ObjectId

from app.core.response import success, APIResponse
from app.core.database import get_database
from app.dependencies import get_current_user
from app.core.auth import require_permissions, get_current_access_scope
from app.schemas.user import UserResponse, UserUpdate
from app.core.security import get_password_hash, verify_password
from app.services.notification_service import create_crud_notification
from app.models.notification import NotificationAction, NotificationModule
from pydantic import BaseModel

class UserRoleUpdate(BaseModel):
    role: str

router = APIRouter()


@router.get("/me", response_model=APIResponse[UserResponse])
async def read_user_me(
    current_user: Any = Depends(get_current_user)
) -> Any:
    """
    Return current authenticated user profile.
    """
    user_data = current_user.model_dump() if hasattr(current_user, "model_dump") else current_user

    if "id" not in user_data and hasattr(current_user, "id"):
        user_data["id"] = current_user.id

    # Fetch additional employee info if available
    if "email" in user_data:
        db = get_database()
        employee = await db["employees"].find_one({"email": user_data["email"]})
        if employee:
            # Merge fields that might be useful for profile
            for field in ["department", "position", "phone", "employee_code"]:
                if field in employee:
                    user_data[field] = employee[field]

    return success(data=user_data, message="Get profile successfully")


@router.get("/", response_model=APIResponse[List[UserResponse]])
async def read_users(
    skip: int = 0,
    limit: int = 10000,
    search: str | None = None,
    current_user: Any = Depends(require_permissions(["users.manage"]))  # Only admin/manager can list users
) -> Any:
    db = get_database()
    scope = await get_current_access_scope(current_user, db)
    query: dict = {"role": {"$ne": "admin"}}
    if search:
        query["$text"] = {"$search": search}

    if scope["department_name"] and not scope["is_admin"]:
        employee_emails = await db["employees"].distinct("email", {"department": scope["department_name"]})
        if not employee_emails:
            return success(data=[], message="Get user list successfully")
        query["email"] = {"$in": employee_emails}
    
    cursor = db["users"].find(query).skip(skip).limit(limit)
    users = await cursor.to_list(length=limit)

    normalized_users = []
    for user in users:
        if "_id" in user:
            user["_id"] = str(user["_id"])
            user["id"] = user["_id"]
        normalized_users.append(user)

    return success(data=normalized_users, message="Get user list successfully")


@router.put("/me", response_model=APIResponse[UserResponse])
async def update_user_me(
    payload: UserUpdate,
    current_user=Depends(get_current_user)
) -> Any:
    """Update current user profile."""
    db = get_database()

    user_id = None
    if hasattr(current_user, "id"):
        user_id = current_user.id
    elif isinstance(current_user, dict) and "_id" in current_user:
        user_id = current_user["_id"]

    if not user_id:
        return success(data=None, message="User not identified")

    if isinstance(user_id, str):
        try:
            user_id = ObjectId(user_id)
        except Exception:
            return success(data=None, message="Invalid User ID format")

    current_hashed_password = getattr(current_user, "hashed_password", None)

    if payload.password:
        if not payload.old_password:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Current password is required to change password"
            )

        if not current_hashed_password:
            existing_user = await db["users"].find_one({"_id": user_id})
            current_hashed_password = existing_user.get("hashed_password") if existing_user else None

        if not current_hashed_password or not verify_password(payload.old_password, current_hashed_password):
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Current password is incorrect"
            )

    update_data = {}
    if payload.full_name:
        update_data["full_name"] = payload.full_name
    if payload.password:
        update_data["hashed_password"] = get_password_hash(payload.password)
    if payload.avatar is not None:
        update_data["avatar"] = payload.avatar
    if payload.phone is not None:
        update_data["phone"] = payload.phone
    if update_data:
        update_data["updated_at"] = datetime.now()

    if not update_data:
        return success(data=current_user, message="No changes detected")

    await db["users"].update_one(
        {"_id": user_id},
        {"$set": update_data}
    )

    updated_user = await db["users"].find_one({"_id": user_id})

    if updated_user and updated_user.get("email"):
        employee_update = {}
        if payload.full_name:
            employee_update["full_name"] = payload.full_name
        if payload.password:
            employee_update["hashed_password"] = get_password_hash(payload.password)
        if payload.avatar is not None:
            employee_update["avatar"] = payload.avatar
        if payload.phone is not None:
            employee_update["phone"] = payload.phone
        if employee_update:
            employee_update["updated_at"] = datetime.now()
            await db["employees"].update_one(
                {"email": updated_user["email"]},
                {"$set": employee_update}
            )

    if updated_user and "_id" in updated_user:
        updated_user["_id"] = str(updated_user["_id"])
        updated_user["id"] = updated_user["_id"]

    return success(data=updated_user, message="Profile updated successfully")


@router.patch("/{user_id}/status", response_model=APIResponse[UserResponse])
async def update_user_status(
    user_id: str,
    is_active: bool,
    current_user: Any = Depends(require_permissions(["users.manage"]))
) -> Any:
    """Toggle user active/inactive status (manager or admin only)."""
    db = get_database()

    try:
        obj_id = ObjectId(user_id)
    except Exception:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Invalid user id format"
        )

    existing_user = await db["users"].find_one({"_id": obj_id})
    if not existing_user:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="User not found"
        )
    scope = await get_current_access_scope(current_user, db)
    if scope["department_name"] and not scope["is_admin"]:
        employee = await db["employees"].find_one({"email": existing_user.get("email"), "department": scope["department_name"]})
        if not employee:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Access denied. User is outside your department scope."
            )
    if existing_user.get("role") == "admin":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Admin accounts cannot be modified"
        )

    await db["users"].update_one(
        {"_id": obj_id},
        {"$set": {"is_active": is_active, "updated_at": datetime.now()}}
    )

    if existing_user.get("email"):
        await db["employees"].update_one(
            {"email": existing_user["email"]},
            {"$set": {"is_active": is_active, "updated_at": datetime.now()}},
            upsert=False
        )

    updated_user = await db["users"].find_one({"_id": obj_id})
    if updated_user and "_id" in updated_user:
        updated_user["_id"] = str(updated_user["_id"])
        updated_user["id"] = updated_user["_id"]

    # Create notification
    user_id = None
    if hasattr(current_user, "id"):
        user_id = str(current_user.id)
    elif isinstance(current_user, dict):
        user_id = str(current_user.get("_id") or current_user.get("id", ""))
    
    user_name = updated_user.get("full_name") or updated_user.get("email", "User")
    await create_crud_notification(
        action=NotificationAction.STATUS_CHANGE,
        module=NotificationModule.USERS,
        resource_name=user_name,
        resource_id=str(obj_id),
        user_id=user_id,
        additional_info=f"Status changed to {'Active' if is_active else 'Inactive'}"
    )

    return success(data=updated_user, message="Account status updated successfully")

@router.put("/{user_id}/role", response_model=APIResponse[dict])
async def update_user_role(
    user_id: str,
    payload: UserRoleUpdate = Body(..., description="Payload chứa field 'role'"),
    current_user: Any = Depends(require_permissions(["users.manage"]))
) -> Any:
    """Cập nhật role động cho user."""
    db = get_database()
    try:
        role_value = payload.role  # type: ignore[attr-defined]
    except Exception:
        raise HTTPException(status_code=400, detail="Thiếu field role")
    try:
        obj_id = ObjectId(user_id)
    except Exception:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Invalid user id format"
        )
    existing_user = await db["users"].find_one({"_id": obj_id})
    if not existing_user:
        raise HTTPException(status_code=404, detail="User not found")
    scope = await get_current_access_scope(current_user, db)
    if scope["department_name"] and not scope["is_admin"]:
        employee = await db["employees"].find_one({"email": existing_user.get("email"), "department": scope["department_name"]})
        if not employee:
            raise HTTPException(
                status_code=403,
                detail="Access denied. User is outside your department scope."
            )
    if existing_user.get("role") == "admin":
        raise HTTPException(status_code=403, detail="Không chỉnh sửa role của admin")

    await db["users"].update_one(
        {"_id": obj_id},
        {"$set": {"role": role_value, "updated_at": datetime.now()}}
    )
    updated = await db["users"].find_one({"_id": obj_id})
    if updated and "_id" in updated:
        updated["_id"] = str(updated["_id"])
        updated["id"] = updated["_id"]
    return success(data=updated, message="Cập nhật role thành công")
