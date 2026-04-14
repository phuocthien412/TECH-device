# app/main.py
# Version: 4.3 - Fix Upload Directory Path

from contextlib import asynccontextmanager, suppress
import asyncio
from fastapi import FastAPI, HTTPException
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles
from fastapi.responses import JSONResponse
import logging
import os

from app.core.database import db_manager, get_database
from app.core.config import settings
from app.core.response import success, fail
from app.core.security import api_rate_limiter
from app.core.error_tracking import track_error, get_client_ip_for_tracking
from app.routers import auth, users, srl, brands, admin, uploads, categories, employees, notifications, roles, health, departments, cmp, comparisons, maintenance, prompts
from app.services.expiry_email_service import run_expiry_email_scheduler

# Configure Logging
logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)

@asynccontextmanager
async def lifespan(app: FastAPI):
    # Startup
    logger.info("Starting up...")
    await db_manager.connect()
    expiry_email_stop_event = asyncio.Event()
    # Always run the scheduler loop; send_expiry_email_digest() already checks
    # EXPIRY_EMAIL_ENABLED at runtime and skips safely when disabled.
    expiry_email_task = asyncio.create_task(run_expiry_email_scheduler(expiry_email_stop_event))
    yield
    # Shutdown
    logger.info("Shutting down...")
    if expiry_email_task:
        expiry_email_stop_event.set()
        expiry_email_task.cancel()
        with suppress(asyncio.CancelledError):
            await expiry_email_task
    await db_manager.close()

app = FastAPI(
    title=settings.PROJECT_NAME,
    version=settings.PROJECT_VERSION,
    lifespan=lifespan
)

# Debounce ALLOW logs: only log once per (ip, user) per debounce window.
# Window is configurable via MAINTENANCE_ALLOW_LOG_DEBOUNCE_SECONDS in .env / config.py.
from datetime import datetime, timezone
_allow_log_seen: dict[str, datetime] = {}  # key = "ip|user"

# Lockdown Middleware
@app.middleware("http")
async def lockdown_middleware(request, call_next):
    # Skip non-API routes or specific API routes
    path = request.url.path

    # Global API rate limiter for system endpoints (except auth and health)
    if settings.API_RATE_LIMIT_ENABLED and path.startswith("/api/v1/") and request.method != "OPTIONS":
        if not path.startswith("/api/v1/auth") and not path.startswith("/api/v1/health"):
            if settings.TRUSTED_PROXY:
                forwarded_for = request.headers.get("X-Forwarded-For")
                client_ip = forwarded_for.split(",")[0].strip() if forwarded_for else (request.client.host if request.client else "unknown")
            else:
                client_ip = request.client.host if request.client else "unknown"

            allowed, retry_after = await api_rate_limiter.check(client_ip)
            if not allowed:
                try:
                    asyncio.create_task(track_error(client_ip, 429, path, request.method))
                except Exception:
                    pass
                payload = fail(message="Too many requests. Please retry later.", error_code="RATE_LIMITED").model_dump()
                return JSONResponse(
                    status_code=429,
                    content=payload,
                    headers={"Retry-After": str(retry_after)},
                )

    if not path.startswith("/api/v1/") or path.startswith("/api/v1/auth") or path.startswith("/api/v1/health") or path.startswith("/api/v1/admin/maintenance"):
        return await call_next(request)
        
    try:
        from app.core.database import db_manager
        db = db_manager.db
        config = await db["system_configs"].find_one({"key": "maintenance"})
        if config and config.get("lockdown_enabled") is True:
            # Check auth/trusted IP
            # Resolve real client IP — honour X-Forwarded-For when behind a reverse proxy
            forwarded_for = request.headers.get("X-Forwarded-For")
            if forwarded_for:
                client_ip = forwarded_for.split(",")[0].strip()
            else:
                client_ip = request.client.host if request.client else "unknown"
            trusted_ips = [item.get("ip") for item in config.get("trusted_ips", [])]
            
            is_trusted_ip = client_ip in trusted_ips
            
            # Simple JWT check without full dependency resolution (just check if header exists and is valid)
            user_authorized = False
            auth_header = request.headers.get("Authorization")
            if auth_header and auth_header.startswith("Bearer "):
                token = auth_header.split(" ")[1]
                from app.core.security import verify_access_token
                user_info = verify_access_token(token)
                if user_info:
                    user_authorized = True
            
            if config.get("logging_enabled"):
                now = datetime.now(timezone.utc)
                if not user_authorized and not is_trusted_ip:
                    await db["maintenance_logs"].insert_one({
                        "ts": now,
                        "action": "BLOCK",
                        "ip": client_ip,
                        "method": request.method,
                        "route": path,
                        "user": None,
                        "reason": "System Lockdown"
                    })
                else:
                    # Debounce: only write one ALLOW entry per IP/user every 5 minutes
                    user_email = user_info.get("sub") if user_authorized and user_info else None
                    debounce_key = f"{client_ip}|{user_email or 'trusted'}"
                    last_logged = _allow_log_seen.get(debounce_key)
                    if last_logged is None or (now - last_logged).total_seconds() > settings.MAINTENANCE_ALLOW_LOG_DEBOUNCE_SECONDS:
                        _allow_log_seen[debounce_key] = now
                        await db["maintenance_logs"].insert_one({
                            "ts": now,
                            "action": "ALLOW",
                            "ip": client_ip,
                            "method": request.method,
                            "route": path,
                            "user": user_email,
                            "reason": "Trusted IP" if is_trusted_ip else "Authenticated"
                        })

            if not user_authorized and not is_trusted_ip:
                return JSONResponse(status_code=503, content=fail(message="Hệ thống đang bảo trì", error_code="SERVICE_UNAVAILABLE").model_dump())
    except Exception as e:
        logger.error(f"Error in lockdown middleware: {e}")
        
    return await call_next(request)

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
    ip = get_client_ip_for_tracking(request)
    # Track error for spike detection
    try:
        asyncio.create_task(track_error(ip, exc.status_code, str(request.url.path), request.method))
    except Exception:
        pass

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
    ip = get_client_ip_for_tracking(request)
    # Track error for spike detection
    try:
        asyncio.create_task(track_error(ip, 500, str(request.url.path), request.method))
    except Exception:
        pass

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
app.include_router(maintenance.router, prefix="/api/v1/admin/maintenance", tags=["Maintenance"])
app.include_router(prompts.router, prefix="/api/v1/prompts", tags=["Prompts"])

@app.get("/", tags=["System"])
async def root():
    return success(data={"status": "active", "mode": "Native Motor"}, message="System Operational")
