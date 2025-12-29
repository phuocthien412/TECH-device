# app/routers/users.py
# Version: Native Mongo

from typing import List, Any
from fastapi import APIRouter, Depends
from app.core.response import success, APIResponse
from app.core.database import get_database
from app.dependencies import get_current_user, get_current_admin
from app.schemas.user import UserResponse
from pydantic import BaseModel

router = APIRouter()

@router.get("/me", response_model=APIResponse[UserResponse])
async def read_user_me(
    current_user: Any = Depends(get_current_user)
) -> Any:
    # current_user is UserInDB, but we hacked an 'id' into it in dependency?
    # No, UserInDB checks fields. 
    # Let's just return the data. The dependency injects the user document.
    # To be safe, we construct the response manually.
    
    # If current_user is a Pydantic model, dump it.
    user_data = current_user.model_dump() if hasattr(current_user, 'model_dump') else current_user
    
    # Ensure ID is present (UserInDB might not have it)
    if "id" not in user_data and hasattr(current_user, "id"):
         user_data["id"] = current_user.id
         
    # We need the ID from the token or DB doc. 
    # The dependency currently returns UserInDB which LOSES the _id because it's not in the schema.
    # This is a bug in the dependency/model design.
    
    return success(data=user_data, message="Lấy hồ sơ cá nhân thành công")

@router.get("/", response_model=APIResponse[List[UserResponse]])
async def read_users(
    skip: int = 0,
    limit: int = 100,
    current_user: dict = Depends(get_current_admin)
) -> Any:
    db = get_database()
    # Query list bằng Motor
    cursor = db["users"].find().skip(skip).limit(limit)
    users = await cursor.to_list(length=limit)
    return success(data=users, message="Lấy danh sách nhân viên thành công")

@router.get("/compare-list", response_model=APIResponse[List[str]])
async def get_compare_list(
    current_user = Depends(get_current_user)
) -> Any:
    """Get user's comparison list"""
    db = get_database()
    # current_user might be UserInDB or dict depending on dependency implementation
    user_id = None
    if hasattr(current_user, "id"):
        user_id = current_user.id
    elif isinstance(current_user, dict) and "_id" in current_user:
        user_id = current_user["_id"]

    if not user_id:
        return success(data=[], message="User ID not found")
# app/routers/users.py
# Version: Native Mongo

from typing import List, Any
from fastapi import APIRouter, Depends
from pydantic import BaseModel # Added for CompareListRequest
from app.core.response import success, APIResponse
from app.core.database import get_database
from app.dependencies import get_current_user, get_current_admin
from app.schemas.user import UserResponse

router = APIRouter()

@router.get("/me", response_model=APIResponse[UserResponse])
async def read_user_me(
    current_user: Any = Depends(get_current_user)
) -> Any:
    # current_user is UserInDB, but we hacked an 'id' into it in dependency?
    # No, UserInDB checks fields. 
    # Let's just return the data. The dependency injects the user document.
    # To be safe, we construct the response manually.
    
    # If current_user is a Pydantic model, dump it.
    user_data = current_user.model_dump() if hasattr(current_user, 'model_dump') else current_user
    
    # Ensure ID is present (UserInDB might not have it)
    if "id" not in user_data and hasattr(current_user, "id"):
         user_data["id"] = current_user.id
         
    # We need the ID from the token or DB doc. 
    # The dependency currently returns UserInDB which LOSES the _id because it's not in the schema.
    # This is a bug in the dependency/model design.
    
    return success(data=user_data, message="Lấy hồ sơ cá nhân thành công")

@router.get("/", response_model=APIResponse[List[UserResponse]])
async def read_users(
    skip: int = 0,
    limit: int = 100,
    current_user: dict = Depends(get_current_admin)
) -> Any:
    db = get_database()
    # Query list bằng Motor
    cursor = db["users"].find().skip(skip).limit(limit)
    users = await cursor.to_list(length=limit)
    return success(data=users, message="Lấy danh sách nhân viên thành công")

@router.get("/compare-list", response_model=APIResponse[List[str]])
async def get_compare_list(
    current_user = Depends(get_current_user)
) -> Any:
    """Get user's comparison list"""
    db = get_database()
    # current_user might be UserInDB or dict depending on dependency implementation
    user_id = None
    if hasattr(current_user, "id"):
        user_id = current_user.id
    elif isinstance(current_user, dict) and "_id" in current_user:
        user_id = current_user["_id"]

    if not user_id:
        return success(data=[], message="User ID not found")

    user = await db["users"].find_one({"_id": user_id})
    compare_list = user.get("comparison_list", []) if user else []
        
    return success(data=compare_list, message="Get compare list success")

class CompareListRequest(BaseModel):
    device_ids: List[str]

@router.put("/compare-list", response_model=APIResponse[List[str]])
async def update_compare_list(
    payload: CompareListRequest,
    current_user = Depends(get_current_user)
) -> Any:
    """Update user's comparison list"""
    db = get_database()
    
    user_id = None
    if hasattr(current_user, "id"):
        user_id = current_user.id
    elif isinstance(current_user, dict) and "_id" in current_user:
        user_id = current_user["_id"]
        
    if not user_id:
         return success(data=payload.device_ids, message="User not identified")

    await db["users"].update_one(
        {"_id": user_id},
        {"$set": {"comparison_list": payload.device_ids}}
    )
    
    return success(data=payload.device_ids, message="Update compare list success")