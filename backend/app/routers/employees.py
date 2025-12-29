# app/routers/employees.py
# Version: Native Mongo

from typing import List, Any
from fastapi import APIRouter, Depends, HTTPException
from datetime import datetime
from app.core.response import success, APIResponse
from app.core.database import get_database
from app.dependencies import get_current_user
from app.models.employee import EmployeeInDB
from app.schemas.employee import EmployeeCreate, EmployeeUpdate, EmployeeResponse

router = APIRouter()

@router.post("/", response_model=APIResponse[dict])
async def create_employee(
    payload: EmployeeCreate, 
    current_user = Depends(get_current_user)
) -> Any:
    db = get_database()
    
    # Check trùng (Dùng query $or của Mongo)
    existing = await db["employees"].find_one({
        "$or": [{"employee_code": payload.employee_code}, {"email": payload.email}]
    })
    if existing:
        raise HTTPException(status_code=400, detail="Mã NV hoặc Email đã tồn tại")
    
    # Tạo object model
    new_emp = EmployeeInDB(**payload.model_dump())
    
    # Insert
    result = await db["employees"].insert_one(new_emp.model_dump())
    
    return success(
        data={"id": str(result.inserted_id), "code": new_emp.employee_code}, 
        message="Tạo nhân viên thành công"
    )

@router.get("/", response_model=APIResponse[List[EmployeeResponse]])
async def get_employees(
    skip: int = 0, 
    limit: int = 100, 
    current_user = Depends(get_current_user)
) -> Any:
    db = get_database()
    cursor = db["employees"].find({"is_active": True}).skip(skip).limit(limit)
    employees = await cursor.to_list(length=limit)
    return success(data=employees, message="Lấy danh sách thành công")


@router.get("/{employee_code}", response_model=APIResponse[EmployeeResponse])
async def get_employee_by_code(
    employee_code: str,
    current_user = Depends(get_current_user)
) -> Any:
    db = get_database()
    employee = await db["employees"].find_one({
        "employee_code": employee_code,
        "is_active": True
    })
    
    if not employee:
        raise HTTPException(status_code=404, detail="Không tìm thấy nhân viên hoặc nhân viên đã bị vô hiệu hóa")
        
    return success(data=employee, message="Lấy thông tin nhân viên thành công")


@router.put("/{employee_code}", response_model=APIResponse[dict])
async def update_employee(
    employee_code: str,
    payload: EmployeeUpdate,
    current_user = Depends(get_current_user)
) -> Any:
    db = get_database()
    
    # Tìm nhân viên
    employee = await db["employees"].find_one({"employee_code": employee_code})
    if not employee:
        raise HTTPException(status_code=404, detail="Không tìm thấy nhân viên")
    
    # Lấy dữ liệu cần update (bỏ qua field None)
    update_data = payload.model_dump(exclude_unset=True)
    
    if update_data:
        await db["employees"].update_one(
            {"employee_code": employee_code},
            {"$set": update_data}
        )
    
        
    
        return success(data={"employee_code": employee_code}, message="Cập nhật thành công")
    
    
    
    
    
    @router.delete("/{employee_code}", response_model=APIResponse[dict])
    
    async def delete_employee(
    
        employee_code: str,
    
        current_user = Depends(get_current_user)
    
    ) -> Any:
    
        db = get_database()
    
        
    
        # Tìm nhân viên
    
        employee = await db["employees"].find_one({"employee_code": employee_code, "is_active": True})
    
        if not employee:
    
            raise HTTPException(status_code=404, detail="Không tìm thấy nhân viên hoặc đã bị vô hiệu hóa")
    
            
    
        # Soft delete
    
        await db["employees"].update_one(
    
            {"employee_code": employee_code},
    
            {"$set": {"is_active": False, "updated_at": datetime.now()}}
    
        )
    
        
    
        return success(data={"employee_code": employee_code}, message="Vô hiệu hóa nhân viên thành công")
    
    