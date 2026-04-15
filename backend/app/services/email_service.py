# app/services/email_service.py
# Email Service using SMTP

import aiosmtplib
from email.mime.text import MIMEText
from email.mime.multipart import MIMEMultipart
from email.mime.image import MIMEImage
from email.mime.application import MIMEApplication
from typing import Optional, List, Dict, Any
import logging
from datetime import datetime
from html import escape
from pathlib import Path

logger = logging.getLogger(__name__)

_TEMPLATE_DIR = Path(__file__).resolve().parent.parent / "templates"
_STATIC_DIR = Path(__file__).resolve().parent.parent.parent / "static"
_ACCOUNT_CREATED_TEMPLATE = _TEMPLATE_DIR / "account_created.html"
_LOGO_PATH = _STATIC_DIR / "images" / "aitc.png"


class EmailService:
    """Email service using SMTP protocol"""
    
    def __init__(
        self,
        smtp_host: str,
        smtp_port: int,
        smtp_user: str,
        smtp_password: str,
        from_email: str,
        use_tls: bool = True,
        mail_provider: str = "gmail",
        db=None,
    ):
        self.smtp_host = smtp_host
        self.smtp_port = smtp_port
        self.smtp_user = smtp_user
        self.smtp_password = smtp_password
        self.from_email = from_email
        self.use_tls = use_tls
        self.mail_provider = mail_provider
        self.db = db

    async def _log_email_history(
        self,
        to_email: List[str],
        subject: str,
        status: str,
        error: Optional[str] = None,
        context: Optional[dict] = None,
    ) -> None:
        if self.db is None:
            return
        try:
            await self.db["smtp_email_history"].insert_one(
                {
                    "mail_provider": self.mail_provider,
                    "smtp_user": self.smtp_user,
                    "from_email": self.from_email,
                    "to_emails": to_email,
                    "subject": subject,
                    "status": status,
                    "error": error,
                    "context": context or {},
                    "created_at": datetime.utcnow(),
                }
            )
        except Exception as exc:
            logger.error("Failed to write smtp email history: %s", exc)
    
    async def send_email(
        self,
        to_email: str | List[str],
        subject: str,
        html_content: Optional[str] = None,
        text_content: Optional[str] = None,
        inline_images: Optional[Dict[str, bytes]] = None,
        attachments: Optional[List[Dict[str, Any]]] = None,
        context: Optional[dict] = None,
    ) -> bool:
        """Send email using configured SMTP"""
        try:
            if isinstance(to_email, str):
                to_email = [to_email]

            has_attachments = bool(attachments)

            # Create the root message
            if has_attachments:
                msg = MIMEMultipart('mixed')
                body_root = MIMEMultipart('related' if inline_images else 'alternative')
                msg.attach(body_root)
                if inline_images:
                    msg_alt = MIMEMultipart('alternative')
                    body_root.attach(msg_alt)
                else:
                    msg_alt = body_root
            elif inline_images:
                msg = MIMEMultipart('related')
                msg_alt = MIMEMultipart('alternative')
                msg.attach(msg_alt)
            else:
                msg = MIMEMultipart('alternative')
                msg_alt = msg

            msg['Subject'] = subject
            msg['From'] = self.from_email
            msg['To'] = ', '.join(to_email)

            # Add text content
            if text_content:
                msg_alt.attach(MIMEText(text_content, 'plain'))
            
            # Add HTML content (preferred)
            if html_content:
                msg_alt.attach(MIMEText(html_content, 'html'))

            # Add inline images
            if inline_images:
                for cid, img_data in inline_images.items():
                    image = MIMEImage(img_data)
                    image.add_header('Content-ID', f'<{cid}>')
                    image.add_header('Content-Disposition', 'inline', filename=cid)
                    target = body_root if has_attachments else msg
                    target.attach(image)

            if attachments:
                for attachment in attachments:
                    filename = str(attachment.get("filename") or "attachment.bin")
                    content_bytes = attachment.get("content_bytes") or b""
                    mime_type = str(attachment.get("mime_type") or "application/octet-stream")
                    subtype = mime_type.split("/", 1)[1] if "/" in mime_type else "octet-stream"

                    part = MIMEApplication(content_bytes, _subtype=subtype)
                    part.add_header('Content-Disposition', 'attachment', filename=filename)
                    msg.attach(part)
            
            # Determine if using implicit SSL (port 465) or explicit TLS (port 587)
            use_ssl = (self.smtp_port == 465)
            
            # Send via SMTP
            async with aiosmtplib.SMTP(
                hostname=self.smtp_host,
                port=self.smtp_port,
                use_tls=use_ssl
            ) as smtp:
                # Only call starttls() for explicit TLS (not port 465)
                if self.use_tls and self.smtp_port != 465:
                    await smtp.starttls()
                await smtp.login(self.smtp_user, self.smtp_password)
                await smtp.sendmail(self.from_email, to_email, msg.as_string())
            
            logger.info(f"Email sent to {to_email} with subject: {subject}")
            await self._log_email_history(to_email=to_email, subject=subject, status="sent", context=context)
            return True
        
        except Exception as e:
            logger.error(f"Failed to send email: {str(e)}")
            try:
                safe_to = to_email if isinstance(to_email, list) else [to_email]
            except Exception:
                safe_to = []
            await self._log_email_history(to_email=safe_to, subject=subject, status="failed", error=str(e), context=context)
            return False
    
    async def test_connection(self) -> tuple[bool, str]:
        """Test SMTP connection"""
        try:
            # Determine if using implicit SSL (port 465) or explicit TLS (port 587)
            use_ssl = (self.smtp_port == 465)
            
            async with aiosmtplib.SMTP(
                hostname=self.smtp_host,
                port=self.smtp_port,
                use_tls=use_ssl
            ) as smtp:
                # Only call starttls() for explicit TLS (not port 465)
                if self.use_tls and self.smtp_port != 465:
                    await smtp.starttls()
                await smtp.login(self.smtp_user, self.smtp_password)
            
            return True, "SMTP connection successful"
        
        except Exception as e:
            error_msg = str(e)
            logger.error(f"SMTP connection failed: {error_msg}")
            return False, error_msg


