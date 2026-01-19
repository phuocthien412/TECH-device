# app/services/logger.py
# Version: 1.0 - Professional Activity Logger
# Thiết kế chuẩn MicroLog: Async, Non-blocking, Structured Data

from datetime import datetime
from typing import Any, Dict, Optional
from app.core.database import get_database
from fastapi import Request

class ActivityLogger:
    """
    Hệ thống ghi log hoạt động chuyên nghiệp.
    Tự động ghi lại: Ai làm gì, ở đâu, khi nào, và dữ liệu thay đổi thế nào.
    """
    
    COLLECTION_NAME = "activity_logs"

    @staticmethod
    async def log_activity(
        action: str,                # Hành động: "LOGIN", "CREATE_USER", "DELETE_PRODUCT"
        user: Dict[str, Any],       # Thông tin user thực hiện (id, email, role)
        target: Optional[str] = None,         # Đối tượng bị tác động (Target ID/Name)
        details: Optional[Dict[str, Any]] = None, # Metadata chi tiết (Payload, Old Value, New Value)
        request: Optional[Request] = None     # Request object để lấy IP, User-Agent
    ):
        """
        Ghi log bất đồng bộ (Fire & Forget) để không làm chậm request chính.
        """
        try:
            db = get_database()
            
            # 1. Trích xuất thông tin Request (nếu có)
            ip_address = "unknown"
            user_agent = "unknown"
            if request:
                ip_address = request.client.host
                user_agent = request.headers.get("user-agent", "unknown")

            # 2. Cấu trúc Log Record chuẩn
            log_entry = {
                "action": action.upper(),  # Chuẩn hóa Action
                "timestamp": datetime.now(),
                "actor": {
                    "id": str(user.get("id") or user.get("_id")),
                    "email": user.get("email"),
                    "role": user.get("role"),
                    "ip": ip_address,
                    "user_agent": user_agent
                },
                "target": target, # ID hoặc Tên của đối tượng bị tác động
                "details": details or {}, # Dữ liệu chi tiết dạng JSON
                "status": "SUCCESS" # Mặc định success, có thể mở rộng log error sau
            }

            # 3. Insert vào MongoDB
            # Không cần await result trả về để tối ưu (hoặc dùng background task của FastAPI)
            await db[ActivityLogger.COLLECTION_NAME].insert_one(log_entry)
            
        except Exception as e:
            # Fallback: Chỉ print lỗi, không để crash app vì log chết
            print(f"⚠️ Failed to write activity log: {str(e)}")

# Helper instance
activity_logger = ActivityLogger()
