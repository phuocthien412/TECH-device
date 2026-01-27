# app/core/auth.py
# Authorization utilities for role-based access control

from functools import wraps
from fastapi import HTTPException, status, Depends
from typing import List, Dict, Any

from app.dependencies import get_current_user
from app.models.user import UserRole, UserInDB
from app.core.database import get_database

# Mặc định mapping role -> permissions (dùng khi chưa có bản ghi roles trong DB)
DEFAULT_ROLE_PERMS: Dict[str, List[str]] = {
    "admin": [
        "users.manage",
        "employees.manage",
        "devices.manage",
        "devices.expiring.manage",
        "cmp.devices.manage",
        "service.calendar.manage",
        "brands.manage",
        "categories.manage",
        "uploads.manage",
        "configs.manage",
        "customers.manage",
        "roles.manage",
        "departments.manage",
    ],
    "manager": [
        "users.manage",
        "employees.manage",
        "devices.manage",
        "devices.expiring.manage",
        "cmp.devices.manage",
        "service.calendar.manage",
        "brands.manage",
        "categories.manage",
        "uploads.manage",
        "configs.manage",
        "customers.manage",
        "departments.manage",
        "cmp.comparison.manage",
    ],
    "staff": [
        "devices.manage",
        "devices.expiring.manage",
        "cmp.devices.manage",
        "service.calendar.manage",
        "brands.manage",
        "categories.manage",
        "uploads.manage",
        "customers.manage",
        "cmp.comparison.manage",
    ],
    "client": [
        "client.comparison.view",
    ],
}


def check_role_permission(current_user: UserInDB, required_roles: List[UserRole]) -> bool:
    """
    Deprecated: Check if current user has required role permission
    """
    if not current_user:
        return False
    return current_user.role in required_roles


async def get_role_permissions(db, role_key: str) -> List[str]:
    if not role_key:
        return []
    # Ưu tiên đọc từ collection roles
    role_doc = await db["roles"].find_one({"key": role_key})
    if role_doc and isinstance(role_doc.get("permissions"), list):
        return role_doc["permissions"]
    return DEFAULT_ROLE_PERMS.get(role_key, [])


async def has_permissions(current_user: UserInDB, required: List[str], db) -> bool:
    if not current_user:
        return False
    role_key = getattr(current_user, "role", None)

    # SYSTEM ADMIN BYPASS: Admin always has all permissions
    if role_key == "admin":
        return True

    perms = await get_role_permissions(db, role_key)
    return all(p in perms for p in required)


def require_permissions(required: List[str]):
    """
    Dependency factory: yêu cầu quyền cụ thể thay vì role cứng.
    """

    async def dependency(
        current_user: UserInDB = Depends(get_current_user),
        db=Depends(get_database),
    ) -> UserInDB:
        if await has_permissions(current_user, required, db):
            return current_user
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Access denied. Missing permission.",
        )

    return dependency


# Các helper cũ vẫn giữ để tránh lỗi import, nhưng ưu tiên dùng require_permissions
async def get_admin_user(current_user: UserInDB = Depends(get_current_user)) -> UserInDB:
    if not check_role_permission(current_user, [UserRole.ADMIN, UserRole.MANAGER, UserRole.STAFF]):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Access denied. Admin access required. CLIENT users cannot access this resource."
        )
    return current_user


async def get_admin_only_user(current_user: UserInDB = Depends(get_current_user)) -> UserInDB:
    if not check_role_permission(current_user, [UserRole.ADMIN]):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Access denied. Admin role required."
        )
    return current_user


async def get_manager_or_admin_user(current_user: UserInDB = Depends(get_current_user)) -> UserInDB:
    if not check_role_permission(current_user, [UserRole.ADMIN, UserRole.MANAGER]):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Access denied. Manager or Admin role required."
        )
    return current_user
