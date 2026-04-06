import pytest
from unittest.mock import AsyncMock

from app.services import expiry_email_renderer as renderer
from app.services import expiry_email_service as service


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

    monkeypatch.setattr(service.settings, "EXPIRY_EMAIL_RECIPIENTS", "ops@example.com, manager@example.com")
    monkeypatch.setattr(service.settings, "VITE_BASE_URL", "https://portal.example.com")
    monkeypatch.setattr(service, "get_database", lambda: object())
    monkeypatch.setattr(service, "get_email_service", AsyncMock(return_value=fake_email_service))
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

    assert service._record_delivery.await_count == 2


@pytest.mark.asyncio
async def test_run_expiry_email_once_forced_skips_when_no_recipients(monkeypatch):
    monkeypatch.setattr(service.settings, "EXPIRY_EMAIL_RECIPIENTS", "")

    result = await service.run_expiry_email_once_forced()

    assert result["enabled"] is True
    assert result["skipped"] is True
    assert result["reason"] == "no_recipients"
