from __future__ import annotations

import asyncio
import hashlib
import json
import logging
import re
from collections import defaultdict
from contextlib import suppress
from datetime import date, datetime, timedelta
from typing import Any, Dict, List, Optional
from zoneinfo import ZoneInfo

import contextvars
from app.core.config import settings
from app.services.system_config_service import system_config_service
from app.core.database import get_database
from app.services.email_service import get_email_service
from app.services.expiry_email_renderer import (
    build_expiry_email_subject,
    render_digest_email_html,
    render_digest_email_text,
    render_srl_export_email_html,
    render_srl_export_email_text,
    render_crud_notification_email_html,
    render_crud_notification_email_text,
)
from app.services.logger import activity_logger
from app.services.srl_export_service import build_srl_export_attachment

logger = logging.getLogger(__name__)

EXPIRY_LINK_PATH = "/admin/srl/expiring"
LOOKAHEAD_DAYS = 180
EMAIL_PATTERN = re.compile(r"^[^\s@]+@[^\s@]+\.[^\s@]+$")
RECIPIENT_GROUP_EXPIRY = "expiry"
RECIPIENT_GROUP_SRL = "srl"

_run_configs = contextvars.ContextVar("run_configs", default={})

def get_run_config(key: str, default: Any = None) -> Any:
    return _run_configs.get().get(key, getattr(settings, key, default))


def _get_business_timezone() -> ZoneInfo:
    timezone_name = get_run_config("EXPIRY_EMAIL_TIMEZONE") or "Asia/Bangkok"
    try:
        return ZoneInfo(timezone_name)
    except Exception:
        logger.warning("Invalid EXPIRY_EMAIL_TIMEZONE=%s, fallback to Asia/Bangkok", timezone_name)
        return ZoneInfo("Asia/Bangkok")


def _to_business_now(now: Optional[datetime] = None) -> datetime:
    tz = _get_business_timezone()
    if now is None:
        return datetime.now(tz)
    if now.tzinfo is None:
        return now.replace(tzinfo=ZoneInfo("UTC")).astimezone(tz)
    return now.astimezone(tz)


def _normalize_text(value: Any) -> str:
    if value is None:
        return ""
    return str(value).strip()


def _lower_text(value: Any) -> str:
    return _normalize_text(value).lower()


def _parse_date_any(value: Any) -> Optional[date]:
    if not value:
        return None
    if isinstance(value, datetime):
        return value.date()
    if isinstance(value, date):
        return value

    raw = _normalize_text(value)
    if not raw:
        return None

    try:
        return datetime.fromisoformat(raw.replace("Z", "+00:00")).date()
    except Exception:
        pass

    for fmt in ("%Y-%m-%d", "%d/%m/%Y", "%Y/%m/%d"):
        try:
            return datetime.strptime(raw, fmt).date()
        except ValueError:
            continue

    return None


def _days_remaining(value: Any) -> Optional[int]:
    parsed = _parse_date_any(value)
    if not parsed:
        return None
    return (parsed - _to_business_now().date()).days


def _parse_int_any(value: Any) -> Optional[int]:
    if value is None:
        return None
    if isinstance(value, bool):
        return None
    if isinstance(value, int):
        return value
    raw = _normalize_text(value)
    if not raw:
        return None
    try:
        return int(float(raw.replace(",", ".")))
    except Exception:
        return None


def _get_display_value(display: Dict[str, Any], *keys: str) -> str:
    for key in keys:
        if key in display and display.get(key) not in (None, ""):
            return _normalize_text(display.get(key))
    return ""


def _extract_customer_name(display: Dict[str, Any]) -> str:
    for key in (
        "End User",
        "customer_name",
        "Customer",
        "Deal Name",
        "SI",
        "customer",
    ):
        value = _get_display_value(display, key)
        if value:
            return value
    return ""


