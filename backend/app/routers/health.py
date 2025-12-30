# app/routers/health.py
from datetime import datetime, timezone
from fastapi import APIRouter
from app.core.response import success
from app.core.database import db_manager

router = APIRouter()


@router.get("/ping", tags=["Health"])
async def health_ping():
    """Simple health check including database ping and server time."""
    db_status = "unknown"
    try:
        await db_manager.db.command("ping")
        db_status = "ok"
    except Exception as exc:  # pragma: no cover - best-effort ping
        db_status = f"error: {exc}"

    return success(
        data={
            "server_time": datetime.now(timezone.utc).isoformat(),
            "db": db_status,
            "version": "1.0",
        },
        message="pong",
    )


@router.get("/keep-alive", tags=["Health"])
async def health_keep_alive():
    """Lightweight keep-alive endpoint for FE polling to keep sessions warm."""
    return success(
        data={"server_time": datetime.now(timezone.utc).isoformat()},
        message="alive",
    )
