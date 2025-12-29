# app/routers/uploads.py
# Version: 1.0 - Image Upload API

from fastapi import APIRouter, UploadFile, File, HTTPException
from app.core.response import success, APIResponse
import shutil
import os
from pathlib import Path
import uuid

router = APIRouter()

UPLOAD_DIR = Path("static/uploads")
UPLOAD_DIR.mkdir(parents=True, exist_ok=True)

@router.post("/images", response_model=APIResponse[dict])
async def upload_image(file: UploadFile = File(...)):
    """
    Upload image file to local storage.
    Returns the URL of the uploaded file.
    """
    if not file.content_type.startswith("image/"):
        raise HTTPException(status_code=400, detail="File must be an image")
        
    # Generate unique filename
    ext = file.filename.split(".")[-1]
    filename = f"{uuid.uuid4()}.{ext}"
    file_path = UPLOAD_DIR / filename
    
    try:
        with open(file_path, "wb") as buffer:
            shutil.copyfileobj(file.file, buffer)
            
        # Return relative URL
        # Assuming static files are mounted at /static
        url = f"/static/uploads/{filename}"
        
        return success(
            data={"url": url, "filename": filename},
            message="Image uploaded successfully"
        )
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Failed to upload image: {str(e)}")