def _extract_expiry_fields(device: Dict[str, Any]) -> Dict[str, Any]:
    display = device.get("display") if isinstance(device.get("display"), dict) else {}
    if not isinstance(display, dict):
        display = {}

    end_value = _get_display_value(
        display,
        "End Date",
        "end_date",
        "END DATE",
        "Expiry Date",
        "expiry_date",
    ) or _normalize_text(device.get("end_date"))
    start_value = _get_display_value(display, "Start Date", "start_date", "START DATE") or _normalize_text(device.get("start_date"))
    serial_number = _get_display_value(display, "Serial Number", "serial_number", "Serial", "SERIAL NUMBER")
    year_value = _get_display_value(display, "Maintenance Year", "maintenance_year", "Year", "year")
    note_value = _get_display_value(display, "Note", "note")
    customer_name = _extract_customer_name(display)

    days_left = _days_remaining(end_value)
    if days_left is None:
        days_left = _parse_int_any(
            _get_display_value(
                display,
                "days_left",
                "Days Left",
                "daysRemaining",
                "days_remaining",
                "Số ngày còn lại",
            )
            or device.get("days_left")
            or device.get("days_remaining")
        )
    name = _normalize_text(device.get("name")) or _get_display_value(display, "Product Model", "Product", "Model") or "Thiết bị"

    return {
        "device_id": _normalize_text(device.get("_id")),
        "name": name,
        "brand": _normalize_text(device.get("brand")),
        "category": _normalize_text(device.get("category")),
        "serial_number": serial_number,
        "year": year_value,
        "start_date": start_value,
        "end_date": end_value,
        "note": note_value,
        "customer_name": customer_name,
        "days_left": days_left,
        "is_core": _is_core_device(device, display),
        "action": _suggest_action(days_left, _is_core_device(device, display)),
        "status_label": _status_label(days_left),
    }


def _is_core_device(device: Dict[str, Any], display: Dict[str, Any]) -> bool:
    criticality = _lower_text(display.get("Criticality") or display.get("criticality") or device.get("criticality"))
    if criticality in {"core", "critical", "tier-0", "tier0"}:
        return True

    haystack = " ".join(
        [
            _lower_text(device.get("name")),
            _lower_text(device.get("brand")),
            _lower_text(device.get("category")),
            _lower_text(display.get("Product Type")),
            _lower_text(display.get("Switch Type")),
            _lower_text(display.get("Device Type")),
            _lower_text(display.get("Description")),
        ]
    )
    
    # Try keywords from run_config
    keywords_raw = get_run_config("EXPIRY_EMAIL_CORE_KEYWORDS")
    if isinstance(keywords_raw, str):
        keywords = [item.strip().lower() for item in keywords_raw.split(",") if item.strip()]
    else:
        keywords = settings.get_expiry_email_core_keywords()
        
    for keyword in keywords:
        if keyword and keyword in haystack:
            return True
    return False


def _status_label(days_left: Optional[int]) -> str:
    if days_left is None:
        return "Chưa xác định"
    if days_left < 0:
        return f"Đã quá hạn {abs(days_left)} ngày"
    if days_left == 0:
        return "Còn 0 ngày"
    return f"Còn {days_left} ngày"


def _suggest_action(days_left: Optional[int], is_core: bool) -> str:
    if days_left is None:
        return "Kiểm tra lại dữ liệu hết hạn"
    if days_left < 0:
        return "Escalate ngay cho vendor và bộ phận phụ trách"
    if days_left == 0:
        return "Xác nhận trạng thái hỗ trợ kết thúc trong hôm nay"
    if days_left <= 7:
        return "Tạo yêu cầu gia hạn khẩn cấp"
    if days_left <= 30:
        return "Liên hệ nhà cung cấp và lấy báo giá"
    if is_core and days_left <= get_run_config("EXPIRY_EMAIL_CORE_THRESHOLD_DAYS"):
        return "Theo dõi hàng tuần và chuẩn bị gia hạn"
    if days_left <= 90:
        return "Đưa vào kế hoạch ngân sách quý tới"
    if days_left <= get_run_config("EXPIRY_EMAIL_LOOKAHEAD_DAYS"):
        return "Ghi nhận vào kế hoạch ngân sách năm"
    return "Theo dõi định kỳ"


def _normalize_recipient_list(raw_recipients: List[str]) -> List[str]:
    normalized: List[str] = []
    seen = set()
    for raw in raw_recipients:
        email = _lower_text(raw)
        if not email or email in seen:
            continue
        if not EMAIL_PATTERN.match(email):
            continue
        seen.add(email)
        normalized.append(email)
    return normalized


