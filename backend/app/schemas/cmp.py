# app/schemas/cmp.py
# Version: 1.0 - CMP API Schemas

from pydantic import BaseModel, Field, ConfigDict
from typing import Optional, List, Dict, Any
from datetime import datetime
from app.core.utils import PyObjectId

# --- Shared ---
class BrandBase(BaseModel):
    name: str
    slug: str
    logo: Optional[str] = None
    is_active: bool = True

class CategoryBase(BaseModel):
    brand_id: str
    parent_id: Optional[str] = None
    name: str
    slug: str
    highlight_keys: List[str] = []
    display_order: int = 0
    is_active: bool = True

class DeviceBase(BaseModel):
    brand_id: str
    category_id: str
    name: str
    part_number: Optional[str] = None
    description: Optional[str] = None
    image: Optional[str] = None
    is_visible: bool = True
    display: Dict[str, Any] = Field(default_factory=dict)
    spec_order: List[str] = Field(default_factory=list)

# --- Request Schemas (Create/Update) ---
class BrandCreate(BrandBase):
    pass

class BrandUpdate(BaseModel):
    name: Optional[str] = None
    slug: Optional[str] = None
    logo: Optional[str] = None
    is_active: Optional[bool] = None

class CategoryCreate(CategoryBase):
    pass

class CategoryUpdate(BaseModel):
    name: Optional[str] = None
    highlight_keys: Optional[List[str]] = None
    display_order: Optional[int] = None
    is_active: Optional[bool] = None

class DeviceCreate(DeviceBase):
    pass

class DeviceUpdate(BaseModel):
    name: Optional[str] = None
    part_number: Optional[str] = None
    display: Optional[Dict[str, Any]] = None
    spec_order: Optional[List[str]] = None
    is_visible: Optional[bool] = None

# --- Response Schemas ---
class BrandResponse(BrandBase):
    id: PyObjectId = Field(alias="_id")
    created_at: datetime
    updated_at: datetime
    
    model_config = ConfigDict(populate_by_name=True, from_attributes=True)

class CategoryResponse(CategoryBase):
    id: PyObjectId = Field(alias="_id")
    created_at: datetime
    updated_at: datetime
    
    model_config = ConfigDict(populate_by_name=True, from_attributes=True)

class DeviceResponse(DeviceBase):
    id: PyObjectId = Field(alias="_id")
    created_at: datetime
    updated_at: datetime
    
    model_config = ConfigDict(populate_by_name=True, from_attributes=True)
