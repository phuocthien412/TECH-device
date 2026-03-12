import asyncio
import motor.motor_asyncio
import os
from datetime import datetime, timezone, timedelta

# Mock settings
MONGODB_URL = "mongodb://localhost:27017" # Assuming default
DB_NAME = "tech_device" # Adjust if different

async def test_lockout():
    client = motor.motor_asyncio.AsyncIOMotorClient(os.getenv("MONGODB_URL", MONGODB_URL))
    db = client[os.getenv("DB_NAME", DB_NAME)]
    email = "test_lockout@example.com"
    
    # 1. Clear previous attempts
    await db["login_attempts"].delete_one({"email": email})
    print(f"Cleared attempts for {email}")
    
    # 2. Simulate 5 failed attempts
    for i in range(1, 6):
        now = datetime.now(timezone.utc)
        lockout = await db["login_attempts"].find_one({"email": email})
        
        if not lockout:
            await db["login_attempts"].insert_one({
                "email": email,
                "attempts": 1,
                "last_attempt": now
            })
        else:
            new_attempts = lockout.get("attempts", 0) + 1
            update_data = {
                "attempts": new_attempts,
                "last_attempt": now
            }
            if new_attempts >= 5:
                update_data["locked_until"] = now + timedelta(minutes=5)
            
            await db["login_attempts"].update_one(
                {"email": email},
                {"$set": update_data}
            )
        
        print(f"Attempt {i} recorded.")
    
    # 3. Verify lockout
    lockout = await db["login_attempts"].find_one({"email": email})
    if lockout and lockout.get("locked_until"):
        print(f"SUCCESS: Account {email} is locked until {lockout['locked_until']}")
    else:
        print(f"FAILURE: Account {email} is NOT locked.")
    
    # 4. Cleanup
    await db["login_attempts"].delete_one({"email": email})
    print("Cleanup complete.")

if __name__ == "__main__":
    # Check if .env exists to get correct DB info
    if os.path.exists(".env"):
        with open(".env") as f:
            for line in f:
                if line.startswith("MONGODB_URL="):
                    os.environ["MONGODB_URL"] = line.split("=")[1].strip()
                if line.startswith("DB_NAME="):
                    os.environ["DB_NAME"] = line.split("=")[1].strip()
                    
    asyncio.run(test_lockout())