async def _format_recipient_list(
    db,
    recipients_override: Optional[List[str]] = None,
    recipient_group: str = RECIPIENT_GROUP_EXPIRY,
) -> List[str]:
    if recipients_override is not None:
        return _normalize_recipient_list(recipients_override)

    try:
        if db is not None:
            query = {"recipient_group": recipient_group}
            if recipient_group == RECIPIENT_GROUP_EXPIRY:
                query = {
                    "$or": [
                        {"recipient_group": RECIPIENT_GROUP_EXPIRY},
                        {"recipient_group": {"$exists": False}},
                    ]
                }
            saved_rows = await db["email_recipients"].find(
                query,
                {"email": 1},
            ).to_list(length=1000)
            saved_recipients = _normalize_recipient_list([str(row.get("email") or "") for row in saved_rows])
            if saved_recipients:
                return saved_recipients
    except Exception as exc:
        logger.warning("Failed to load saved email recipients from DB, fallback to env: %s", exc)

    if recipient_group == RECIPIENT_GROUP_SRL:
        recipients_raw = get_run_config("SRL_EMAIL_RECIPIENTS")
        if isinstance(recipients_raw, str):
            env_recipients = [item.strip() for item in recipients_raw.split(",") if item.strip()]
        else:
            env_recipients = settings.get_srl_email_recipients()

        return _normalize_recipient_list(env_recipients)

    recipients_raw = get_run_config("EXPIRY_EMAIL_RECIPIENTS")
    if isinstance(recipients_raw, str):
        env_recipients = [item.strip() for item in recipients_raw.split(",") if item.strip()]
    else:
        env_recipients = settings.get_expiry_email_recipients()
        
    return _normalize_recipient_list(env_recipients)


def _build_admin_link() -> str:
    base_url = (settings.VITE_BASE_URL or "").rstrip("/")
    if base_url:
        return f"{base_url}{EXPIRY_LINK_PATH}"
    return EXPIRY_LINK_PATH


def _group_items_by_threshold(items: List[Dict[str, Any]]) -> Dict[str, List[Dict[str, Any]]]:
    grouped: Dict[str, List[Dict[str, Any]]] = defaultdict(list)
    for item in items:
        days_left = item.get("days_left")
        is_core = bool(item.get("is_core"))
        if days_left is None:
            continue
        if days_left == 180:
            grouped["180"].append(item)
        elif days_left == 90:
            grouped["90"].append(item)
        elif days_left == 30:
            grouped["30"].append(item)
        elif days_left == 7:
            grouped["7"].append(item)
        elif days_left == 0:
            grouped["0"].append(item)
        elif -7 <= days_left < 0:
            grouped[f"overdue_{abs(days_left)}"].append(item)
        elif is_core and days_left <= get_run_config("EXPIRY_EMAIL_CORE_THRESHOLD_DAYS"):
            grouped["core_weekly"].append(item)
        elif 0 < days_left <= 30:
            grouped["weekly_30"].append(item)
        elif 0 < days_left <= get_run_config("EXPIRY_EMAIL_LOOKAHEAD_DAYS"):
            grouped["monthly_180"].append(item)
    return grouped


def _build_summary_stats(items: List[Dict[str, Any]]) -> Dict[str, int]:
    stats = {
        "within_180": 0,
        "within_90": 0,
        "within_30": 0,
        "within_7": 0,
        "today": 0,
        "overdue": 0,
        "core_weekly": 0,
    }
    for item in items:
        days_left = item.get("days_left")
        if days_left is None:
            continue
        if days_left < 0:
            stats["overdue"] += 1
        elif days_left == 0:
            stats["today"] += 1
        elif days_left <= 7:
            stats["within_7"] += 1
        elif days_left <= 30:
            stats["within_30"] += 1
        elif days_left <= 90:
            stats["within_90"] += 1
        elif days_left <= 180:
            stats["within_180"] += 1
        if item.get("is_core") and days_left <= get_run_config("EXPIRY_EMAIL_CORE_THRESHOLD_DAYS"):
            stats["core_weekly"] += 1
    return stats


def _build_milestone_snapshot(items: List[Dict[str, Any]], sample_limit: int = 3) -> Dict[str, Dict[str, Any]]:
    keys = ["180", "90", "30", "7", "0"]
    snapshot: Dict[str, Dict[str, Any]] = {
        key: {"count": 0, "samples": []}
        for key in keys
    }

    for item in items:
        days_left = item.get("days_left")
        if days_left is None:
            continue
        key = str(days_left)
        if key not in snapshot:
            continue
        bucket = snapshot[key]
        bucket["count"] += 1
        if len(bucket["samples"]) < max(1, int(sample_limit or 1)):
            bucket["samples"].append(
                {
                    "device_id": item.get("device_id"),
                    "name": item.get("name"),
                    "customer_name": item.get("customer_name"),
                    "end_date": item.get("end_date"),
                    "days_left": item.get("days_left"),
                }
            )

    return snapshot