async def get_email_service(db) -> Optional[EmailService]:
    """Get configured EmailService from MongoDB, or None if not configured"""
    try:
        config = await db["smtp_config"].find_one({})
        if not config:
            return None
        if not config.get("enabled", False):
            return None
        
        # Import encryption utility to decrypt password
        from app.core.security import decrypt_password
        decrypted_password = decrypt_password(config['smtp_password_encrypted'])
        
        return EmailService(
            mail_provider=config.get('mail_provider', 'gmail'),
            smtp_host=config['smtp_host'],
            smtp_port=config['smtp_port'],
            smtp_user=config['smtp_user'],
            smtp_password=decrypted_password,
            from_email=config['from_email'],
            use_tls=config.get('use_tls', True),
            db=db,
        )
    
    except Exception as e:
        logger.error(f"Failed to get email service: {str(e)}")
        return None


def build_account_created_email_html(full_name: str, email: str, password: str, logo_url: str = "", login_url: str = "") -> str:
    """Build HTML email from external template file."""
    safe_name = escape(full_name or "Quý khách")
    safe_email = escape(email)
    safe_password = escape(password)

    try:
        template = _ACCOUNT_CREATED_TEMPLATE.read_text(encoding="utf-8")
    except Exception as exc:
        logger.error("Failed to load account_created.html template: %s", exc)
        # Minimal fallback template when file is missing.
        template = (
            "<html><body>"
            "<h3>Thông báo: Tạo tài khoản thành công</h3>"
            "<p>Xin chào <strong>{{full_name}}</strong>,</p>"
            "<p>Hệ thống đã tạo tài khoản cho bạn với thông tin sau:</p>"
            "<p>Email: <strong>{{email}}</strong></p>"
            "<p>Mật khẩu tạm: <strong>{{password}}</strong></p>"
            "</body></html>"
        )

    # Standard replacement dictionary
    replacements = {
        "{{full_name}}": safe_name,
        "{{email}}": safe_email,
        "{{password}}": safe_password,
        "{{logo_url}}": logo_url,
        "{{login_url}}": login_url
    }

    # Apply all replacements
    html_content = template
    for key, value in replacements.items():
        html_content = html_content.replace(key, value)
    
    return html_content


async def send_account_created_email(
    db,
    to_email: str,
    full_name: str,
    plain_password: str,
) -> bool:
    """Send account credentials email. Returns False if SMTP is not configured/enabled or send fails."""
    email_service = await get_email_service(db)
    if not email_service:
        logger.warning("SMTP not configured or disabled; skip account-created email to %s", to_email)
        return False

    from app.core.config import settings
    
    # Sử dụng trực tiếp đường link logo công khai theo yêu cầu của người dùng
    logo_url = "https://aitc-jsc.com/wp-content/uploads/2025/04/base-logo-sec.png"
    login_url = f"{settings.VITE_BASE_URL.rstrip('/')}/client/dashboard"

    html_content = build_account_created_email_html(
        full_name=full_name,
        email=to_email,
        password=plain_password,
        logo_url=logo_url,
        login_url=login_url
    )

    text_content = (
        f"Xin chào {full_name or 'Quý khách'},\n\n"
        "Chào mừng bạn đến với hệ thống quản lý thiết bị AITC.\n"
        "Tài khoản của bạn đã được khởi tạo thành công với thông tin đăng nhập như sau:\n\n"
        f"Email đăng nhập: {to_email}\n"
        f"Mật khẩu tạm thời: {plain_password}\n\n"
        "Lưu ý: Để đảm bảo an toàn cho tài khoản, vui lòng thay đổi mật khẩu ngay sau khi đăng nhập lần đầu.\n\n"
        "Trân trọng,\n"
        "Đội ngũ hỗ trợ kỹ thuật AITC"
    )

    sent = await email_service.send_email(
        to_email=to_email,
        subject="[AITC] Thông tin tài khoản và hướng dẫn đăng nhập",
        html_content=html_content,
        text_content=text_content,
        inline_images=None,
        context={"module": "account_created"}
    )
    if not sent:
        logger.error("Failed to send account-created email to %s", to_email)
    return sent
