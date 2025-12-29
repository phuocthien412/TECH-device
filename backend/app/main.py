# app/main.py
# Version: 4.2 - Native Motor (No ODM)

from contextlib import asynccontextmanager
from fastapi import FastAPI, HTTPException
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles
import logging
import os

from app.core.database import db_manager
from app.core.config import settings
from app.core.response import success, fail
from app.routers import auth, users, cmp, brands, admin, uploads, comparisons, categories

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
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],  # In production, specify domains
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Static Files
upload_dir = "uploads"
if not os.path.exists(upload_dir):
    os.makedirs(upload_dir)
app.mount("/uploads", StaticFiles(directory=upload_dir), name="uploads")

# Exception Handlers
@app.exception_handler(RequestValidationError)
async def validation_exception_handler(request, exc):
    return fail(message="Validation Error", error_code="VALIDATION_ERROR")

@app.exception_handler(HTTPException)
async def http_exception_handler(request, exc):
    return fail(message=exc.detail, error_code=str(exc.status_code))

@app.exception_handler(Exception)
async def general_exception_handler(request, exc):
    logger.error(f"Unhandled error: {exc}")
    return fail(message="Internal Server Error", error_code="INTERNAL_ERROR")

# Routers
app.include_router(auth.router, prefix="/api/v1/auth", tags=["Auth"])
app.include_router(users.router, prefix="/api/v1/users", tags=["Users"])
app.include_router(cmp.router, prefix="/api/v1/cmp", tags=["CMP"])
app.include_router(brands.router, prefix="/api/v1/brands", tags=["Brands"])
app.include_router(categories.router, prefix="/api/v1/categories", tags=["Categories"])
app.include_router(admin.router, prefix="/api/v1/admin", tags=["Admin"])
app.include_router(uploads.router, prefix="/api/v1/uploads", tags=["Uploads"])
app.include_router(comparisons.router, prefix="/api/v1/comparisons", tags=["Comparisons"])

@app.get("/", tags=["System"])
async def root():
    return success(data={"status": "active", "mode": "Native Motor"}, message="System Operational")