def _build_milestone_preview_snapshot(items: List[Dict[str, Any]], sample_limit: int = 3) -> Dict[str, Dict[str, Any]]:
    keys = ["180", "90", "30", "7", "0"]
    target_by_key = {"180": 180, "90": 90, "30": 30, "7": 7, "0": 0}
    snapshot: Dict[str, Dict[str, Any]] = {
        key: {"count": 0, "exact_count": 0, "samples": []}
        for key in keys
    }

    def in_band(key: str, days_left: int) -> bool:
        if key == "180":
            return 91 <= days_left <= 180
        if key == "90":
            return 31 <= days_left <= 90
        if key == "30":
            return 8 <= days_left <= 30
        if key == "7":
            return 1 <= days_left <= 7
        if key == "0":
            return days_left == 0
        return False

    for item in items:
        raw_days_left = item.get("days_left")
        if not isinstance(raw_days_left, int):
            continue
        days_left = int(raw_days_left)
        for key in keys:
            if not in_band(key, days_left):
                continue
            bucket = snapshot[key]
            bucket["count"] += 1
            if days_left == target_by_key[key]:
                bucket["exact_count"] += 1

    normalized_sample_limit = max(1, int(sample_limit or 1))
    for key in keys:
        target = target_by_key[key]
        band_items = [
            item
            for item in items
            if isinstance(item.get("days_left"), int) and in_band(key, int(item.get("days_left")))
        ]
        band_items.sort(key=lambda item: abs(int(item.get("days_left")) - target))
        for item in band_items[:normalized_sample_limit]:
            snapshot[key]["samples"].append(
                {
                    "device_id": item.get("device_id"),
                    "name": item.get("name"),
                    "customer_name": item.get("customer_name"),
                    "end_date": item.get("end_date"),
                    "days_left": item.get("days_left"),
                }
            )

    return snapshot


async def _fetch_expiring_items(db) -> List[Dict[str, Any]]:
    cursor = db["srl_devices"].find(
        {},
        {
            "name": 1,
            "brand": 1,
            "category": 1,
            "display": 1,
            "image": 1,
            "images": 1,
            "criticality": 1,
            "start_date": 1,
            "end_date": 1,
            "days_left": 1,
            "days_remaining": 1,
        },
    ).limit(get_run_config("EXPIRY_EMAIL_BATCH_LIMIT"))
    devices = await cursor.to_list(length=get_run_config("EXPIRY_EMAIL_BATCH_LIMIT"))
    items: List[Dict[str, Any]] = []
    for device in devices:
        fields = _extract_expiry_fields(device)
        if fields["days_left"] is None:
            continue
        if fields["days_left"] > get_run_config("EXPIRY_EMAIL_LOOKAHEAD_DAYS"):
            continue
        items.append(fields)
    items.sort(key=lambda item: item["days_left"] if item["days_left"] is not None else 10**9)
    return items


async def get_expiry_milestone_preview(sample_limit: int = 3) -> Dict[str, Any]:
    db = get_database()

    config_keys = [
        "EXPIRY_EMAIL_TIMEZONE",
        "EXPIRY_EMAIL_LOOKAHEAD_DAYS",
        "EXPIRY_EMAIL_BATCH_LIMIT",
        "EXPIRY_EMAIL_CORE_THRESHOLD_DAYS",
        "EXPIRY_EMAIL_CORE_KEYWORDS",
    ]
    db_configs = await system_config_service.get_configs(config_keys)
    token = _run_configs.set(db_configs)
    try:
        items = await _fetch_expiring_items(db)
        snapshot = _build_milestone_preview_snapshot(items, sample_limit=sample_limit)
        return {
            "generated_at": _to_business_now().isoformat(),
            "timezone": get_run_config("EXPIRY_EMAIL_TIMEZONE") or "Asia/Bangkok",
            "lookahead_days": int(get_run_config("EXPIRY_EMAIL_LOOKAHEAD_DAYS") or LOOKAHEAD_DAYS),
            "total_items": len(items),
            "milestones": snapshot,
        }
    finally:
        _run_configs.reset(token)


async def _was_email_sent(db, hash_key: str, debounce_seconds: int) -> bool:
    if debounce_seconds <= 0:
        return False
    lower_bound = datetime.utcnow() - timedelta(seconds=debounce_seconds)
    existing = await db["expiry_email_deliveries"].find_one(
        {
            "hash_key": hash_key,
            "status": "sent",
            "sent_at": {"$gte": lower_bound},
        }
    )
    return existing is not None


async def _record_delivery(db, hash_key: str, recipient: str, payload: Dict[str, Any], status: str, error: Optional[str] = None) -> None:
    await db["expiry_email_deliveries"].insert_one(
        {
            "hash_key": hash_key,
            "recipient": recipient,
            "payload": payload,
            "status": status,
            "error": error,
            "sent_at": datetime.utcnow(),
            "created_at": datetime.utcnow(),
        }
    )


