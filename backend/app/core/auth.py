# app/core/auth.py
# Authorization utilities for role-based access control

from functools import wraps
from fastapi import HTTPException, status, Depends
from app.dependencies import get_current_user
from app.models.user import UserRole, UserInDB
from typing import List

def check_role_permission(current_user: UserInDB, required_roles: List[UserRole]) -> bool:
    """
    Check if current user has required role permission
    """
    if not current_user:
        return False
    
    return current_user.role in required_roles

async def get_admin_user(current_user: UserInDB = Depends(get_current_user)) -> UserInDB:
    """
    Dependency to get current user and verify admin access (admin, manager, staff)
    Excludes CLIENT role
    """
    if not check_role_permission(current_user, [UserRole.ADMIN, UserRole.MANAGER, UserRole.STAFF]):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Access denied. Admin access required. CLIENT users cannot access this resource."
        )
    return current_user

async def get_admin_only_user(current_user: UserInDB = Depends(get_current_user)) -> UserInDB:
    """
    Dependency to get current user and verify admin role only
    """
    if not check_role_permission(current_user, [UserRole.ADMIN]):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Access denied. Admin role required."
        )
    return current_user

async def get_manager_or_admin_user(current_user: UserInDB = Depends(get_current_user)) -> UserInDB:
    """
    Dependency to get current user and verify manager or admin access
    """
    if not check_role_permission(current_user, [UserRole.ADMIN, UserRole.MANAGER]):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Access denied. Manager or Admin role required."
        )
    return current_user