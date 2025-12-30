# app/routers/roles.py
from fastapi import APIRouter, Depends, HTTPException
from typing import Any, List
from datetime import datetime

from app.core.response import success, APIResponse
from app.core.database import get_database
from app.core.auth import require_permissions, has_permissions
from app.dependencies import get_current_user
from app.models.role import RoleCreate, RoleUpdate

router = APIRouter()

@router.get("/", response_model=APIResponse[List[dict]])
async def list_roles(
    db = Depends(get_database),
    current_user = Depends(get_current_user)
) -> Any:
    """
    Cho phép mọi user đã đăng nhập xem danh sách role (để hiển thị lựa chọn).
    Chỉ các thao tác create/update/delete mới yêu cầu roles.manage.
    """
    cursor = db["roles"].find({})
    roles = await cursor.to_list(length=200)
    for r in roles:
        if "_id" in r:
            r["_id"] = str(r["_id"])
    return success(data=roles, message="Lấy danh sách role thành công")

@router.post("/", response_model=APIResponse[dict])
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
    return success(data=doc, message="Tạo role thành công")

@router.put("/{role_key}", response_model=APIResponse[dict])
async def update_role(
    role_key: str,
    payload: RoleUpdate,
    db = Depends(get_database),
    current_user = Depends(require_permissions(["roles.manage"]))
) -> Any:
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
    return success(message="Xóa role thành công")