async def send_expiry_email_digest(
    now: Optional[datetime] = None,
    force: bool = False,
    force_window: str = "all",
    recipients_override: Optional[List[str]] = None,
    data_change_trigger: bool = False,
    recipient_group: str = RECIPIENT_GROUP_EXPIRY,
    srl_only: bool = False,
    skip_debounce: bool = False,
) -> Dict[str, Any]:
    now = _to_business_now(now)
    db = get_database()
    
    config_keys = [
        "EXPIRY_EMAIL_ENABLED", "EXPIRY_EMAIL_RECIPIENTS", "EXPIRY_EMAIL_DAILY_HOUR",
        "EXPIRY_EMAIL_TIMEZONE", "EXPIRY_EMAIL_WEEKLY_DAY", "EXPIRY_EMAIL_WEEKLY_HOUR",
        "EXPIRY_EMAIL_MONTHLY_DAY", "EXPIRY_EMAIL_MONTHLY_HOUR", "EXPIRY_EMAIL_LOOKAHEAD_DAYS",
        "EXPIRY_EMAIL_CORE_THRESHOLD_DAYS", "EXPIRY_EMAIL_CORE_KEYWORDS", "EXPIRY_EMAIL_RETRY_DELAY_MINUTES",
        "EXPIRY_EMAIL_BATCH_LIMIT", "EXPIRY_EMAIL_DEBOUNCE_SECONDS", "EXPIRY_EMAIL_IMMEDIATE_MILESTONES", "EXPIRY_EMAIL_MANUAL_COOLDOWN_SECONDS",
        "EXPIRY_EMAIL_MANUAL_MAX_RECIPIENTS_PER_REQUEST", "EXPIRY_EMAIL_MANUAL_ACTOR_THROTTLE_SECONDS",
    ]
    db_configs = await system_config_service.get_configs(config_keys)
    token = _run_configs.set(db_configs)

    try:
        async def _log_weekly_monthly_audit(status: str, sent: int = 0, reason: str = "") -> None:
            if srl_only:
                return
            if not (weekly_window or monthly_window):
                return
            try:
                window_labels: List[str] = []
                if weekly_window:
                    window_labels.append("weekly")
                if monthly_window:
                    window_labels.append("monthly")
                await activity_logger.log_activity(
                    action="EXPIRY_EMAIL_DIGEST_WINDOW_RUN",
                    user={"id": "system", "email": "scheduler@system.local", "role": "system"},
                    target="Expiry Email Digest",
                    details={
                        "window": window_labels,
                        "forced": force,
                        "force_window": str(force_window or "all"),
                        "status": status,
                        "reason": reason,
                        "sent": int(sent or 0),
                        "timezone": get_run_config("EXPIRY_EMAIL_TIMEZONE"),
                        "timestamp": now.isoformat(),
                        "milestones": {k: milestone_snapshot[k]["count"] for k in ["180", "90", "30", "7", "0"]} if 'milestone_snapshot' in locals() else None,
                    },
                )
            except Exception as exc:
                logger.warning("Failed to write weekly/monthly audit log: %s", exc)

        enabled = get_run_config("EXPIRY_EMAIL_ENABLED")
        if not enabled and not force:
            return {"enabled": False, "sent": 0, "skipped": True}

        recipients = await _format_recipient_list(db, recipients_override, recipient_group=recipient_group)
        if not recipients:
            logger.warning("Expiry email notifications are enabled but no recipients are configured")
            return {"enabled": True, "sent": 0, "skipped": True, "reason": "no_recipients"}

        email_service = await get_email_service(db)
        if not email_service:
            logger.warning("SMTP is not configured or disabled; skip expiry email digest")
            return {"enabled": True, "sent": 0, "skipped": True, "reason": "smtp_disabled"}

        normalized_force_window = str(force_window or "all").strip().lower()
        if normalized_force_window not in {"all", "daily", "weekly", "monthly"}:
            normalized_force_window = "all"

        if force:
            daily_window = normalized_force_window in {"all", "daily"}
            weekly_window = normalized_force_window in {"all", "weekly"}
            monthly_window = normalized_force_window in {"all", "monthly"}
        else:
            daily_window = now.hour >= get_run_config("EXPIRY_EMAIL_DAILY_HOUR")
            weekly_window = now.weekday() == get_run_config("EXPIRY_EMAIL_WEEKLY_DAY") and now.hour >= get_run_config("EXPIRY_EMAIL_WEEKLY_HOUR")
            monthly_window = now.day == get_run_config("EXPIRY_EMAIL_MONTHLY_DAY") and now.hour >= get_run_config("EXPIRY_EMAIL_MONTHLY_HOUR")
        # SRL export attachment must be isolated from expiry digest sends.
        include_export_attachment = srl_only or data_change_trigger

        items = await _fetch_expiring_items(db)
        grouped = _group_items_by_threshold(items)
        stats = _build_summary_stats(items)
        milestone_snapshot = _build_milestone_snapshot(items)
        has_exact_milestone_hit = any(
            int(milestone_snapshot[key]["count"]) > 0 for key in ["180", "90", "30", "7", "0"]
        )
        immediate_milestones_enabled = bool(get_run_config("EXPIRY_EMAIL_IMMEDIATE_MILESTONES", True))
        lookahead_days = int(get_run_config("EXPIRY_EMAIL_LOOKAHEAD_DAYS") or LOOKAHEAD_DAYS)
        weekly_monthly_items: List[Dict[str, Any]] = [
            item
            for item in items
            if isinstance(item.get("days_left"), int) and 0 <= int(item.get("days_left")) <= lookahead_days
        ]

        if weekly_window and weekly_monthly_items:
            logger.info(
                "Weekly digest window: range 180->0 size=%s milestones=%s",
                len(weekly_monthly_items),
                {k: milestone_snapshot[k]["count"] for k in ["180", "90", "30", "7", "0"]},
            )
        if monthly_window and weekly_monthly_items:
            logger.info(
                "Monthly digest window: range 180->0 size=%s milestones=%s",
                len(weekly_monthly_items),
                {k: milestone_snapshot[k]["count"] for k in ["180", "90", "30", "7", "0"]},
            )

        daily_sections: List[Dict[str, Any]] = []
        should_send_daily = daily_window or (immediate_milestones_enabled and has_exact_milestone_hit)
        if not srl_only and should_send_daily:
            if grouped.get("180"):
                daily_sections.append({"title": "Mốc 180 ngày", "subtitle": "Thiết bị chạm vùng vàng 180 ngày.", "items": grouped["180"]})
            if grouped.get("90"):
                daily_sections.append({"title": "Mốc 90 ngày", "subtitle": "Mốc 90 ngày cần chuẩn bị gia hạn.", "items": grouped["90"]})
            if grouped.get("30"):
                daily_sections.append({"title": "Mốc 30 ngày (QUAN TRỌNG)", "subtitle": "Mốc 30 ngày cần liên hệ nhà cung cấp lấy báo giá.", "items": grouped["30"]})
            if grouped.get("7"):
                daily_sections.append({"title": "Mốc 7 ngày", "subtitle": "Thiết bị còn 7 ngày hoặc ít hơn cần ưu tiên xử lý.", "items": grouped["7"]})
            if grouped.get("0"):
                daily_sections.append({"title": "HẾT HẠN HÔM NAY", "subtitle": "Cần tạo yêu cầu gia hạn ngay.", "items": grouped["0"]})

        weekly_sections: List[Dict[str, Any]] = []
        if not srl_only and weekly_window:
            if weekly_monthly_items:
                weekly_sections.append({
                    "title": "Tổng hợp hàng tuần (mốc 180 -> 0 ngày)",
                    "subtitle": "Tổng hợp tất cả thiết bị còn hạn từ 180 ngày đến 0 ngày.",
                    "items": weekly_monthly_items,
                })

        monthly_sections: List[Dict[str, Any]] = []
        if not srl_only and monthly_window:
            if weekly_monthly_items:
                monthly_sections.append({
                    "title": "Tổng hợp đầu tháng (mốc 180 -> 0 ngày)",
                    "subtitle": "Tổng hợp đầu tháng cho tất cả thiết bị còn hạn từ 180 ngày đến 0 ngày.",
                    "items": weekly_monthly_items,
                })

        overdue_sections: List[Dict[str, Any]] = []
        if not srl_only and not weekly_window and not monthly_window:
            for d in range(1, 8):
                key = f"overdue_{d}"
                if grouped.get(key):
                    overdue_sections.append({"title": f"Quá hạn {d} ngày", "subtitle": f"Thiết bị đã quá hạn được {d} ngày.", "items": grouped[key]})

        sections = daily_sections + weekly_sections + monthly_sections + overdue_sections
        if not sections and not include_export_attachment:
            await _log_weekly_monthly_audit(status="skipped", sent=0, reason="no_sections")
            return {"enabled": True, "sent": 0, "skipped": True, "reason": "no_sections"}

        export_attachment: Optional[Dict[str, Any]] = None
        export_error: Optional[str] = None
        if include_export_attachment:
            try:
                export_attachment = await build_srl_export_attachment(db, now=now)
            except Exception as exc:
                logger.error("Failed to build SRL export attachment for digest: %s", exc)
                export_error = str(exc)

        sent_count = 0
        actually_sent_recipients: List[str] = []
        total_items = len({item["device_id"] for section in sections for item in section["items"]})
        
        for recipient in recipients:
            payload = {
                "recipient": recipient,  # Include recipient so each person has an independent debounce
                "stats": stats,
                "sections_count": len(sections),
                "export_file": export_attachment.get("filename") if export_attachment else None,
                "export_rows": export_attachment.get("row_count") if export_attachment else 0,
                "timezone": get_run_config("EXPIRY_EMAIL_TIMEZONE"),
                "srl_only": srl_only,
            }
            hash_key = hashlib.sha256(json.dumps(payload, ensure_ascii=False, sort_keys=True).encode("utf-8")).hexdigest()
            # Debounce prevents the scheduler from re-sending identical content too often.
            # Manual sends (skip_debounce=True) bypass this — they already have a
            # per-recipient cooldown enforced at the API layer (EXPIRY_EMAIL_MANUAL_COOLDOWN_SECONDS).
            if not skip_debounce and await _was_email_sent(db, hash_key, get_run_config("EXPIRY_EMAIL_DEBOUNCE_SECONDS")):
                logger.info("Debounce skip for recipient %s (hash %s)", recipient, hash_key[:12])
                continue


            # Determine HTML/text and subject for each recipient
            if sections:
                subject = build_expiry_email_subject(bool(monthly_sections), bool(weekly_sections), bool(daily_sections), total_items)
                if export_attachment:
                    subject = f"{subject} + SRL Export"
                html_content = render_digest_email_html(recipient, sections, stats)
                text_content = render_digest_email_text(recipient, sections, stats)
            elif include_export_attachment and export_attachment:
                file_name = export_attachment["filename"]
                file_version = export_attachment.get("version") or "-"
                file_rows = int(export_attachment.get("row_count", 0))
                subject = f"[AITC] SRL Export cập nhật dữ liệu - {file_name}"
                html_content = render_srl_export_email_html(recipient, file_name, file_version, file_rows, now)
                text_content = render_srl_export_email_text(recipient, file_name, file_version, file_rows, now)
            else:
                continue

            attachments = []
            if export_attachment:
                attachments.append({
                    "filename": export_attachment["filename"],
                    "content_bytes": export_attachment["content_bytes"],
                    "mime_type": export_attachment["mime_type"],
                })

            ok = await email_service.send_email(
                to_email=recipient,
                subject=subject,
                html_content=html_content,
                text_content=text_content,
                attachments=attachments,
                context={
                    "module": "srl_export_email" if srl_only else "expiry_email",
                    "forced": force,
                    "data_change_trigger": data_change_trigger,
                    "recipient_group": recipient_group,
                    "srl_only": srl_only,
                    "export_file": export_attachment.get("filename") if export_attachment else None,
                    "export_rows": export_attachment.get("row_count") if export_attachment else 0,
                    "export_error": export_error,
                },
            )
            await _record_delivery(db, hash_key, recipient, payload, "sent" if ok else "failed", None if ok else "Failed to send email")
            if ok:
                sent_count += 1
                actually_sent_recipients.append(recipient)

    finally:
        _run_configs.reset(token)

    await _log_weekly_monthly_audit(status="sent" if sent_count > 0 else "skipped", sent=sent_count, reason="")

    return {
        "enabled": True,
        "sent": sent_count,
        "skipped": False,
        "accepted_recipients": actually_sent_recipients,
        "milestones": {k: milestone_snapshot[k]["count"] for k in ["180", "90", "30", "7", "0"]},
    }


