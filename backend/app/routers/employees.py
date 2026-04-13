# app/routers/employees.py
# Version: 1.1 - Employees with Notifications

import asyncio
import json
from typing import List, Any
import logging
from fastapi import APIRouter, Depends, HTTPException, Request
from datetime import datetime
from fastapi.responses import StreamingResponse
from app.core.response import success, APIResponse
from app.core.database import get_database
from app.core.auth import require_permissions, get_current_access_scope
from app.core.security import get_password_hash
from app.models.employee import EmployeeInDB
from app.schemas.employee import EmployeeCreate, EmployeeUpdate, EmployeeResponse
from app.models.user import UserInDB, UserRole
from app.services.notification_service import create_crud_notification
from app.models.notification import NotificationAction, NotificationModule
from app.services.email_service import send_account_created_email

router = APIRouter()
logger = logging.getLogger(__name__)

def _get_role(user: Any) -> str:
    if hasattr(user, "role"):
        return str(user.role)
    if isinstance(user, dict):
        return str(user.get("role", ""))
    return ""


async def _get_department_scope(db, current_user: Any) -> tuple[str | None, bool]:
    scope = await get_current_access_scope(current_user, db)
    return scope["department_name"], bool(scope["is_admin"])


@router.post("", response_model=APIResponse[dict])
async def create_employee(
    payload: EmployeeCreate,
    current_user = Depends(require_permissions(["employees.manage"]))  # Only manager/admin can create employees
) -> Any:
    db = get_database()

    current_role = _get_role(current_user)
    department_scope, is_admin = await _get_department_scope(db, current_user)

    if department_scope and not is_admin and payload.department and payload.department != department_scope:
        raise HTTPException(status_code=403, detail="Access denied. Employee must belong to your department scope.")
    if department_scope and not is_admin and not payload.department:
        payload.department = department_scope

    # Enforce role assignment rules
    if payload.role == UserRole.ADMIN.value:
        raise HTTPException(status_code=403, detail="Không được gán quyền admin")

    existing = await db["employees"].find_one({
        "$or": [{"employee_code": payload.employee_code}, {"email": payload.email}]
    })
    if existing:
        raise HTTPException(status_code=400, detail="Mã NV hoặc Email đã tồn tại")

    payload_data = payload.model_dump(exclude={"password"})
    hashed_password = get_password_hash(payload.password)
    new_emp = EmployeeInDB(**payload_data, hashed_password=hashed_password)

    result = await db["employees"].insert_one(new_emp.model_dump())

    # Sync with users collection for authentication
    user_payload = UserInDB(
        email=payload.email,
        hashed_password=hashed_password,
        full_name=payload.full_name,
        role=payload.role,
        is_active=payload.is_active,
        avatar=payload.avatar
    )
    await db["users"].update_one(
        {"email": payload.email},
        {"$set": user_payload.model_dump(exclude_none=True)},
        upsert=True
    )

    # Send account credentials email if SMTP is configured and enabled.
    # This should not block account creation when email sending fails.
    email_sent = False
    try:
        email_sent = await send_account_created_email(
            db=db,
            to_email=payload.email,
            full_name=payload.full_name,
            plain_password=payload.password,
        )
    except Exception as exc:
        logger.exception("Unexpected error while sending account-created email to %s: %s", payload.email, exc)

    # Create notification
    user_id = None
    if hasattr(current_user, "id"):
        user_id = str(current_user.id)
    elif isinstance(current_user, dict):
        user_id = str(current_user.get("_id") or current_user.get("id", ""))
    
    await create_crud_notification(
        action=NotificationAction.CREATE,
        module=NotificationModule.EMPLOYEES,
        resource_name=payload.full_name,
        resource_id=str(result.inserted_id),
        user_id=user_id
    )

    # Activity Log
    from app.services.logger import activity_logger
    await activity_logger.log_activity(
        action="CREATE_EMPLOYEE",
        user={"id": str(current_user.id) if hasattr(current_user, 'id') else str(current_user.get('_id')), "email": current_user.email if hasattr(current_user, 'email') else current_user.get('email')},
        target=str(result.inserted_id),
        details={"employee_code": new_emp.employee_code, "full_name": new_emp.full_name, "role": new_emp.role}
    )

    return success(
        data={"id": str(result.inserted_id), "code": new_emp.employee_code, "email_sent": email_sent},
        message="Tạo nhân viên thành công"
    )


