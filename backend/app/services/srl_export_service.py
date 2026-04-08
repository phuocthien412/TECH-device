from __future__ import annotations

import json
import logging
import re
from datetime import date, datetime
from io import BytesIO
from pathlib import Path
from typing import Any, Dict, List, Optional, Tuple

from openpyxl import Workbook
from openpyxl.styles import Alignment, Border, Font, PatternFill, Side
from openpyxl.utils import get_column_letter

from app.core.config import settings
from app.services.system_config_service import system_config_service

logger = logging.getLogger(__name__)

XLSX_MIME_TYPE = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
_VERSION_PATTERN = re.compile(r"-v(\d+)\.(\d+)-\d{4}\.\d{2}\.\d{2}\.xlsx$", re.IGNORECASE)
_BORDER_LIGHT = Border(
    left=Side(style="thin", color="FFD9E2F3"),
    right=Side(style="thin", color="FFD9E2F3"),
    top=Side(style="thin", color="FFD9E2F3"),
    bottom=Side(style="thin", color="FFD9E2F3"),
)
_BORDER_HEADER = Border(
    left=Side(style="thin", color="FF7EA6D8"),
    right=Side(style="thin", color="FF7EA6D8"),
    top=Side(style="thin", color="FF7EA6D8"),
    bottom=Side(style="thin", color="FF7EA6D8"),
)


def _normalize_filename_part(value: str, fallback: str) -> str:
    cleaned = re.sub(r"[^A-Za-z0-9]+", "", str(value or "").strip())
    return cleaned or fallback


def _export_dir_path() -> Path:
    base_dir = Path(__file__).resolve().parents[2]
    export_dir = base_dir / "exports"
    export_dir.mkdir(parents=True, exist_ok=True)
    return export_dir


def _parse_base_version(raw_value: Any, fallback: Tuple[int, int] = (0, 1)) -> Tuple[int, int]:
    text = str(raw_value or "").strip().lower().lstrip("v")
    match = re.match(r"^(\d+)\.(\d+)$", text)
    if not match:
        return fallback
    return int(match.group(1)), int(match.group(2))


def _next_version_for_prefix(export_dir: Path, prefix: str, date_tag: str, base_major: int, base_minor: int) -> Tuple[int, int]:
    max_major = base_major
    max_minor = base_minor - 1

    for file_path in export_dir.glob(f"{prefix}-v*-{date_tag}.xlsx"):
        match = _VERSION_PATTERN.search(file_path.name)
        if not match:
            continue
        major = int(match.group(1))
        minor = int(match.group(2))
        if (major, minor) > (max_major, max_minor):
            max_major, max_minor = major, minor

    if (max_major, max_minor) == (base_major, base_minor - 1):
        return base_major, base_minor
    return max_major, max_minor + 1


async def _build_export_filename(now: datetime, export_dir: Path, db) -> Tuple[str, str]:
    dept_code = await system_config_service.get_config("SRL_EXPORT_DEPARTMENT_CODE", settings.SRL_EXPORT_DEPARTMENT_CODE)
    doc_type_code = await system_config_service.get_config("SRL_EXPORT_DOC_TYPE_CODE", settings.SRL_EXPORT_DOC_TYPE_CODE)
    spec_name = await system_config_service.get_config("SRL_EXPORT_SPECIFIC_NAME", settings.SRL_EXPORT_SPECIFIC_NAME)
    
    department = _normalize_filename_part(dept_code, "TEC")
    doc_type = _normalize_filename_part(doc_type_code, "DOC")
    specific_name = _normalize_filename_part(spec_name, "ThietBiSRL")
    prefix = f"{department}-{doc_type}-{specific_name}"
    date_tag = now.strftime("%Y.%m.%d")
    base_version_raw = await system_config_service.get_config("SRL_EXPORT_BASE_VERSION", settings.SRL_EXPORT_BASE_VERSION)
    base_major, base_minor = _parse_base_version(base_version_raw)
    major, minor = _next_version_for_prefix(export_dir, prefix, date_tag, base_major, base_minor)
    version = f"v{major}.{minor}"
    return f"{prefix}-{version}-{date_tag}.xlsx", version


def _cell_value(value: Any) -> str:
    if value is None:
        return ""
    if isinstance(value, datetime):
        return value.strftime("%Y-%m-%d %H:%M:%S")
    if isinstance(value, date):
        return value.strftime("%Y-%m-%d")
    if isinstance(value, (dict, list)):
        return json.dumps(value, ensure_ascii=False)
    return str(value)