async def run_expiry_email_scheduler(stop_event: asyncio.Event) -> None:
    logger.info("Expiry email scheduler started")
    while not stop_event.is_set():
        try:
            await send_expiry_email_digest()
        except Exception as exc:
            logger.exception("Expiry email scheduler failed: %s", exc)

        try:
            from app.services.notification_service import scan_all_devices_for_expiry_notifications
            await scan_all_devices_for_expiry_notifications()
        except Exception as exc:
            logger.exception("Background expiry notification scan failed: %s", exc)

        # Reload retry interval dynamically so admin config changes apply
        # without requiring backend restart.
        try:
            retry_minutes = await system_config_service.get_config(
                "EXPIRY_EMAIL_RETRY_DELAY_MINUTES",
                settings.EXPIRY_EMAIL_RETRY_DELAY_MINUTES,
            )
            retry_seconds = max(1, int(retry_minutes or settings.EXPIRY_EMAIL_RETRY_DELAY_MINUTES)) * 60
            interval_seconds = min(retry_seconds, 15 * 60)
        except Exception:
            interval_seconds = min(max(1, int(settings.EXPIRY_EMAIL_RETRY_DELAY_MINUTES)) * 60, 15 * 60)

        try:
            await asyncio.wait_for(stop_event.wait(), timeout=interval_seconds)
        except asyncio.TimeoutError:
            continue
    logger.info("Expiry email scheduler stopped")


