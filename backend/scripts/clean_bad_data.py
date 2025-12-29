import asyncio
import os
import sys

# Add backend directory to sys.path to allow imports if needed, 
# though we are using direct motor connection here.
sys.path.append(os.path.join(os.path.dirname(__file__), '..'))

from motor.motor_asyncio import AsyncIOMotorClient
from dotenv import load_dotenv

# Load env from backend/.env
env_path = os.path.join(os.path.dirname(__file__), '..', '.env')
load_dotenv(env_path)

MONGO_URL = os.getenv("MONGODB_URL", "mongodb://localhost:27017")
DB_NAME = os.getenv("DATABASE_NAME", "app_core_db")

async def clean():
    print(f"Connecting to {MONGO_URL} - DB: {DB_NAME}")
    client = AsyncIOMotorClient(MONGO_URL)
    db = client[DB_NAME]
    
    collections = ["cmp_brands", "cmp_categories", "cmp_devices"]
    
    for col_name in collections:
        col = db[col_name]
        # Delete documents where _id is null
        res = await col.delete_many({"_id": None})
        print(f"[{col_name}] Deleted {res.deleted_count} documents with _id=null")
        
        # Also delete documents where id field exists as null (if it was inserted as a field)
        res2 = await col.delete_many({"id": None})
        if res2.deleted_count > 0:
             print(f"[{col_name}] Deleted {res2.deleted_count} documents with id=null")

    print("Cleanup complete.")

if __name__ == "__main__":
    if sys.platform == 'win32':
        asyncio.set_event_loop_policy(asyncio.WindowsSelectorEventLoopPolicy())
    asyncio.run(clean())
