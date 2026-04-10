from __future__ import annotations

from datetime import datetime
from html import escape
from pathlib import Path
from typing import Any, Dict, List

from app.core.config import settings

EXPIRY_LINK_PATH = "/admin/srl/expiring"
_TEMPLATE_DIR = Path(__file__).resolve().parent.parent / "templates"
_EXPIRY_DIGEST_TEMPLATE = _TEMPLATE_DIR / "expiry_digest.html"
_SRL_EXPORT_TEMPLATE = _TEMPLATE_DIR / "srl_export_digest.html"
_CRUD_NOTIFICATION_TEMPLATE = _TEMPLATE_DIR / "crud_notification.html"


def build_expiry_email_subject(has_monthly: bool, has_weekly: bool, has_daily: bool, total_items: int) -> str:
    parts: List[str] = ["[AITC] Expiry Alert"]
    if has_monthly:
        parts.append("Monthly")
    if has_weekly:
        parts.append("Weekly")
    if has_daily:
        parts.append("Daily")
    return f"{' - '.join(parts)} ({total_items} device(s))"


def build_admin_link() -> str:
    base_url = (settings.VITE_BASE_URL or "").rstrip("/")
    if base_url:
        return f"{base_url}{EXPIRY_LINK_PATH}"
    return EXPIRY_LINK_PATH


def render_device_table(items: List[Dict[str, Any]]) -> str:
    if not items:
        return '<p style="margin:0;color:#94a3b8;">Không có thiết bị phù hợp trong mốc này.</p>'

    rows: List[str] = []
    for index, item in enumerate(items):
        row_bg = "#0f172a" if index % 2 == 0 else "#111b30"
        status_label = escape(item.get("status_label") or "-")
        status_lower = (item.get("status_label") or "").lower()
        if "quá hạn" in status_lower:
            status_chip = (
                f"<span style=\"display:inline-block;background:#fee2e2;color:#991b1b;border:1px solid #fecaca;border-radius:999px;padding:3px 8px;font-size:12px;font-weight:700;\">{status_label}</span>"
            )
        elif "còn" in status_lower:
            status_chip = (
                f"<span style=\"display:inline-block;background:#e0f2fe;color:#075985;border:1px solid #bae6fd;border-radius:999px;padding:3px 8px;font-size:12px;font-weight:700;\">{status_label}</span>"
            )
        else:
            status_chip = (
                f"<span style=\"display:inline-block;background:#e2e8f0;color:#334155;border:1px solid #cbd5e1;border-radius:999px;padding:3px 8px;font-size:12px;font-weight:700;\">{status_label}</span>"
            )

        rows.append(
            f"<tr style=\"background:{row_bg};\">"
            f"<td style=\"padding:12px 10px;border-bottom:1px solid #253248;vertical-align:top;font-weight:700;color:#f8fafc;line-height:1.45;\">{escape(item['name'])}"
            f"<div style=\"font-size:12px;color:#94a3b8;margin-top:6px;font-weight:500;\">{escape(item.get('customer_name') or '-')}</div></td>"
            f"<td style=\"padding:12px 10px;border-bottom:1px solid #253248;vertical-align:top;color:#e2e8f0;\">{escape(item.get('serial_number') or '-')}</td>"
            f"<td style=\"padding:12px 10px;border-bottom:1px solid #253248;vertical-align:top;color:#e2e8f0;\">{escape(item.get('year') or '-')}</td>"
            f"<td style=\"padding:12px 10px;border-bottom:1px solid #253248;vertical-align:top;color:#e2e8f0;\">{escape(item.get('start_date') or '-')}</td>"
            f"<td style=\"padding:12px 10px;border-bottom:1px solid #253248;vertical-align:top;color:#e2e8f0;\">{escape(item.get('end_date') or '-')}</td>"
            f"<td style=\"padding:12px 10px;border-bottom:1px solid #253248;vertical-align:top;\">{status_chip}<div style=\"font-size:12px;color:#94a3b8;margin-top:6px;line-height:1.45;\">{escape(item.get('note') or '')}</div></td>"
            f"<td style=\"padding:12px 10px;border-bottom:1px solid #253248;vertical-align:top;color:#e2e8f0;line-height:1.45;\">{escape(item.get('action') or '-')}</td>"
            "</tr>"
        )

    return (
        "<table style=\"width:100%;border-collapse:separate;border-spacing:0;margin-top:12px;font-size:14px;border:1px solid #2b3a52;border-radius:12px;overflow:hidden;background:#0f172a;\">"
        "<thead><tr style=\"background:#172036;color:#e2e8f0;\">"
        "<th style=\"padding:12px 10px;text-align:left;border-bottom:1px solid #2b3a52;font-weight:700;\">Thiết bị</th>"
        "<th style=\"padding:12px 10px;text-align:left;border-bottom:1px solid #2b3a52;font-weight:700;\">Serial</th>"
        "<th style=\"padding:12px 10px;text-align:left;border-bottom:1px solid #2b3a52;font-weight:700;\">Year</th>"
        "<th style=\"padding:12px 10px;text-align:left;border-bottom:1px solid #2b3a52;font-weight:700;\">Start Date</th>"
        "<th style=\"padding:12px 10px;text-align:left;border-bottom:1px solid #2b3a52;font-weight:700;\">End Date</th>"
        "<th style=\"padding:12px 10px;text-align:left;border-bottom:1px solid #2b3a52;font-weight:700;\">Trạng thái / Note</th>"
        "<th style=\"padding:12px 10px;text-align:left;border-bottom:1px solid #2b3a52;font-weight:700;\">Hành động đề xuất</th>"
        "</tr></thead>"
        f"<tbody>{''.join(rows)}</tbody></table>"
    )


