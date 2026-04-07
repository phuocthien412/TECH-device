from __future__ import annotations

import asyncio
import hashlib
import json
import logging
import re
from collections import defaultdict
from contextlib import suppress
from datetime import date, datetime
from typing import Any, Dict, List, Optional
from zoneinfo import ZoneInfo

from app.core.config import settings
from app.core.database import get_database
from app.services.email_service import get_email_service
from app.services.expiry_email_renderer import (
    build_expiry_email_subject,
    render_digest_email_html,
    render_digest_email_text,
)

logger = logging.getLogger(__name__)

EXPIRY_LINK_PATH = "/admin/srl/expiring"
LOOKAHEAD_DAYS = 180
EMAIL_PATTERN = re.compile(r"^[^\s@]+@[^\s@]+\.[^\s@]+$")


def _get_business_timezone() -> ZoneInfo:
    timezone_name = settings.EXPIRY_EMAIL_TIMEZONE or "Asia/Bangkok"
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

    end_value = _get_display_value(display, "End Date", "end_date", "END DATE", "Expiry Date", "expiry_date")
    start_value = _get_display_value(display, "Start Date", "start_date", "START DATE")
    serial_number = _get_display_value(display, "Serial Number", "serial_number", "Serial", "SERIAL NUMBER")
    year_value = _get_display_value(display, "Maintenance Year", "maintenance_year", "Year", "year")
    note_value = _get_display_value(display, "Note", "note")
    customer_name = _extract_customer_name(display)

    days_left = _days_remaining(end_value)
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
    for keyword in settings.get_expiry_email_core_keywords():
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
    if is_core and days_left <= settings.EXPIRY_EMAIL_CORE_THRESHOLD_DAYS:
        return "Theo dõi hàng tuần và chuẩn bị gia hạn"
    if days_left <= 90:
        return "Đưa vào kế hoạch ngân sách quý tới"
    if days_left <= settings.EXPIRY_EMAIL_LOOKAHEAD_DAYS:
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


async def _format_recipient_list(db, recipients_override: Optional[List[str]] = None) -> List[str]:
    if recipients_override is not None:
        return _normalize_recipient_list(recipients_override)

    try:
        if db is not None:
            saved_rows = await db["email_recipients"].find({}, {"email": 1}).to_list(length=1000)
            saved_recipients = _normalize_recipient_list([str(row.get("email") or "") for row in saved_rows])
            if saved_recipients:
                return saved_recipients
    except Exception as exc:
        logger.warning("Failed to load saved email recipients from DB, fallback to env: %s", exc)

    return _normalize_recipient_list(settings.get_expiry_email_recipients())


def _build_admin_link() -> str:
    base_url = (settings.VITE_BASE_URL or "").rstrip("/")
    if base_url:
        return f"{base_url}{EXPIRY_LINK_PATH}"
    return EXPIRY_LINK_PATH


def _chunk_by_milestone(items: List[Dict[str, Any]]) -> Dict[str, List[Dict[str, Any]]]:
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
        elif is_core and days_left <= settings.EXPIRY_EMAIL_CORE_THRESHOLD_DAYS:
            grouped["core_weekly"].append(item)
        elif 0 < days_left <= 30:
            grouped["weekly_30"].append(item)
        elif 0 < days_left <= settings.EXPIRY_EMAIL_LOOKAHEAD_DAYS:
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
        if item.get("is_core") and days_left <= settings.EXPIRY_EMAIL_CORE_THRESHOLD_DAYS:
            stats["core_weekly"] += 1
    return stats


async def _load_expiry_items(db) -> List[Dict[str, Any]]:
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
        },
    ).limit(settings.EXPIRY_EMAIL_BATCH_LIMIT)
    devices = await cursor.to_list(length=settings.EXPIRY_EMAIL_BATCH_LIMIT)
    items: List[Dict[str, Any]] = []
    for device in devices:
        fields = _extract_expiry_fields(device)
        if fields["days_left"] is None:
            continue
        if fields["days_left"] > settings.EXPIRY_EMAIL_LOOKAHEAD_DAYS:
            continue
        items.append(fields)
    items.sort(key=lambda item: item["days_left"] if item["days_left"] is not None else 10**9)
    return items


