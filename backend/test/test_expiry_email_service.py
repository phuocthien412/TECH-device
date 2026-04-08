import pytest
from unittest.mock import AsyncMock
from datetime import datetime
from zoneinfo import ZoneInfo

from app.services import expiry_email_renderer as renderer
from app.services import expiry_email_service as service


def _item(device_id: str, days_left: int) -> dict:
    return {
        "device_id": device_id,
        "name": f"Device-{device_id}",
        "brand": "Brand",
        "category": "Category",
        "serial_number": f"SN-{device_id}",
        "year": "1Y",
        "start_date": "2025-01-01",
        "end_date": "2026-01-01",
        "note": "Note",
        "customer_name": "ACME",
        "days_left": days_left,
        "is_core": False,
        "action": "Theo doi",
        "status_label": f"Con {days_left} ngay" if days_left >= 0 else f"Qua han {abs(days_left)} ngay",
    }


def _setup_common_mocks(monkeypatch, *, enabled: bool = True):
    fake_email_service = AsyncMock()
    fake_email_service.send_email = AsyncMock(return_value=True)

    monkeypatch.setattr(service.settings, "EXPIRY_EMAIL_ENABLED", enabled)
    monkeypatch.setattr(service.settings, "EXPIRY_EMAIL_DAILY_HOUR", 8)
    monkeypatch.setattr(service.settings, "EXPIRY_EMAIL_WEEKLY_DAY", 0)
    monkeypatch.setattr(service.settings, "EXPIRY_EMAIL_WEEKLY_HOUR", 8)
    monkeypatch.setattr(service.settings, "EXPIRY_EMAIL_MONTHLY_DAY", 1)
    monkeypatch.setattr(service.settings, "EXPIRY_EMAIL_MONTHLY_HOUR", 8)

    monkeypatch.setattr(service, "get_database", lambda: object())
    monkeypatch.setattr(service, "get_email_service", AsyncMock(return_value=fake_email_service))
    monkeypatch.setattr(service, "_was_email_sent", AsyncMock(return_value=False))
    monkeypatch.setattr(service, "_record_delivery", AsyncMock())
    monkeypatch.setattr(service, "build_srl_export_attachment", AsyncMock(return_value=None))

    return fake_email_service


@pytest.mark.asyncio
async def test_render_digest_email_html_renders_template(monkeypatch):
    monkeypatch.setattr(renderer.settings, "VITE_BASE_URL", "https://portal.example.com")

    sections = [
        {
            "title": "Mốc 30 ngày",
            "subtitle": "Nhắc nhở các thiết bị chưa xử lý.",
            "items": [
                {
                    "name": "Core Switch A",
                    "customer_name": "ACME",
                    "serial_number": "SN-001",
                    "year": "1Y",
                    "start_date": "2025-01-01",
                    "end_date": "2026-04-06",
                    "note": "Cần gia hạn",
                    "status_label": "Còn 0 ngày",
                    "action": "Tạo yêu cầu gia hạn khẩn cấp",
                }
            ],
        }
    ]
    stats = {
        "within_180": 0,
        "within_90": 0,
        "within_30": 1,
        "within_7": 1,
        "today": 1,
        "overdue": 0,
        "core_weekly": 1,
    }

    html = renderer.render_digest_email_html("ops@example.com", sections, stats)

    assert "{{recipient}}" not in html
    assert "ops@example.com" in html
    assert "https://portal.example.com/admin/srl/expiring" in html
    assert "Core Switch A" in html
    assert "Tạo yêu cầu gia hạn khẩn cấp" in html