def render_section(title: str, subtitle: str, items: List[Dict[str, Any]]) -> str:
    if not items:
        return ""
    return (
        "<section style=\"margin-top:28px;\">"
        f"<h3 style=\"margin:0 0 6px 0;font-size:20px;color:#f8fafc;line-height:1.3;\">{escape(title)}</h3>"
        f"<p style=\"margin:0;color:#94a3b8;font-size:13px;line-height:1.55;\">{escape(subtitle)}</p>"
        f"{render_device_table(items)}"
        "</section>"
    )


def render_digest_email_html(recipient: str, sections: List[Dict[str, Any]], stats: Dict[str, int]) -> str:
    link = build_admin_link()
    metrics = [
        ("180 ngày", stats["within_180"]),
        ("90 ngày", stats["within_90"]),
        ("30 ngày", stats["within_30"]),
        ("7 ngày", stats["within_7"]),
        ("Hôm nay", stats["today"]),
        ("Quá hạn", stats["overdue"]),
        ("Core <= 60d", stats["core_weekly"]),
    ]
    metric_header = "".join(
        f"<th style=\"padding:10px 12px;border:1px solid #2b3a52;text-align:left;font-size:12px;font-weight:700;color:#cbd5e1;background:#1a2338;\">{label}</th>"
        for label, _ in metrics
    )
    metric_values = "".join(
        f"<td style=\"padding:12px;border:1px solid #2b3a52;font-size:22px;line-height:1;font-weight:700;color:#f8fafc;background:#0f172a;\">{value}</td>"
        for _, value in metrics
    )
    summary_table = (
        "<table style=\"width:100%;border-collapse:collapse;border:1px solid #2b3a52;border-radius:12px;overflow:hidden;background:#0f172a;\">"
        f"<thead><tr>{metric_header}</tr></thead>"
        f"<tbody><tr>{metric_values}</tr></tbody>"
        "</table>"
    )

    cards = summary_table

    body_sections = "".join(
        render_section(section["title"], section["subtitle"], section["items"])
        for section in sections
    )

    template = _EXPIRY_DIGEST_TEMPLATE.read_text(encoding="utf-8")
    return (
        template
        .replace("{{recipient}}", escape(recipient))
        .replace("{{cards}}", cards)
        .replace("{{link}}", escape(link))
        .replace("{{body_sections}}", body_sections)
    )


def render_digest_email_text(recipient: str, sections: List[Dict[str, Any]], stats: Dict[str, int]) -> str:
    lines = [
        "AITC TECH-device - Báo cáo thiết bị sắp hết hạn",
        f"Người nhận: {recipient}",
        "",
        f"180 ngày: {stats['within_180']}",
        f"90 ngày: {stats['within_90']}",
        f"30 ngày: {stats['within_30']}",
        f"7 ngày: {stats['within_7']}",
        f"Hôm nay: {stats['today']}",
        f"Quá hạn: {stats['overdue']}",
        f"Core <= 60d: {stats['core_weekly']}",
        f"Link: {build_admin_link()}",
        "",
    ]

    for section in sections:
        lines.append(section["title"])
        lines.append(section["subtitle"])
        for item in section["items"]:
            lines.append(
                f"- {item['name']} | Serial: {item.get('serial_number') or '-'} | Year: {item.get('year') or '-'} | "
                f"Start: {item.get('start_date') or '-'} | End: {item.get('end_date') or '-'} | {item.get('status_label') or '-'} | {item.get('action') or '-'}"
            )
        lines.append("")

    lines.extend([
        "Khuyến nghị: liên hệ vendor, tạo yêu cầu gia hạn, hoặc escalate theo mức độ quan trọng.",
        "Email này được gửi tự động từ hệ thống TECH-device.",
    ])
    return "\n".join(lines)


