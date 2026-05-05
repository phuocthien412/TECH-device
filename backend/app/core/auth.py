# app/core/auth.py
# Authorization utilities for role-based access control

from functools import wraps
from fastapi import HTTPException, status, Depends
from typing import List, Dict, Any, Optional
from bson import ObjectId

from app.dependencies import get_current_user
from app.models.user import UserRole, UserInDB
from app.core.database import get_database

# Mặc định mapping role -> permissions (dùng khi chưa có bản ghi roles trong DB)
DEFAULT_ROLE_PERMS: Dict[str, List[str]] = {
    "admin": [
        "configs.manage",
        "prompts.manage",
        "configs.notifications.test",
        "smtp.manage",
        "expiry.email.manage",
        "users.manage", "users.create", "users.edit", "users.delete",
        "users.view",
        "employees.manage", "employees.create", "employees.edit", "employees.delete",
        "employees.view",
        "departments.manage", "departments.create", "departments.edit", "departments.delete",
        "departments.view",
        "devices.manage", "devices.create", "devices.edit", "devices.delete", "devices.expiring.manage",
        "devices.view",
        "cmp.devices.manage", "cmp.devices.create", "cmp.devices.edit", "cmp.devices.delete", "cmp.comparison.manage",
        "cmp.devices.view",
        "brands.manage", "brands.create", "brands.edit", "brands.delete",
        "brands.view",
        "categories.manage", "categories.create", "categories.edit", "categories.delete",
        "categories.view",
        "customers.manage", "customers.create", "customers.edit", "customers.delete",
        "customers.view",
        "service.calendar.manage", "service.calendar.create", "service.calendar.edit", "service.calendar.delete",
        "service.calendar.view",
        "roles.manage", "roles.create", "roles.edit", "roles.delete",
        "roles.view",
        "uploads.manage",
        "settings.export",
        "settings.backup",
    ],
    "manager": [
        "configs.manage",
        "prompts.manage",
        "configs.notifications.test",
        "smtp.manage",
        "expiry.email.manage",
        "users.manage", "users.edit",
        "users.view",
        "employees.manage", "employees.create", "employees.edit",
        "employees.view",
        "departments.manage",
        "departments.view",
        "devices.manage", "devices.create", "devices.edit", "devices.delete", "devices.expiring.manage",
        "devices.view",
        "cmp.devices.manage", "cmp.devices.create", "cmp.devices.edit", "cmp.devices.delete", "cmp.comparison.manage",
        "cmp.devices.view",
        "brands.manage", "brands.create", "brands.edit",
        "brands.view",
        "categories.manage", "categories.create", "categories.edit",
        "categories.view",
        "customers.manage", "customers.create", "customers.edit",
        "customers.view",
        "service.calendar.manage", "service.calendar.create", "service.calendar.edit", "service.calendar.delete",
        "service.calendar.view",
        "uploads.manage",
        "settings.export",
    ],
    "staff": [
        "devices.manage", "devices.create", "devices.edit", "devices.expiring.manage",
        "devices.view",
        "cmp.devices.manage", "cmp.devices.create", "cmp.devices.edit", "cmp.comparison.manage",
        "cmp.devices.view",
        "brands.manage",
        "brands.view",
        "categories.manage",
        "categories.view",
        "customers.manage", "customers.create", "customers.edit",
        "customers.view",
        "service.calendar.manage", "service.calendar.create", "service.calendar.edit",
        "service.calendar.view",
        "uploads.manage",
    ],
    "client": [
        "client.overview.view",
        "client.products.view",
        "client.customers.view",
        "client.expiring.view",
        "client.comparison.view",
    ],
}

CLIENT_PORTAL_READ_PERMISSIONS: List[str] = list(DEFAULT_ROLE_PERMS.get("client", []))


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


async def get_role_document(db, role_key: str) -> Optional[Dict[str, Any]]:
    if not role_key:
        return None

    role_doc = await db["roles"].find_one({"key": role_key})
    if role_doc:
        return role_doc

    if role_key in DEFAULT_ROLE_PERMS:
        return {
            "key": role_key,
            "permissions": DEFAULT_ROLE_PERMS.get(role_key, []),
            "department_id": None,
        }

    return None


async def get_current_access_scope(current_user: UserInDB, db) -> Dict[str, Any]:
    role_key = getattr(current_user, "role", None)
    role_doc = await get_role_document(db, role_key)

    department_id: Optional[str] = None
    department_name: Optional[str] = None

    if role_doc:
        department_id = role_doc.get("department_id")

    if department_id:
        try:
            dept_doc = await db["departments"].find_one({"_id": ObjectId(department_id)})
        except Exception:
            dept_doc = None
        if dept_doc:
            department_name = dept_doc.get("name")

    return {
        "role_key": role_key,
        "department_id": department_id,
        "department_name": department_name,
        "is_admin": role_key == "admin",
    }


async def has_permissions(current_user: UserInDB, required: List[str], db) -> bool:
    if not current_user:
        return False
    role_key = getattr(current_user, "role", None)

    # SYSTEM ADMIN BYPASS: Admin always has all permissions
    if role_key == "admin":
        return True

    perms = await get_role_permissions(db, role_key)
    perms_set = set(perms or [])

    def permission_satisfied(required_perm: str) -> bool:
        if required_perm in perms_set:
            return True

        # Hierarchy: '*.manage' satisfies '*.view', '*.create', '*.edit', '*.delete'
        for suffix in (".view", ".create", ".edit", ".delete"):
            if required_perm.endswith(suffix):
                perm_prefix = required_perm[: -len(suffix)]
                if f"{perm_prefix}.manage" in perms_set:
                    return True

        return False

    return all(permission_satisfied(p) for p in required)


async def has_any_permissions(current_user: UserInDB, required_any: List[str], db) -> bool:
    if not required_any:
        return True

    for permission in required_any:
        if await has_permissions(current_user, [permission], db):
            return True
    return False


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


def require_any_permissions(required_any: List[str]):
    """
    Dependency factory: yêu cầu user có ít nhất một trong các quyền truyền vào.
    """

    async def dependency(
        current_user: UserInDB = Depends(get_current_user),
        db=Depends(get_database),
    ) -> UserInDB:
        if await has_any_permissions(current_user, required_any, db):
            return current_user
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Access denied. Missing required permission.",
        )

    return dependency


def require_client_portal_read_access(additional_permissions: Optional[List[str]] = None):
    """
    Dependency factory: cho phép đọc dữ liệu dùng chung trong client portal.
    """
    required_permissions = list(CLIENT_PORTAL_READ_PERMISSIONS)
    if additional_permissions:
        for permission in additional_permissions:
            if permission not in required_permissions:
                required_permissions.append(permission)

    return require_any_permissions(required_permissions)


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