@pytest.mark.asyncio
async def test_run_expiry_email_once_forced_sends_digest(monkeypatch):
    fake_email_service = AsyncMock()
    fake_email_service.send_email = AsyncMock(return_value=True)
    export_builder = AsyncMock(
        return_value={
            "filename": "TEC-DOC-ThietBiSRL-v0.1-2026.04.07.xlsx",
            "version": "v0.1",
            "row_count": 12,
            "mime_type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
            "content_bytes": b"fake-bytes",
        }
    )

    monkeypatch.setattr(service.settings, "EXPIRY_EMAIL_RECIPIENTS", "ops@example.com, manager@example.com")
    monkeypatch.setattr(service.settings, "VITE_BASE_URL", "https://portal.example.com")
    monkeypatch.setattr(service, "get_database", lambda: object())
    monkeypatch.setattr(service, "get_email_service", AsyncMock(return_value=fake_email_service))
    monkeypatch.setattr(service, "build_srl_export_attachment", export_builder)
    monkeypatch.setattr(
        service,
        "_load_expiry_items",
        AsyncMock(
            return_value=[
                {
                    "device_id": "device-1",
                    "name": "Core Switch A",
                    "brand": "Cisco",
                    "category": "Network",
                    "serial_number": "SN-001",
                    "year": "1Y",
                    "start_date": "2025-01-01",
                    "end_date": "2026-04-06",
                    "note": "Gia hạn gấp",
                    "customer_name": "ACME",
                    "days_left": 0,
                    "is_core": True,
                    "action": "Xác nhận trạng thái hỗ trợ kết thúc trong hôm nay",
                    "status_label": "Còn 0 ngày",
                },
                {
                    "device_id": "device-2",
                    "name": "Firewall B",
                    "brand": "Palo Alto",
                    "category": "Security",
                    "serial_number": "SN-002",
                    "year": "1Y",
                    "start_date": "2025-01-01",
                    "end_date": "2026-07-05",
                    "note": "Đưa vào ngân sách",
                    "customer_name": "ACME",
                    "days_left": 90,
                    "is_core": True,
                    "action": "Đưa vào kế hoạch ngân sách quý tới",
                    "status_label": "Còn 90 ngày",
                },
            ]
        ),
    )
    monkeypatch.setattr(service, "_was_email_sent", AsyncMock(return_value=False))
    monkeypatch.setattr(service, "_record_delivery", AsyncMock())

    result = await service.run_expiry_email_once_forced()

    assert result["enabled"] is True
    assert result["skipped"] is False
    assert result["sent"] == 2
    assert fake_email_service.send_email.await_count == 2

    first_call = fake_email_service.send_email.await_args_list[0].kwargs
    assert first_call["to_email"] == "ops@example.com"
    assert first_call["subject"].startswith("[AITC] Expiry Alert")
    assert "Daily" in first_call["subject"]
    assert "2 device(s)" in first_call["subject"]
    assert "Core Switch A" in first_call["html_content"]
    assert "Firewall B" in first_call["html_content"]
    assert "https://portal.example.com/admin/srl/expiring" in first_call["html_content"]
    assert "Core Switch A" in first_call["text_content"]
    assert first_call["attachments"] is None
    assert "+ SRL Export" not in first_call["subject"]
    export_builder.assert_not_awaited()

    assert service._record_delivery.await_count == 2


@pytest.mark.asyncio
async def test_run_expiry_email_once_forced_skips_when_no_recipients(monkeypatch):
    monkeypatch.setattr(service.settings, "EXPIRY_EMAIL_RECIPIENTS", "")

    result = await service.run_expiry_email_once_forced()

    assert result["enabled"] is True
    assert result["skipped"] is True
    assert result["reason"] == "no_recipients"


@pytest.mark.asyncio
async def test_auto_daily_respects_daily_hour(monkeypatch):
    fake_email_service = _setup_common_mocks(monkeypatch)
    monkeypatch.setattr(service, "_load_expiry_items", AsyncMock(return_value=[_item("d1", 180)]))

    # Before daily hour: daily sections are not sent and no weekly/monthly window => skip.
    early = datetime(2026, 4, 7, 7, 0, tzinfo=ZoneInfo("Asia/Bangkok"))
    result_early = await service.send_expiry_email_digest(
        now=early,
        force=False,
        recipients_override=["ops@example.com"],
    )
    assert result_early["skipped"] is True
    assert result_early["reason"] == "no_sections"
    assert fake_email_service.send_email.await_count == 0

    # At daily hour: same payload should be sent.
    on_time = datetime(2026, 4, 7, 8, 0, tzinfo=ZoneInfo("Asia/Bangkok"))
    result_on_time = await service.send_expiry_email_digest(
        now=on_time,
        force=False,
        recipients_override=["ops@example.com"],
    )
    assert result_on_time["skipped"] is False
    assert result_on_time["sent"] == 1
    assert fake_email_service.send_email.await_count == 1


