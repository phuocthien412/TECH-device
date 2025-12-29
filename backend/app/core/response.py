# app/core/response.py
# Version: 1.3 - Final Generic Response Wrapper

from typing import Generic, TypeVar, Optional
from pydantic import BaseModel, Field

# Định nghĩa kiểu dữ liệu T (Generic)
T = TypeVar("T")

class APIResponse(BaseModel, Generic[T]):
    success: bool = Field(..., description="Trạng thái API (True/False)")
    message: str = Field(..., description="Thông báo kết quả")
    data: Optional[T] = Field(default=None, description="Dữ liệu trả về")
    error_code: Optional[str] = Field(default=None, description="Mã lỗi nếu có")

# Helper tạo response nhanh
def success(data: T = None, message: str = "Thao tác thành công") -> APIResponse[T]:
    return APIResponse(success=True, message=message, data=data)

def fail(message: str, error_code: str = "UNKNOWN_ERROR") -> APIResponse[None]:
    return APIResponse(success=False, message=message, error_code=error_code)