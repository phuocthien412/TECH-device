#!/usr/bin/env python3
# backend/scripts/test_email_send.py
# Test sending email using configured SMTP

import asyncio
import sys
from motor.motor_asyncio import AsyncClient

async def test_email():
    """Test sending email using configured SMTP"""
    
    import os
    from dotenv import load_dotenv
    
    load_dotenv()
    
    mongo_url = os.getenv("MONGODB_URL", "mongodb://localhost:27017")
    db_name = os.getenv("DB_NAME", "device_db")
    
    client = AsyncClient(mongo_url)
    db = client[db_name]
    
    try:
        # Import email service after setting up DB
        from app.services.email_service import get_email_service
        
        # Get configured email service
        email_service = await get_email_service(db)
        
        if not email_service:
            print("✗ SMTP not configured. Go to Admin → Settings → Email (SMTP) to configure it.")
            return False
        
        print("✓ SMTP configuration found")
        print(f"  Host: {email_service.smtp_host}")
        print(f"  Port: {email_service.smtp_port}")
        print(f"  User: {email_service.smtp_user}")
        print(f"  From: {email_service.from_email}")
        
        # Test connection
        print("\nTesting SMTP connection...")
        success, message = await email_service.test_connection()
        
        if success:
            print(f"✓ {message}")
        else:
            print(f"✗ {message}")
            return False
        
        # Send test email
        test_email_to = input("\nEnter test recipient email (or press Enter to skip): ").strip()
        
        if test_email_to:
            print(f"\nSending test email to {test_email_to}...")
            
            html_content = """
            <html>
                <body style="font-family: Arial, sans-serif;">
                    <h2 style="color: #667eea;">SMTP Test Email</h2>
                    <p>This is a test email from your warranty system.</p>
                    <p><strong>If you received this email, your SMTP configuration is working correctly!</strong></p>
                    <hr>
                    <p style="color: #999; font-size: 12px;">
                        This is an automated test message. Please ignore.
                    </p>
                </body>
            </html>
            """
            
            success = await email_service.send_email(
                to_email=test_email_to,
                subject="[TEST] SMTP Configuration Test",
                html_content=html_content
            )
            
            if success:
                print(f"✓ Test email sent successfully!")
            else:
                print(f"✗ Failed to send test email")
                return False
        
        print("\n✓ SMTP test completed!")
        return True
    
    except Exception as e:
        print(f"✗ Error: {str(e)}")
        import traceback
        traceback.print_exc()
        return False
    
    finally:
        client.close()

if __name__ == "__main__":
    success = asyncio.run(test_email())
    sys.exit(0 if success else 1)