@pytest.mark.asyncio
async def test_auto_weekly_sends_on_monday(monkeypatch):
    fake_email_service = _setup_common_mocks(monkeypatch)
    monkeypatch.setattr(service, "_load_expiry_items", AsyncMock(return_value=[_item("w1", 20)]))

    monday_8am = datetime(2026, 4, 6, 8, 0, tzinfo=ZoneInfo("Asia/Bangkok"))
    result = await service.send_expiry_email_digest(
        now=monday_8am,
        force=False,
        recipients_override=["weekly@example.com"],
    )

    assert result["skipped"] is False
    assert result["sent"] == 1
    assert fake_email_service.send_email.await_count == 1
    kwargs = fake_email_service.send_email.await_args.kwargs
    assert "Weekly" in kwargs["subject"]


@pytest.mark.asyncio
async def test_auto_monthly_sends_on_day_one(monkeypatch):
    fake_email_service = _setup_common_mocks(monkeypatch)
    monkeypatch.setattr(service, "_load_expiry_items", AsyncMock(return_value=[_item("m1", 120)]))

    first_day_8am = datetime(2026, 4, 1, 8, 0, tzinfo=ZoneInfo("Asia/Bangkok"))
    result = await service.send_expiry_email_digest(
        now=first_day_8am,
        force=False,
        recipients_override=["monthly@example.com"],
    )

    assert result["skipped"] is False
    assert result["sent"] == 1
    assert fake_email_service.send_email.await_count == 1
    kwargs = fake_email_service.send_email.await_args.kwargs
    assert "Monthly" in kwargs["subject"]


@pytest.mark.asyncio
async def test_manual_srl_send_uses_srl_module_context(monkeypatch):
    fake_email_service = _setup_common_mocks(monkeypatch, enabled=False)

    # SRL-only flow should not require expiry item loading.
    monkeypatch.setattr(
        service,
        "build_srl_export_attachment",
        AsyncMock(
            return_value={
                "filename": "TEC-DOC-ThietBiSRL-v0.1-2026.04.07.xlsx",
                "version": "v0.1",
                "row_count": 12,
                "mime_type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
                "content_bytes": b"fake-bytes",
            }
        ),
    )

    result = await service.run_srl_export_once_for_recipients(["srl@example.com"])

    assert result["skipped"] is False
    assert result["sent"] == 1
    kwargs = fake_email_service.send_email.await_args.kwargs
    assert kwargs["context"]["module"] == "srl_export_email"
    assert kwargs["context"]["srl_only"] is True


@pytest.mark.asyncio
async def test_daily_send_keeps_180_90_30_7_0_milestones(monkeypatch):
    fake_email_service = _setup_common_mocks(monkeypatch)

    milestone_items = [
        _item("m180", 180),
        _item("m90", 90),
        _item("m30", 30),
        _item("m7", 7),
        _item("m0", 0),
    ]
    monkeypatch.setattr(service, "_load_expiry_items", AsyncMock(return_value=milestone_items))

    now = datetime(2026, 4, 7, 8, 0, tzinfo=ZoneInfo("Asia/Bangkok"))
    result = await service.send_expiry_email_digest(
        now=now,
        force=False,
        recipients_override=["ops@example.com"],
    )

    assert result["skipped"] is False
    assert result["sent"] == 1
    kwargs = fake_email_service.send_email.await_args.kwargs
    html = kwargs["html_content"]
    assert "Device-m180" in html
    assert "Device-m90" in html
    assert "Device-m30" in html
    assert "Device-m7" in html
    assert "Device-m0" in html
