# app/models/cmp.py
# Version: 1.0 - CMP Database Models (Native Motor)

from pydantic import BaseModel, Field, ConfigDict, BeforeValidator
from typing import Optional, List, Dict, Any, Annotated
from datetime import datetime
from enum import Enum

# --- Helpers cho MongoDB ObjectId ---
# Chuyển đổi ObjectId <-> String tự động cho Pydantic v2
PyObjectId = Annotated[str, BeforeValidator(str)]

class MongoBaseModel(BaseModel):
    """
    Base Model cho Pydantic hỗ trợ MongoDB _id
    """
    id: Optional[PyObjectId] = Field(alias="_id", default=None)
    
    model_config = ConfigDict(
        populate_by_name=True,
        arbitrary_types_allowed=True,
        json_encoders={datetime: lambda dt: dt.isoformat()}
    )

# --- 1. Collection: cmp_brands ---
class BrandInDB(MongoBaseModel):
    name: str
    slug: str
    logo: Optional[str] = None
    is_active: bool = True
    created_at: datetime = Field(default_factory=datetime.now)
    updated_at: datetime = Field(default_factory=datetime.now)

# --- 2. Collection: cmp_categories ---
class CategoryInDB(MongoBaseModel):
    brand_id: PyObjectId # Reference tới Brand
    parent_id: Optional[PyObjectId] = None # Reference tới Category cha (nếu có)
    name: str
    slug: str
    image: Optional[str] = None
    highlight_keys: List[str] = Field(default_factory=list) # Các key quan trọng để so sánh
    is_active: bool = True
    display_order: int = 0
    created_at: datetime = Field(default_factory=datetime.now)
    updated_at: datetime = Field(default_factory=datetime.now)

# --- 3. Collection: cmp_devices ---
class DeviceInDB(MongoBaseModel):
    brand_id: PyObjectId
    category_id: PyObjectId
    name: str
    part_number: Optional[str] = None
    description: Optional[str] = None
    image: Optional[str] = None
    images: List[str] = Field(default_factory=list)
    is_visible: bool = True
    
    # New structure - flat display
    display: Dict[str, Any] = Field(default_factory=dict)
    spec_order: List[str] = Field(default_factory=list)
    filter: Dict[str, Any] = Field(default_factory=dict)
    
    created_at: datetime = Field(default_factory=datetime.now)
    updated_at: datetime = Field(default_factory=datetime.now)
