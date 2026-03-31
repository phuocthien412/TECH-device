# app/core/exceptions.py
# Version: 1.1 - Global Exception Handler with Debug Mode

from fastapi import Request, HTTPException, status
from fastapi.responses import JSONResponse
from fastapi.exceptions import RequestValidationError
from app.core.response import fail
from app.core.config import settings
import logging

# Setup Logger thay vì print
logger = logging.getLogger("uvicorn.error")

async def http_exception_handler(request: Request, exc: HTTPException):
    """Bắt các lỗi HTTP chủ động (VD: 404 Not Found, 403 Forbidden)"""
    if isinstance(exc.detail, dict):
        message = exc.detail.get("message", "Error")
        extra = {k: v for k, v in exc.detail.items() if k != "message"}
    else:
        message = str(exc.detail)
        extra = {}
    content = fail(message=message, error_code=f"HTTP_{exc.status_code}").model_dump()
    if extra:
        content["data"] = extra
    return JSONResponse(status_code=exc.status_code, content=content)

async def validation_exception_handler(request: Request, exc: RequestValidationError):
    """Bắt lỗi dữ liệu đầu vào (Pydantic) và format lại cho gọn"""
    error_msg = ""
    for error in exc.errors():
        # Format lỗi: "field_name: message"
        field = ".".join(str(x) for x in error['loc'][1:])
        error_msg += f"{field}: {error['msg']}; "
    
    return JSONResponse(
        status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
        content=fail(message=error_msg.strip(), error_code="VALIDATION_ERROR").model_dump()
    )

async def general_exception_handler(request: Request, exc: Exception):
    """Bắt tất cả lỗi crash hệ thống (500 Internal Server Error)"""
    logger.error(f"❌ System Error: {exc}", exc_info=True) # Log full trace để debug
    
    message = "Lỗi hệ thống nội bộ"
    if settings.DEBUG_MODE:
        message = f"System Error: {str(exc)}"

    return JSONResponse(
        status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
        content=fail(message=message, error_code="INTERNAL_SERVER_ERROR").model_dump()
    )