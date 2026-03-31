# app/main.py
# Version: 4.3 - Fix Upload Directory Path

from contextlib import asynccontextmanager
from fastapi import FastAPI, HTTPException
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles
from fastapi.responses import JSONResponse
import logging
import os

from app.core.database import db_manager
from app.core.config import settings
from app.core.response import success, fail
from app.routers import auth, users, srl, brands, admin, uploads, categories, employees, notifications, roles, health, departments, cmp, comparisons

# Configure Logging
logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)

@asynccontextmanager
async def lifespan(app: FastAPI):
    # Startup
    logger.info("Starting up...")
    await db_manager.connect()
    yield
    # Shutdown
    logger.info("Shutting down...")
    await db_manager.close()

app = FastAPI(
    title=settings.PROJECT_NAME,
    version=settings.PROJECT_VERSION,
    lifespan=lifespan
)

# CORS
# DEBUG_MODE=True  → nội bộ, allow mọi origin tự động (không cần cấu hình FRONTEND_URL)
# DEBUG_MODE=False → production, chỉ allow origins trong BACKEND_CORS_ORIGINS
if settings.DEBUG_MODE:
    app.add_middleware(
        CORSMiddleware,
        allow_origin_regex=r".*",
        allow_credentials=True,
        allow_methods=["*"],
        allow_headers=["*"],
    )
else:
    app.add_middleware(
        CORSMiddleware,
        allow_origins=settings.BACKEND_CORS_ORIGINS,
        allow_credentials=True,
        allow_methods=["*"],
        allow_headers=["*"],
    )

# Static Files
static_dir = "static"
if not os.path.exists(static_dir):
    os.makedirs(static_dir)
app.mount("/static", StaticFiles(directory=static_dir), name="static")

# Uploads - Separate from static
# Uploads - Separate from static
upload_dir = os.getenv("UPLOAD_DIR", "uploads")
if not os.path.exists(upload_dir):
    os.makedirs(upload_dir)
app.mount("/uploads", StaticFiles(directory=upload_dir), name="uploads")

# Exception Handlers
@app.exception_handler(RequestValidationError)
async def validation_exception_handler(request, exc):
    parts = []
    for error in exc.errors():
        field = ".".join(str(x) for x in error["loc"][1:])
        parts.append(f"{field}: {error['msg']}" if field else error["msg"])
    message = "; ".join(parts) if parts else "Validation Error"
    error_response = fail(message=message, error_code="VALIDATION_ERROR")
    return JSONResponse(status_code=422, content=error_response.model_dump())

@app.exception_handler(HTTPException)
async def http_exception_handler(request, exc):
    if isinstance(exc.detail, dict):
        message = exc.detail.get("message", "Error")
        extra = {k: v for k, v in exc.detail.items() if k != "message"}
    else:
        message = str(exc.detail)
        extra = {}
    error_response = fail(message=message, error_code=str(exc.status_code))
    content = error_response.model_dump()
    if extra:
        content["data"] = extra
    return JSONResponse(status_code=exc.status_code, content=content)

@app.exception_handler(Exception)
async def general_exception_handler(request, exc):
    logger.error(f"Unhandled error: {exc}")
    error_response = fail(message="Internal Server Error", error_code="INTERNAL_ERROR")
    return JSONResponse(
        status_code=500,
        content=error_response.model_dump()
    )

# Routers
app.include_router(auth.router, prefix="/api/v1/auth", tags=["Auth"])
app.include_router(users.router, prefix="/api/v1/users", tags=["Users"])
app.include_router(srl.router, prefix="/api/v1/srl", tags=["SRL"])
app.include_router(brands.router, prefix="/api/v1/brands", tags=["Brands"])
app.include_router(categories.router, prefix="/api/v1/categories", tags=["Categories"])
app.include_router(admin.router, prefix="/api/v1/admin", tags=["Admin"])
app.include_router(uploads.router, prefix="/api/v1/uploads", tags=["Uploads"])
app.include_router(employees.router, prefix="/api/v1/employees", tags=["Employees"])
app.include_router(notifications.router, prefix="/api/v1/notifications", tags=["Notifications"])
app.include_router(roles.router, prefix="/api/v1/roles", tags=["Roles"])
app.include_router(departments.router, prefix="/api/v1/departments", tags=["Departments"])
app.include_router(health.router, prefix="/api/v1/health", tags=["Health"])
app.include_router(cmp.router, prefix="/api/v1/cmp", tags=["CMP"])
app.include_router(comparisons.router, prefix="/api/v1/comparisons", tags=["Comparisons"])

@app.get("/", tags=["System"])
async def root():
    return success(data={"status": "active", "mode": "Native Motor"}, message="System Operational")