def render_srl_export_email_html(
    recipient: str,
    file_name: str,
    version: str,
    row_count: int,
    generated_at: datetime,
) -> str:
    template = _SRL_EXPORT_TEMPLATE.read_text(encoding="utf-8")
    return (
        template
        .replace("{{recipient}}", escape(recipient))
        .replace("{{file_name}}", escape(file_name))
        .replace("{{version}}", escape(version or "-"))
        .replace("{{row_count}}", str(int(row_count or 0)))
        .replace("{{generated_at}}", escape(generated_at.strftime("%Y-%m-%d %H:%M:%S")))
    )


def render_srl_export_email_text(
    recipient: str,
    file_name: str,
    version: str,
    row_count: int,
    generated_at: datetime,
) -> str:
    return "\n".join([
        "AITC TECH-device - SRL Export",
        f"Nguoi nhan: {recipient}",
        f"Ten file: {file_name}",
        f"Phien ban: {version or '-'}",
        f"So dong du lieu: {int(row_count or 0)}",
        f"Thoi gian tao: {generated_at.strftime('%Y-%m-%d %H:%M:%S')}",
        "",
        "File Excel duoc dinh kem trong email.",
        "Email nay duoc gui tu dong tu he thong TECH-device.",
    ])


def render_crud_notification_email_html(
    action_title: str,
    resource_name: str,
    actor_email: str,
    timestamp: datetime,
    changes: Optional[List[Dict[str, str]]] = None,
) -> str:
    changes_section = ""
    if changes:
        rows = []
        for change in changes:
            field = escape(change.get("field", "N/A"))
            old_val = escape(change.get("from", "-"))
            new_val = escape(change.get("to", "-"))
            rows.append(
                f"<tr>"
                f"<td style=\"padding:10px;border-bottom:1px solid #2d3748;color:#94a3b8;font-weight:700;\">{field}</td>"
                f"<td style=\"padding:10px;border-bottom:1px solid #2d3748;color:#e2e8f0;text-decoration:line-through;opacity:0.6;\">{old_val}</td>"
                f"<td style=\"padding:10px;border-bottom:1px solid #2d3748;color:#10b981;font-weight:700;\">{new_val}</td>"
                f"</tr>"
            )
        
        changes_section = (
            f"<div style=\"margin-top:20px;\">"
            f"<div style=\"font-size:13px;color:#94a3b8;margin-bottom:8px;text-transform:uppercase;font-weight:700;letter-spacing:0.05em;\">Các thay đổi chi tiết:</div>"
            f"<table style=\"width:100%;border-collapse:collapse;background:#1a202c;border:1px solid #2d3748;border-radius:8px;overflow:hidden;\">"
            f"<thead><tr style=\"background:#2d3748;color:#cbd5e1;font-size:12px;\"><th style=\"padding:10px;text-align:left;\">Trường</th><th style=\"padding:10px;text-align:left;\">Giá trị cũ</th><th style=\"padding:10px;text-align:left;\">Giá trị mới</th></tr></thead>"
            f"<tbody>{''.join(rows)}</tbody>"
            f"</table>"
            f"</div>"
        )

    link = (settings.VITE_BASE_URL or "").rstrip("/") + "/admin/srl/devices"
    template = _CRUD_NOTIFICATION_TEMPLATE.read_text(encoding="utf-8")
    
    return (
        template
        .replace("{{action_title}}", escape(action_title))
        .replace("{{resource_name}}", escape(resource_name))
        .replace("{{actor_email}}", escape(actor_email))
        .replace("{{timestamp}}", escape(timestamp.strftime("%Y-%m-%d %H:%M:%S")))
        .replace("{{changes_section}}", changes_section)
        .replace("{{link}}", escape(link))
    )


def render_crud_notification_email_text(
    action_title: str,
    resource_name: str,
    actor_email: str,
    timestamp: datetime,
    changes: Optional[List[Dict[str, str]]] = None,
) -> str:
    lines = [
        f"AITC TECH-device - {action_title}",
        f"Thực hiện bởi: {actor_email}",
        f"Thiết bị: {resource_name}",
        f"Thời gian: {timestamp.strftime('%Y-%m-%d %H:%M:%S')}",
        "",
    ]
    if changes:
        lines.append("Chi tiết thay đổi:")
        for c in changes:
            lines.append(f"- {c.get('field')}: {c.get('from')} -> {c.get('to')}")
        lines.append("")
    
    lines.append("Truy cập hệ thống để biết thêm chi tiết.")
    return "\n".join(lines)
