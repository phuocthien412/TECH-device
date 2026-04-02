#!/usr/bin/env python3
# backend/scripts/init_smtp_config.py
# Initialize SMTP configuration collection in MongoDB

import asyncio
from motor.motor_asyncio import AsyncClient
import sys

async def init_smtp_config():
    """Initialize SMTP config collection with indexes"""
    
    mongo_url = os.getenv("MONGODB_URL", "mongodb://localhost:27017")
    db_name = os.getenv("DB_NAME", "device_db")
    
    client = AsyncClient(mongo_url)
    db = client[db_name]
    
    try:
        # Create collection if doesn't exist
        await db.create_collection("smtp_config")
        print("✓ SMTP config collection created")
    except Exception as e:
        if "already exists" in str(e):
            print("✓ SMTP config collection already exists")
        else:
            print(f"✗ Error creating collection: {e}")
            return False
    
    try:
        # Create index for updated_at - useful for finding latest config
        await db["smtp_config"].create_index("updated_at", sparse=True)
        print("✓ SMTP config indexes created")
    except Exception as e:
        print(f"✗ Error creating indexes: {e}")
        return False
    
    finally:
        client.close()
    
    return True

if __name__ == "__main__":
    import os
    from dotenv import load_dotenv
    
    load_dotenv()
    
    success = asyncio.run(init_smtp_config())
    sys.exit(0 if success else 1)