@router.get("", response_model=APIResponse[List[EmployeeResponse]])
async def get_employees(
    skip: int = 0,
    limit: int = 10000,
    search: str | None = None,
    current_user = Depends(require_permissions(["employees.manage"]))  # Only manager/admin can view employees
) -> Any:
    db = get_database()
    department_scope, is_admin = await _get_department_scope(db, current_user)
    query = {}
    if search:
        query["$text"] = {"$search": search}
    if department_scope and not is_admin:
        query["department"] = department_scope
    
    cursor = db["employees"].find(query).skip(skip).limit(limit)
    employees = await cursor.to_list(length=limit)
    return success(data=employees, message="Lấy danh sách thành công")


@router.get("/stream")
async def stream_employees(
    request: Request,
    skip: int = 0,
    limit: int = 10000,
    current_user = Depends(require_permissions(["employees.manage"]))
) -> Any:
    """Stream employees list updates to replace periodic client polling."""
    db = get_database()
    department_scope, is_admin = await _get_department_scope(db, current_user)

    async def event_generator():
        last_signature: str | None = None
        heartbeat_seconds = 0

        yield "retry: 5000\n"
        yield "event: connected\ndata: {}\n\n"

        while True:
            if await request.is_disconnected():
                break

            query = {}
            if department_scope and not is_admin:
                query["department"] = department_scope
            cursor = db["employees"].find(query).skip(skip).limit(limit)
            employees = await cursor.to_list(length=limit)
            signature = json.dumps(employees, default=str, sort_keys=True)

            if signature != last_signature:
                last_signature = signature
                yield f"event: employees\ndata: {json.dumps({'employees': employees}, default=str)}\n\n"

            await asyncio.sleep(5)
            heartbeat_seconds += 5
            if heartbeat_seconds >= 15:
                heartbeat_seconds = 0
                yield ": keep-alive\n\n"

    headers = {
        "Cache-Control": "no-cache, no-transform",
        "Connection": "keep-alive",
        "X-Accel-Buffering": "no",
    }

    return StreamingResponse(event_generator(), media_type="text/event-stream", headers=headers)


@router.get("/{employee_code}", response_model=APIResponse[EmployeeResponse])
async def get_employee_by_code(
    employee_code: str,
    current_user = Depends(require_permissions(["employees.manage"]))  # Only manager/admin can view employee details
) -> Any:
    db = get_database()
    department_scope, is_admin = await _get_department_scope(db, current_user)
    employee = await db["employees"].find_one({
        "employee_code": employee_code
    })

    if not employee:
        raise HTTPException(status_code=404, detail="Không tìm thấy nhân viên")

    if department_scope and not is_admin and employee.get("department") != department_scope:
        raise HTTPException(status_code=403, detail="Access denied. Employee is outside your department scope.")

    return success(data=employee, message="Lấy thông tin nhân viên thành công")