async def run_expiry_email_once() -> Dict[str, Any]:
    return await send_expiry_email_digest()


async def run_expiry_email_once_forced() -> Dict[str, Any]:
    return await send_expiry_email_digest(force=True)


async def run_expiry_email_once_forced_window(window: str) -> Dict[str, Any]:
    return await send_expiry_email_digest(force=True, force_window=window)


async def run_expiry_email_once_for_recipients(recipients: List[str]) -> Dict[str, Any]:
    """Manual send for expiry digest – bypasses scheduler debounce."""
    return await send_expiry_email_digest(force=True, recipients_override=recipients, skip_debounce=True)



async def run_expiry_email_for_data_change() -> Dict[str, Any]:
    return await send_expiry_email_digest(
        data_change_trigger=True,
        recipient_group=RECIPIENT_GROUP_SRL,
        srl_only=True,
    )


async def run_srl_export_once_for_recipients(recipients: List[str]) -> Dict[str, Any]:
    """Manual send for SRL export – bypasses scheduler debounce."""
    return await send_expiry_email_digest(
        force=True,
        recipients_override=recipients,
        recipient_group=RECIPIENT_GROUP_SRL,
        srl_only=True,
        skip_debounce=True,
    )



def queue_expiry_email_for_data_change() -> None:
    try:
        asyncio.create_task(run_expiry_email_for_data_change())
    except RuntimeError:
        logger.warning("No active event loop to queue expiry email for data change")


