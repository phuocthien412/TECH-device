# app/core/error_tracking.py
# Error tracking and spike detection for security monitoring

from datetime import datetime, timezone, timedelta
from typing import Optional, Dict
from collections import defaultdict
import asyncio
import logging
from fastapi import Request
from app.core.config import settings

logger = logging.getLogger(__name__)

# In-memory tracking: (ip, status_code) -> [timestamps]
_error_buckets: Dict[tuple, list] = defaultdict(list)
_last_alert_at: Dict[tuple, float] = {}
_lock = asyncio.Lock()


async def track_error(
    ip: str,
    status_code: int,
    path: str,
    method: str,
    user_email: Optional[str] = None,
) -> None:
    """Track security-relevant errors and detect spikes."""
    if not settings.ERROR_SPIKE_ENABLED:
        return

    tracked_codes = settings.get_error_spike_status_codes()
    if tracked_codes:
        if status_code not in tracked_codes:
            return
    elif status_code < 500:
        return

    threshold_count = max(1, int(settings.ERROR_SPIKE_THRESHOLD_COUNT))
    threshold_window = max(1, int(settings.ERROR_SPIKE_WINDOW_SECONDS))
    alert_cooldown = max(1, int(settings.ERROR_SPIKE_ALERT_COOLDOWN_SECONDS))

    now = datetime.now(timezone.utc)
    timestamp = now.timestamp()

    async with _lock:
        key = (ip, status_code)
        bucket = _error_buckets[key]
        
        # Clean old entries outside window
        cutoff = timestamp - threshold_window
        _error_buckets[key] = [t for t in bucket if t > cutoff]
        
        # Add current error
        _error_buckets[key].append(timestamp)
        
        # Check spike
        event_count = len(_error_buckets[key])
        last_alert = _last_alert_at.get(key, 0.0)
        spike_detected = event_count >= threshold_count and (timestamp - last_alert) >= alert_cooldown
        if spike_detected:
            _last_alert_at[key] = timestamp

    # Log error
    logger.warning(
        f"HTTP {status_code} - {method} {path} from {ip}",
        extra={
            "ip": ip,
            "status_code": status_code,
            "path": path,
            "method": method,
            "user": user_email,
            "spike": spike_detected,
        }
    )

    # If spike detected, write to DB and alert
    if spike_detected:
        await _record_spike_alert(
            ip,
            status_code,
            path,
            method,
            user_email,
            now,
            count=event_count,
            window_seconds=threshold_window,
        )


async def _record_spike_alert(
    ip: str,
    status_code: int,
    path: str,
    method: str,
    user_email: Optional[str],
    now: datetime,
    count: int,
    window_seconds: int,
) -> None:
    """Record spike alert to database."""
    try:
        from app.core.database import get_database
        
        db = get_database()
        await db["error_spikes"].insert_one({
            "ts": now,
            "ip": ip,
            "status_code": status_code,
            "path": path,
            "method": method,
            "user": user_email,
            "count": count,
            "window_seconds": window_seconds,
            "severity": "high" if status_code >= 500 else "medium",
            "ttl_expires_at": now + timedelta(days=30),  # Auto-delete after 30 days
        })
        
        logger.error(
            f"SPIKE ALERT: {count}x HTTP {status_code} from {ip} in {window_seconds}s"
        )
    except Exception as e:
        logger.error(f"Failed to record spike alert: {e}")


def get_client_ip_for_tracking(request: Request) -> str:
    """Extract real client IP for tracking."""
    if x_forwarded := request.headers.get("X-Forwarded-For"):
        return x_forwarded.split(",")[0].strip()
    if x_real := request.headers.get("X-Real-IP"):
        return x_real.strip()
    return request.client.host if request.client else "unknown"
