# SMTP Configuration Guide

## Overview
The SMTP configuration allows you to send emails through the application for notifications, alerts, and other email communications.

## How to Configure SMTP

### Accessing SMTP Settings
1. Go to Admin Dashboard → Settings → Email (SMTP)
2. Fill in the following fields:

### Configuration Parameters

#### SMTP Host
- **What it is**: The email server address
- **Example**: `smtp.gmail.com`
- **Other common values**:
  - Gmail: `smtp.gmail.com`
  - Outlook/Hotmail: `smtp-mail.outlook.com`
  - Yahoo Mail: `smtp.mail.yahoo.com`
  - Custom servers: Ask your email provider

#### SMTP Port
- **What it is**: The communication port for SMTP
- **Common values**:
  - `587` - TLS encryption (secure, recommended)
  - `465` - SSL encryption (secure)
  - `25` - Plain text (not recommended)
- **For Gmail**: Use `587` with TLS enabled

#### SMTP User (Email)
- **What it is**: The email account used to authenticate
- **Example**: `your-email@gmail.com`
- **Purpose**: This account must have permission to send emails

#### Password
- **What it is**: The password for the SMTP account
- **Important**: 
  - For Gmail: Use "App Password", NOT your regular password
  - Many providers require special setup for SMTP access

#### From Email Address
- **What it is**: The email address that appears as the sender
- **Example**: `noreply@warranty-system.com`
- **Note**: Should be a valid email address or your SMTP provider may reject it

#### Use TLS/SSL
- **TLS (port 587)**: Recommended for security
- **SSL (port 465)**: Also secure but less commonly used
- **None**: Not recommended (insecure)

#### Enable
- **What it is**: Toggle to enable/disable email sending
- **Note**: Must be enabled for emails to be sent

## Getting Gmail App Password (Recommended for Gmail)

### Why App Password?
Gmail doesn't allow "Less secure apps" anymore. You need to generate an App Password.

### Steps:
1. Go to [Google Account Settings](https://myaccount.google.com/)
2. Select **Security** from the left menu
3. Enable **2-Step Verification** (if not already enabled)
4. Go back to Security page, scroll down to "App passwords"
5. Select "Mail" and "Windows Computer" (or your device)
6. Google will generate a 16-character password
7. Copy this password and paste it into the SMTP settings

### Example Gmail Setup:
```
SMTP Host: smtp.gmail.com
Port: 587
User: your-email@gmail.com
Password: xxxx xxxx xxxx xxxx  (16-char App Password)
From Email: your-email@gmail.com  (or custom email)
Use TLS: YES
```

## Testing Connection

### Using Test Connection Button
1. Fill in all SMTP configuration fields
2. Click **"Test Connection"** button
3. If successful, you'll see a "SMTP connection successful" message
4. If failed, check error message and verify credentials

### Common Test Errors

| Error | Solution |
|-------|----------|
| Connection refused | Check SMTP host and port are correct |
| Authentication failed | Verify email/password (try Gmail App Password) |
| Network error | Check firewall/proxy settings, SMTP server status |
| TLS error | Ensure TLS is enabled for port 587 |

## Saving Configuration

1. After testing successfully, click **"Save SMTP Settings"**
2. Enable the "Enable Email Sending" checkbox if you want emails to start being sent
3. Click Save again

## Security Notes

- Passwords are encrypted in the database
- Only admins with `configs.manage` permission can modify SMTP settings
- All SMTP configuration changes are logged in activity logs
- The password is never shown in the UI (even for admins)

## Using SMTP for Sending Emails

Once configured, the system can use SMTP to send:
- 2FA verification codes (when 2FA is enabled)
- Password reset emails
- Notification alerts
- System notifications

### Code Example (Backend):
```python
from app.services.email_service import get_email_service

# Get configured email service
email_service = await get_email_service(db)

if email_service:
    # Send email
    success = await email_service.send_email(
        to_email="recipient@example.com",
        subject="Welcome to Warranty System",
        html_content="<h1>Hello!</h1><p>Welcome aboard</p>"
    )
    
    if success:
        print("Email sent successfully")
```

## Troubleshooting

### Emails not being sent?
- Check if SMTP is enabled in settings
- Check activity logs for errors
- Verify SMTP credentials still valid
- Check email provider hasn't revoked access

### Test passes but emails don't send?
- SMTP config may have been disabled after test
- Check if sender email is in "From Email" or using app email
- Some providers disallow certain sender addresses

### Port 587 not working?
- Try switching to port 465 (SSL)
- Check if ISP/firewall blocks port 587
- Try using different email provider

## Support for Different Email Providers

<details>
<summary><b>Gmail Setup</b></summary>

1. Use App Password (see above)
2. SMTP Host: `smtp.gmail.com`
3. Port: `587`
4. Use TLS: YES

</details>

<details>
<summary><b>Outlook/Hotmail Setup</b></summary>

1. SMTP Host: `smtp-mail.outlook.com`
2. Port: `587`
3. User: Your Outlook email
4. Use TLS: YES
5. Note: Outlook may require app-specific password too

</details>

<details>
<summary><b>Office 365 Setup</b></summary>

1. SMTP Host: `smtp.office365.com`
2. Port: `587`
3. User: Your Office 365 email
4. Use TLS: YES
5. Password: Your Office 365 password or App Password

</details>

<details>
<summary><b>Custom Email Server (Postfix, Sendmail, etc.)</b></summary>

Contact your email provider/administrator for:
- SMTP Host (your server address)
- Port (usually 587 or 465)
- Authentication credentials
- Whether to use TLS

</details>

## See Also
- [2FA Email Verification](./2fa-setup.md)
- [Email Templates](./email-templates.md)
- [Admin Logs](./admin-logs.md)