async def send_immediate_crud_notification(
    action_title: str,
    resource_name: str,
    actor_email: str,
    changes: Optional[List[Dict[str, str]]] = None,
    include_srl_export: bool = False,
) -> Dict[str, Any]:
    db = get_database()
    email_service = await get_email_service(db)
    if not email_service:
        logger.warning("SMTP is not configured or disabled; skip immediate crud notification")
        return {"success": False, "reason": "smtp_disabled"}
    
    recipients = await _format_recipient_list(db, recipient_group=RECIPIENT_GROUP_SRL)
    if not recipients:
        logger.warning("No recipients in 'srl' group; skip immediate crud notification")
        return {"success": False, "reason": "no_recipients"}
    
    timestamp = _to_business_now()
    html_content = render_crud_notification_email_html(
        action_title=action_title,
        resource_name=resource_name,
        actor_email=actor_email,
        timestamp=timestamp,
        changes=changes
    )
    text_content = render_crud_notification_email_text(
        action_title=action_title,
        resource_name=resource_name,
        actor_email=actor_email,
        timestamp=timestamp,
        changes=changes
    )
    
    attachments = []
    if include_srl_export:
        try:
            export_attachment = await build_srl_export_attachment(db, now=timestamp)
            if export_attachment:
                attachments.append({
                    "filename": export_attachment["filename"],
                    "content_bytes": export_attachment["content_bytes"],
                    "mime_type": export_attachment["mime_type"],
                })
        except Exception as exc:
            logger.error("Failed to build SRL export attachment for crud notification: %s", exc)

    subject = f"[AITC Notification] {action_title}: {resource_name}"
    
    sent_count = 0
    for recipient in recipients:
        ok = await email_service.send_email(
            to_email=recipient,
            subject=subject,
            html_content=html_content,
            text_content=text_content,
            attachments=attachments,
            context={
                "module": "srl_crud_notification",
                "action": action_title,
                "actor": actor_email,
                "resource": resource_name,
            }
        )
        if ok:
            sent_count += 1
            
    return {"success": sent_count > 0, "sent": sent_count}


async def run_immediate_crud_notification(**kwargs) -> None:
    try:
        await send_immediate_crud_notification(**kwargs)
    except Exception as exc:
        logger.error("Failed to run immediate crud notification: %s", exc)


def queue_immediate_crud_notification(**kwargs) -> None:
    try:
        asyncio.create_task(run_immediate_crud_notification(**kwargs))
    except RuntimeError:
        logger.warning("No active event loop to queue immediate crud notification")