@router.put("/{employee_code}", response_model=APIResponse[dict])
async def update_employee(
    employee_code: str,
    payload: EmployeeUpdate,
    current_user = Depends(require_permissions(["employees.manage"]))  # Only manager/admin can update employees
) -> Any:
    db = get_database()
    department_scope, is_admin = await _get_department_scope(db, current_user)

    employee = await db["employees"].find_one({"employee_code": employee_code})
    if not employee:
        raise HTTPException(status_code=404, detail="Không tìm thấy nhân viên")
    if department_scope and not is_admin and employee.get("department") != department_scope:
        raise HTTPException(status_code=403, detail="Access denied. Employee is outside your department scope.")

    update_data = payload.model_dump(exclude_unset=True)
    current_role = _get_role(current_user)

    if department_scope and not is_admin and update_data.get("department") and update_data["department"] != department_scope:
        raise HTTPException(status_code=403, detail="Access denied. Employee must stay within your department scope.")

    # Không đổi mật khẩu nếu payload không chứa password hoặc password rỗng
    if "password" in update_data:
        plain_password = update_data.pop("password")
        if plain_password:
            update_data["hashed_password"] = get_password_hash(plain_password)

    # Prevent non-admin users from assigning admin roles
    if update_data.get("role"):
        if update_data["role"] == UserRole.ADMIN.value:
            raise HTTPException(status_code=403, detail="Không được gán quyền admin")

    if update_data:
        await db["employees"].update_one(
            {"employee_code": employee_code},
            {"$set": {**update_data, "updated_at": datetime.now()}}
        )

        # Keep user document in sync to ensure login respects employee status
        user_update: dict = {}
        if "full_name" in update_data:
            user_update["full_name"] = update_data["full_name"]
        if "hashed_password" in update_data:
            user_update["hashed_password"] = update_data["hashed_password"]
        if "is_active" in update_data:
            user_update["is_active"] = update_data["is_active"]
        if "role" in update_data:
            user_update["role"] = update_data["role"]
        if "avatar" in update_data:
            user_update["avatar"] = update_data["avatar"]
        if user_update:
            if "hashed_password" not in user_update and employee.get("hashed_password"):
                user_update["hashed_password"] = employee.get("hashed_password")
            if "full_name" not in user_update and employee.get("full_name"):
                user_update["full_name"] = employee.get("full_name")
            if "role" not in user_update:
                user_update["role"] = employee.get("role", UserRole.STAFF.value if hasattr(UserRole, "STAFF") else "staff")
            await db["users"].update_one(
                {"email": employee["email"]},
                {"$set": {**user_update, "updated_at": datetime.now()}},
                upsert=True
            )

    # Create notification
    user_id = None
    if hasattr(current_user, "id"):
        user_id = str(current_user.id)
    elif isinstance(current_user, dict):
        user_id = str(current_user.get("_id") or current_user.get("id", ""))
    
    employee_name = employee.get("full_name", "Employee")
    await create_crud_notification(
        action=NotificationAction.UPDATE,
        module=NotificationModule.EMPLOYEES,
        resource_name=employee_name,
        resource_id=employee_code,
        user_id=user_id
    )

    # Activity Log
    from app.services.logger import activity_logger
    await activity_logger.log_activity(
        action="UPDATE_EMPLOYEE",
        user={"id": str(current_user.id) if hasattr(current_user, 'id') else str(current_user.get('_id')), "email": current_user.email if hasattr(current_user, 'email') else current_user.get('email')},
        target=employee_code,
        details={"changes": update_data}
    )

    return success(data={"employee_code": employee_code}, message="Cập nhật thành công")


@router.delete("/{employee_code}", response_model=APIResponse[dict])
async def delete_employee(
    employee_code: str,
    current_user = Depends(require_permissions(["employees.delete"]))
) -> Any:
    """Delete employee and the corresponding user account (same email)."""
    db = get_database()
    department_scope, is_admin = await _get_department_scope(db, current_user)

    employee = await db["employees"].find_one({"employee_code": employee_code})
    if not employee:
        raise HTTPException(status_code=404, detail="Không tìm thấy nhân viên")
    if department_scope and not is_admin and employee.get("department") != department_scope:
        raise HTTPException(status_code=403, detail="Access denied. Employee is outside your department scope.")

    # Delete employee first
    employee_delete_result = await db["employees"].delete_one({"employee_code": employee_code})
    if employee_delete_result.deleted_count == 0:
        raise HTTPException(status_code=404, detail="Không tìm thấy nhân viên")

    # Delete matching user account by email (if exists)
    user_deleted = 0
    employee_email = employee.get("email")
    if employee_email:
        user_delete_result = await db["users"].delete_one({"email": employee_email})
        user_deleted = user_delete_result.deleted_count

    # Create notification
    user_id = None
    if hasattr(current_user, "id"):
        user_id = str(current_user.id)
    elif isinstance(current_user, dict):
        user_id = str(current_user.get("_id") or current_user.get("id", ""))

    employee_name = employee.get("full_name", "Employee")
    await create_crud_notification(
        action=NotificationAction.DELETE,
        module=NotificationModule.EMPLOYEES,
        resource_name=employee_name,
        resource_id=employee_code,
        user_id=user_id
    )

    # Activity Log
    from app.services.logger import activity_logger
    await activity_logger.log_activity(
        action="DELETE_EMPLOYEE",
        user={
            "id": str(current_user.id) if hasattr(current_user, 'id') else str(current_user.get('_id')),
            "email": current_user.email if hasattr(current_user, 'email') else current_user.get('email')
        },
        target=employee_code,
        details={
            "employee_email": employee_email,
            "user_deleted": user_deleted == 1
        }
    )

    return success(
        data={"employee_code": employee_code, "user_deleted": user_deleted == 1},
        message="Xóa nhân viên thành công"
    )