def _normalize_text(value: Any) -> str:
    if value is None:
        return ""
    return str(value).strip()


def _normalize_lower(value: Any) -> str:
    return _normalize_text(value).lower()


def _get_customer_request_note(display: Dict[str, Any]) -> str:
    candidates = [
        "customer_note",
        "Customer Note",
        "request_note",
        "Request Note",
        "remarks",
        "Remarks",
        "comment",
        "Comment",
        "comments",
        "Comments",
    ]
    for key in candidates:
        note = _normalize_text(display.get(key))
        if note:
            return note
    return ""


def _get_device_note(display: Dict[str, Any]) -> str:
    return _normalize_text(display.get("Note") or display.get("note"))


def _build_value_getter(display: Dict[str, Any]):
    normalized = {str(key).strip().lower(): value for key, value in display.items()}

    def _get(keys: List[str]) -> str:
        for key in keys:
            value = normalized.get(str(key).strip().lower())
            text = _normalize_text(value)
            if text:
                return text
        return ""

    return _get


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

    for fmt in ("%Y-%m-%d", "%d/%m/%Y", "%Y/%m/%d", "%d-%m-%Y", "%d-%b-%Y", "%d-%B-%Y"):
        try:
            return datetime.strptime(raw, fmt).date()
        except ValueError:
            continue
    return None


def _format_date_dmy(value: Any) -> str:
    parsed = _parse_date_any(value)
    if not parsed:
        return _normalize_text(value)
    return parsed.strftime("%d-%b-%Y")


def _days_remaining(end_date_value: Any, today: date) -> Optional[int]:
    parsed = _parse_date_any(end_date_value)
    if not parsed:
        return None
    return (parsed - today).days


def _style_header_row(sheet) -> None:
    header = sheet[1]
    fill = PatternFill(start_color="FF4F81BD", end_color="FF4F81BD", fill_type="solid")
    for cell in header:
        cell.font = Font(bold=True, color="FFFFFFFF")
        cell.fill = fill
        cell.alignment = Alignment(horizontal="center", vertical="center", wrap_text=True)
        cell.border = _BORDER_HEADER


def _style_body_rows(sheet) -> None:
    for row_idx in range(2, sheet.max_row + 1):
        for col_idx in range(1, sheet.max_column + 1):
            cell = sheet.cell(row=row_idx, column=col_idx)
            cell.alignment = Alignment(vertical="center", wrap_text=True)
            cell.border = _BORDER_LIGHT
            if row_idx % 2 == 0:
                cell.fill = PatternFill(start_color="FFF7FBFF", end_color="FFF7FBFF", fill_type="solid")


def _set_column_widths(sheet, widths: List[int], default_width: int = 20) -> None:
    for idx in range(1, sheet.max_column + 1):
        width = widths[idx - 1] if idx - 1 < len(widths) else default_width
        sheet.column_dimensions[get_column_letter(idx)].width = width


