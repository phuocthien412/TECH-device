from __future__ import annotations

from datetime import datetime
from html import escape
from pathlib import Path
from typing import Any, Dict, List

from app.core.config import settings

EXPIRY_LINK_PATH = "/admin/srl/expiring"
_TEMPLATE_DIR = Path(__file__).resolve().parent.parent / "templates"
_EXPIRY_DIGEST_TEMPLATE = _TEMPLATE_DIR / "expiry_digest.html"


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
        return '<p style="margin:0;color:#64748b;">Không có thiết bị phù hợp trong mốc này.</p>'

    rows: List[str] = []
    for item in items:
        rows.append(
            "<tr>"
            f"<td style=\"padding:12px 10px;border-bottom:1px solid #e2e8f0;vertical-align:top;\"><strong>{escape(item['name'])}</strong>"
            f"<div style=\"font-size:12px;color:#64748b;margin-top:4px;\">{escape(item.get('customer_name') or '-')}</div></td>"
            f"<td style=\"padding:12px 10px;border-bottom:1px solid #e2e8f0;vertical-align:top;\">{escape(item.get('serial_number') or '-')}</td>"
            f"<td style=\"padding:12px 10px;border-bottom:1px solid #e2e8f0;vertical-align:top;\">{escape(item.get('year') or '-')}</td>"
            f"<td style=\"padding:12px 10px;border-bottom:1px solid #e2e8f0;vertical-align:top;\">{escape(item.get('start_date') or '-')}</td>"
            f"<td style=\"padding:12px 10px;border-bottom:1px solid #e2e8f0;vertical-align:top;\">{escape(item.get('end_date') or '-')}</td>"
            f"<td style=\"padding:12px 10px;border-bottom:1px solid #e2e8f0;vertical-align:top;\"><span style=\"font-weight:600;\">{escape(item.get('status_label') or '-')}</span><div style=\"font-size:12px;color:#64748b;margin-top:4px;\">{escape(item.get('note') or '')}</div></td>"
            f"<td style=\"padding:12px 10px;border-bottom:1px solid #e2e8f0;vertical-align:top;\">{escape(item.get('action') or '-')}</td>"
            "</tr>"
        )

    return (
        "<table style=\"width:100%;border-collapse:collapse;margin-top:12px;font-size:14px;\">"
        "<thead><tr style=\"background:#f8fafc;color:#0f172a;\">"
        "<th style=\"padding:12px 10px;text-align:left;border-bottom:1px solid #e2e8f0;\">Thiết bị</th>"
        "<th style=\"padding:12px 10px;text-align:left;border-bottom:1px solid #e2e8f0;\">Serial</th>"
        "<th style=\"padding:12px 10px;text-align:left;border-bottom:1px solid #e2e8f0;\">Year</th>"
        "<th style=\"padding:12px 10px;text-align:left;border-bottom:1px solid #e2e8f0;\">Start Date</th>"
        "<th style=\"padding:12px 10px;text-align:left;border-bottom:1px solid #e2e8f0;\">End Date</th>"
        "<th style=\"padding:12px 10px;text-align:left;border-bottom:1px solid #e2e8f0;\">Trạng thái / Note</th>"
        "<th style=\"padding:12px 10px;text-align:left;border-bottom:1px solid #e2e8f0;\">Hành động đề xuất</th>"
        "</tr></thead>"
        f"<tbody>{''.join(rows)}</tbody></table>"
    )


def render_section(title: str, subtitle: str, items: List[Dict[str, Any]]) -> str:
    if not items:
        return ""
    return (
        "<section style=\"margin-top:24px;padding-top:20px;border-top:1px solid #e2e8f0;\">"
        f"<h3 style=\"margin:0 0 6px 0;font-size:18px;color:#0f172a;\">{escape(title)}</h3>"
        f"<p style=\"margin:0;color:#475569;font-size:13px;\">{escape(subtitle)}</p>"
        f"{render_device_table(items)}"
        "</section>"
    )


def render_digest_email_html(recipient: str, sections: List[Dict[str, Any]], stats: Dict[str, int]) -> str:
    link = build_admin_link()
    cards = "".join(
        [
            f"<div style=\"flex:1;min-width:140px;background:#f8fafc;border:1px solid #e2e8f0;border-radius:14px;padding:14px 16px;\">"
            f"<div style=\"font-size:12px;color:#64748b;text-transform:uppercase;letter-spacing:.04em;\">{label}</div>"
            f"<div style=\"font-size:26px;font-weight:700;color:#0f172a;margin-top:6px;\">{value}</div>"
            "</div>"
            for label, value in [
                ("180 ngày", stats["within_180"]),
                ("90 ngày", stats["within_90"]),
                ("30 ngày", stats["within_30"]),
                ("7 ngày", stats["within_7"]),
                ("Hôm nay", stats["today"]),
                ("Quá hạn", stats["overdue"]),
                ("Core <= 60d", stats["core_weekly"]),
            ]
        ]
    )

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
