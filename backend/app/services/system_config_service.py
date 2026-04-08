# app/services/system_config_service.py
from typing import Any, Dict, Optional
from datetime import datetime
from app.core.database import get_database
from app.core.config import settings
import logging

logger = logging.getLogger(__name__)

class SystemConfigService:
    @staticmethod
    async def get_config(key: str, default_value: Any = None) -> Any:
        try:
            db = get_database()
            config = await db["system_configs"].find_one({"key": key})
            if config is not None:
                return config.get("value")
            
            # Fallback to settings (env)
            return getattr(settings, key, default_value)
        except Exception as e:
            logger.error(f"Error getting config {key}: {e}")
            return getattr(settings, key, default_value)

    @staticmethod
    async def get_configs(keys: list[str]) -> Dict[str, Any]:
        results = {}
        try:
            db = get_database()
            cursor = db["system_configs"].find({"key": {"$in": keys}})
            db_configs = {doc["key"]: doc["value"] for doc in await cursor.to_list(length=len(keys))}
            
            for key in keys:
                if key in db_configs:
                    results[key] = db_configs[key]
                else:
                    results[key] = getattr(settings, key, None)
        except Exception as e:
            logger.error(f"Error getting bulk configs: {e}")
            for key in keys:
                results[key] = getattr(settings, key, None)
        return results

    @staticmethod
    async def update_configs(configs: Dict[str, Any], user_email: Optional[str] = None):
        try:
            db = get_database()
            now = datetime.now()
            for key, value in configs.items():
                await db["system_configs"].update_one(
                    {"key": key},
                    {"$set": {"key": key, "value": value, "updated_at": now, "updated_by": user_email}},
                    upsert=True
                )
        except Exception as e:
            logger.error(f"Error updating configs: {e}")
            raise e

system_config_service = SystemConfigService()
