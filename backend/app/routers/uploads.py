# app/routers/uploads.py
# Version: 2.1 - Professional Naming + Log DB

from fastapi import APIRouter, UploadFile, File, HTTPException, Depends
from app.core.response import success, APIResponse
from app.core.database import get_database
from app.dependencies import get_current_user
import shutil
import os
from pathlib import Path
import uuid
import time
from datetime import datetime
import re

router = APIRouter()

BASE_UPLOAD_DIR = Path("uploads")
BASE_UPLOAD_DIR.mkdir(parents=True, exist_ok=True)

def slugify(text: str) -> str:
    """Chuyển tên file thành dạng slug an toàn"""
    text = text.lower()
    text = re.sub(r'[^a-z0-9._-]', '_', text)
    text = re.sub(r'_+', '_', text)
    return text.strip('_')

@router.post("/images", response_model=APIResponse[dict])
async def upload_image(
    file: UploadFile = File(...),
    current_user = Depends(get_current_user) # Bắt buộc đăng nhập để log
):
    """
    Upload image chuyên nghiệp:
    1. Organize theo Folder ngày tháng: uploads/2026/01/19/
    2. Naming: timestamp_random_slug.ext
    3. Log: Lưu thông tin vào collection 'files'
    """
    if not file.content_type.startswith("image/"):
        raise HTTPException(status_code=400, detail="Chỉ cho phép upload file ảnh")

    # Check file size (Max 20MB)
    MAX_FILE_SIZE = 20 * 1024 * 1024 # 20MB
    
    # Move cursor to end to get size
    file.file.seek(0, 2)
    file_size = file.file.tell()
    
    # Reset cursor to beginning! -> IMPORTANT
    file.file.seek(0)
    
    if file_size > MAX_FILE_SIZE:
        raise HTTPException(status_code=413, detail="File quá lớn! Dung lượng tối đa cho phép là 20MB.")
        
    # 1. Tạo đường dẫn theo ngày
    today_str = datetime.now().strftime("%Y/%m/%d") # 2026/01/19
    upload_subdir = BASE_UPLOAD_DIR / today_str
    upload_subdir.mkdir(parents=True, exist_ok=True)
    
    # 2. Tạo tên file chuyên nghiệp
    # Lấy extension
    original_filename = file.filename
    ext = original_filename.split(".")[-1].lower() if "." in original_filename else "jpg"
    name_without_ext = ".".join(original_filename.split(".")[:-1]) if "." in original_filename else "image"
    
    # Slugify tên gốc
    safe_name = slugify(name_without_ext)
    
    # Timestamp + Short UUID
    timestamp = int(time.time())
    short_uuid = str(uuid.uuid4())[:8]
    
    # Final Name: 173546788_a1b2c3d4_avatar_me.png
    new_filename = f"{timestamp}_{short_uuid}_{safe_name}.{ext}"
    
    file_path = upload_subdir / new_filename
    
    # 3. Lưu file
    try:
        with open(file_path, "wb") as buffer:
            shutil.copyfileobj(file.file, buffer)
            
        # 4. Tạo URL công khai
        # URL dạng: /uploads/2026/01/19/filename.jpg
        # Lưu ý: Windows dùng backward slash, ta cần replace thành forward slash cho URL
        relative_path = f"{today_str}/{new_filename}"
        url = f"/uploads/{relative_path}"
        
        # 5. Log vào Database
        db = get_database()
        img_check_url = "http://localhost:8000" + url

        file_doc = {
            "filename": new_filename,
            "original_name": original_filename,
            "url": url, # URL tương đối
            "full_url": img_check_url, # URL tuyệt đối (để tiện debug/copy)
            "path": str(file_path),
            "mime_type": file.content_type,
            "size": os.path.getsize(file_path),
            "uploaded_at": datetime.now(),
            "uploaded_by": {
                "id": str(current_user.id),
                "email": current_user.email,
                "name": current_user.full_name
            },
            "folder": today_str
        }
        
        result = await db["files"].insert_one(file_doc)
        
        # 6. Ghi log hoạt động
        from app.services.logger import activity_logger
        await activity_logger.log_activity(
            action="UPLOAD_FILE",
            user={"id": str(current_user.id), "email": current_user.email, "role": current_user.role},
            target=str(result.inserted_id),
            details={
                "filename": new_filename,
                "url": url,
                "size_kb": round(file_doc["size"] / 1024, 2)
            }
        )

        return success(
            data={
                "url": url, 
                "filename": new_filename, 
                "id": str(result.inserted_id),
                "full_url": img_check_url
            },
            message="Upload hình ảnh thành công"
        )
        
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Lỗi khi upload: {str(e)}")