async def build_srl_export_attachment(db, now: Optional[datetime] = None) -> Dict[str, Any]:
    effective_now = now or datetime.utcnow()
    rows = await db["srl_devices"].find({}).to_list(length=100000)
    workbook = Workbook()

    # 1) Customer_Requests
    ws_customer = workbook.active
    ws_customer.title = "Customer_Requests"
    customer_headers = [
        "ENDUSER",
        "NAME PIC",
        "Email",
        "Phone",
        "SI",
        "NAME PIC (SI)",
        "Email (SI)",
        "Phone (SI)",
        "DISTRIBUTOR",
        "Email (Distributor)",
        "Phone (Distributor)",
        "Note",
    ]
    ws_customer.append(customer_headers)
    ws_customer.freeze_panes = "A2"
    ws_customer.auto_filter.ref = "A1:L1"

    contracts_map: Dict[str, Dict[str, Any]] = {}
    for row in rows:
        display = row.get("display") if isinstance(row.get("display"), dict) else {}
        get_val = _build_value_getter(display)
        contract_id = get_val(["Contract ID", "contract_id"])
        deal_name = get_val(["Deal Name", "deal_name"])
        key = f"{contract_id}_{deal_name}"
        if key not in contracts_map:
            contracts_map[key] = {"display": display, "get_val": get_val}

    for contract in contracts_map.values():
        get_val = contract["get_val"]
        display = contract["display"]
        note = _get_customer_request_note(display)
        ws_customer.append(
            [
                get_val(["End User", "end_user", "ENDUSER"]),
                get_val(["Customer PIC", "customer_pic", "NAME PIC"]),
                get_val(["Customer Email", "customer_email", "Email"]),
                get_val(["Customer Phone", "customer_phone", "Phone"]),
                get_val(["SI", "si"]),
                get_val(["SI PIC", "si_pic", "NAME PIC (SI)"]),
                get_val(["SI Email", "si_email", "Email (SI)"]),
                get_val(["SI Phone", "si_phone", "Phone (SI)"]),
                get_val(["Distributor", "distributor"]),
                get_val(["Distributor Email", "distributor_email", "Email (Distributor)"]),
                get_val(["Distributor Phone", "distributor_phone", "Phone (Distributor)"]),
                note,
            ]
        )

    _style_header_row(ws_customer)
    _style_body_rows(ws_customer)
    _set_column_widths(ws_customer, [28, 18, 24, 18, 18, 22, 24, 18, 22, 24, 20, 30], default_width=20)

    # 2) Devices
    ws_devices = workbook.create_sheet("Devices")
    devices_headers = [
        "Contract_ID",
        "Deal_Name",
        "SI",
        "PRODUCT/MODEL",
        "SERIAL NUMBER",
        "QUANTITY",
        "Service Level Agreement (SLA)",
        "Year",
        "SLA",
        "START DATE (DD/MM/YYYY)",
        "END DATE (DD/MM/YYYY)",
        "Status",
        "Note",
    ]
    ws_devices.append(devices_headers)
    ws_devices.freeze_panes = "A2"
    ws_devices.auto_filter.ref = "A1:M1"

    today = effective_now.date()
    for row in rows:
        display = row.get("display") if isinstance(row.get("display"), dict) else {}
        get_val = _build_value_getter(display)
        end_date_raw = get_val(["End Date", "end_date"])
        days = _days_remaining(end_date_raw, today)
        note = _get_device_note(display)
        if days is None:
            status = "-"
        elif days < 0:
            status = "Hết hạn"
        elif days <= 30:
            status = "Sắp hết hạn"
        else:
            status = "Còn hạn"

        ws_devices.append(
            [
                get_val(["Contract ID", "contract_id"]),
                get_val(["Deal Name", "deal_name"]),
                get_val(["SI", "si"]),
                get_val(["Product Model", "product_model"]) or _normalize_text(row.get("name")),
                get_val(["Serial Number", "serial_number"]),
                get_val(["Quantity", "quantity"]),
                get_val(["Service Level Agreement", "service_level_agreement"]),
                get_val(["Maintenance Year", "maintenance_year", "Year"]),
                get_val(["SLA", "sla"]),
                _format_date_dmy(get_val(["Start Date", "start_date"])),
                _format_date_dmy(end_date_raw),
                status,
                note,
            ]
        )

    _style_header_row(ws_devices)
    _style_body_rows(ws_devices)
    _set_column_widths(ws_devices, [], default_width=20)

    # 3) Dropdowns
    ws_dropdowns = workbook.create_sheet("Dropdowns")
    ws_dropdowns.append(["List Name", "Values", "", "Year"])
    ws_dropdowns.append(["Stages", "Request", "", "1Y"])
    ws_dropdowns.append(["", "Progress", "", "3Y"])
    ws_dropdowns.append(["", "Done", "", "5Y"])
    ws_dropdowns.append(["", "Close"])
    ws_dropdowns.append([])
    ws_dropdowns.append(["Stage_Map"])
    ws_dropdowns.append(["Stage", "Percent_Complete"])
    ws_dropdowns.append(["Request", "10%"])
    ws_dropdowns.append(["Progress", "60%"])
    ws_dropdowns.append(["Done", "100%"])
    ws_dropdowns.append(["Close", "0%"])

    _style_header_row(ws_dropdowns)
    ws_dropdowns[8][0].font = Font(bold=True)
    ws_dropdowns[8][1].font = Font(bold=True)
    _style_body_rows(ws_dropdowns)
    _set_column_widths(ws_dropdowns, [15, 20, 6, 12], default_width=15)

    output = BytesIO()
    workbook.save(output)
    file_bytes = output.getvalue()

    export_dir = _export_dir_path()
    filename, version = await _build_export_filename(effective_now, export_dir, db)
    file_path = export_dir / filename
    file_path.write_bytes(file_bytes)

    logger.info("Generated SRL export file %s with %s rows", file_path, len(rows))
    return {
        "filename": filename,
        "path": str(file_path),
        "version": version,
        "mime_type": XLSX_MIME_TYPE,
        "content_bytes": file_bytes,
        "row_count": len(rows),
    }