async def _was_email_sent(db, hash_key: str) -> bool:
    existing = await db["expiry_email_deliveries"].find_one({"hash_key": hash_key, "status": "sent"})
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
    recipients_override: Optional[List[str]] = None,
) -> Dict[str, Any]:
    now = _to_business_now(now)
    db = get_database()

    if not settings.EXPIRY_EMAIL_ENABLED and not force:
        return {"enabled": False, "sent": 0, "skipped": True}

    recipients = await _format_recipient_list(db, recipients_override)
    if not recipients:
        logger.warning("Expiry email notifications are enabled but no recipients are configured")
        return {"enabled": True, "sent": 0, "skipped": True, "reason": "no_recipients"}

    email_service = await get_email_service(db)
    if not email_service:
        logger.warning("SMTP is not configured or disabled; skip expiry email digest")
        return {"enabled": True, "sent": 0, "skipped": True, "reason": "smtp_disabled"}

    items = await _load_expiry_items(db)
    if not items:
        return {"enabled": True, "sent": 0, "skipped": True, "reason": "no_items"}

    grouped = _chunk_by_milestone(items)
    stats = _build_summary_stats(items)

    daily_sections: List[Dict[str, Any]] = []
    if force or now.hour >= settings.EXPIRY_EMAIL_DAILY_HOUR:
        if grouped.get("180"):
            daily_sections.append({"title": "Mốc 180 ngày", "subtitle": "Thiết bị chạm vùng vàng 180 ngày.", "items": grouped["180"]})
        if grouped.get("90"):
            daily_sections.append({"title": "Mốc 90 ngày", "subtitle": "Thiết bị cần vào kế hoạch ngân sách quý tới.", "items": grouped["90"]})
        if grouped.get("30"):
            daily_sections.append({"title": "Mốc 30 ngày", "subtitle": "Nhắc nhở các thiết bị chưa xử lý.", "items": grouped["30"]})
        if grouped.get("7"):
            daily_sections.append({"title": "Mốc 7 ngày", "subtitle": "Cảnh báo đỏ cho thiết bị quan trọng.", "items": grouped["7"]})
        if grouped.get("0"):
            daily_sections.append({"title": "Ngày cuối cùng", "subtitle": "Dịch vụ/hỗ trợ sẽ kết thúc vào cuối ngày hôm nay.", "items": grouped["0"]})
        overdue_items: List[Dict[str, Any]] = []
        for day in range(1, 8):
            overdue_items.extend(grouped.get(f"overdue_{day}", []))
        if overdue_items:
            daily_sections.append({"title": "Quá hạn 1-7 ngày", "subtitle": "Thiết bị đang hoạt động trong trạng thái không còn bảo vệ/hỗ trợ.", "items": overdue_items})

    weekly_sections: List[Dict[str, Any]] = []
    if force or (now.weekday() == settings.EXPIRY_EMAIL_WEEKLY_DAY and now.hour >= settings.EXPIRY_EMAIL_WEEKLY_HOUR):
        weekly_items = grouped.get("weekly_30", [])
        core_items = grouped.get("core_weekly", [])
        if weekly_items:
            weekly_sections.append({"title": "Tổng hợp tuần - 30 ngày tới", "subtitle": "Danh sách thiết bị cần xử lý trong tuần này.", "items": weekly_items})
        if core_items:
            weekly_sections.append({"title": "Core devices - nhắc định kỳ", "subtitle": "Thiết bị hạ tầng trọng yếu cần follow mỗi tuần từ 60 ngày trở xuống.", "items": core_items})

    monthly_sections: List[Dict[str, Any]] = []
    if force or (now.day == settings.EXPIRY_EMAIL_MONTHLY_DAY and now.hour >= settings.EXPIRY_EMAIL_MONTHLY_HOUR):
        monthly_items = grouped.get("monthly_180", [])
        if monthly_items:
            monthly_sections.append({"title": "Tổng hợp tháng - 180 ngày tới", "subtitle": "Danh sách thiết bị cần đưa vào kế hoạch ngân sách hoặc gia hạn.", "items": monthly_items})

    seen_device_ids = set()
    for section in daily_sections:
        seen_device_ids.update(item["device_id"] for item in section["items"])

    def _dedupe_sections(sections: List[Dict[str, Any]]) -> List[Dict[str, Any]]:
        deduped_sections: List[Dict[str, Any]] = []
        for section in sections:
            filtered_items = [item for item in section["items"] if item["device_id"] not in seen_device_ids]
            if filtered_items:
                deduped_sections.append({**section, "items": filtered_items})
                seen_device_ids.update(item["device_id"] for item in filtered_items)
        return deduped_sections

    weekly_sections = _dedupe_sections(weekly_sections)
    monthly_sections = _dedupe_sections(monthly_sections)

    if not daily_sections and not weekly_sections and not monthly_sections:
        return {"enabled": True, "sent": 0, "skipped": True, "reason": "no_sections"}

    sent_count = 0
    iso_week = now.isocalendar().week
    daily_bucket = now.date().isoformat() if daily_sections else None
    weekly_bucket = f"{now.year}-W{iso_week:02d}" if weekly_sections else None
    monthly_bucket = f"{now.year}-{now.month:02d}" if monthly_sections else None
    for recipient in recipients:
        sections = [*daily_sections, *weekly_sections, *monthly_sections]
        total_items = len({item["device_id"] for section in sections for item in section["items"]})
        payload = {
            "recipient": recipient,
            "sections": [
                {
                    "title": section["title"],
                    "subtitle": section["subtitle"],
                    "device_ids": [item["device_id"] for item in section["items"]],
                }
                for section in sections
            ],
            "stats": stats,
            "daily_bucket": daily_bucket,
            "weekly_bucket": weekly_bucket,
            "monthly_bucket": monthly_bucket,
            "timezone": settings.EXPIRY_EMAIL_TIMEZONE,
        }
        hash_key = hashlib.sha256(json.dumps(payload, ensure_ascii=False, sort_keys=True).encode("utf-8")).hexdigest()
        if await _was_email_sent(db, hash_key):
            continue

        subject = build_expiry_email_subject(bool(monthly_sections), bool(weekly_sections), bool(daily_sections), total_items)
        html_content = render_digest_email_html(recipient, sections, stats)
        text_content = render_digest_email_text(recipient, sections, stats)

        ok = await email_service.send_email(
            to_email=recipient,
            subject=subject,
            html_content=html_content,
            text_content=text_content,
            context={"module": "expiry_email", "forced": force},
        )
        await _record_delivery(db, hash_key, recipient, payload, "sent" if ok else "failed", None if ok else "Failed to send email")
        if ok:
            sent_count += 1

    return {"enabled": True, "sent": sent_count, "skipped": False}


async def run_expiry_email_scheduler(stop_event: asyncio.Event) -> None:
    logger.info("Expiry email scheduler started")
    retry_seconds = max(1, settings.EXPIRY_EMAIL_RETRY_DELAY_MINUTES) * 60
    interval_seconds = min(retry_seconds, 15 * 60)
    while not stop_event.is_set():
        try:
            await send_expiry_email_digest()
        except Exception as exc:
            logger.exception("Expiry email scheduler failed: %s", exc)
        try:
            await asyncio.wait_for(stop_event.wait(), timeout=interval_seconds)
        except asyncio.TimeoutError:
            continue
    logger.info("Expiry email scheduler stopped")


async def run_expiry_email_once() -> Dict[str, Any]:
    return await send_expiry_email_digest()


async def run_expiry_email_once_forced() -> Dict[str, Any]:
    return await send_expiry_email_digest(force=True)


async def run_expiry_email_once_for_recipients(recipients: List[str]) -> Dict[str, Any]:
    return await send_expiry_email_digest(force=True, recipients_override=recipients)
