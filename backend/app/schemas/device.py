# app/schemas/device.py
# Version: 1.0 - Device Schema with Dynamic Specs
from typing import Optional, Dict, Any, Annotated, List
from datetime import datetime
from pydantic import BaseModel, Field, BeforeValidator

# Helper for ObjectId
PyObjectId = Annotated[str, BeforeValidator(str)]

class DeviceBase(BaseModel):
    name: str = Field(..., description="Device Name (e.g., AP-503H)")
    brand_id: Optional[PyObjectId] = None
    category_id: Optional[PyObjectId] = None
    brand: Optional[str] = None  # Display name, should sync with display.Brand
    category: Optional[str] = None  # Display name, should sync with display.Category
    display: Dict[str, Any] = Field(default_factory=dict, description="Flat display specifications (includes Brand, Category)")
    spec_order: List[str] = Field(default_factory=list, description="Display field order (List of keys)")
    image: Optional[str] = None
    images: List[str] = Field(default_factory=list)
    filter: Dict[str, Any] = Field(default_factory=dict, description="Precomputed filter metadata")
    service_status: Optional[str] = None

class DeviceCreate(DeviceBase):
    pass

class DeviceUpdate(BaseModel):
    name: Optional[str] = None
    brand_id: Optional[PyObjectId] = None
    category_id: Optional[PyObjectId] = None
    brand: Optional[str] = None  # Should sync with display.Brand
    category: Optional[str] = None  # Should sync with display.Category
    display: Optional[Dict[str, Any]] = None
    spec_order: Optional[List[str]] = None
    image: Optional[str] = None
    images: Optional[List[str]] = None
    filter: Optional[Dict[str, Any]] = None
    service_status: Optional[str] = None

class DeviceResponse(DeviceBase):
    id: Optional[PyObjectId] = Field(alias="_id", default=None)
    created_at: Optional[datetime] = None
    updated_at: Optional[datetime] = None

    class Config:
        populate_by_name = True
        arbitrary_types_allowed = True
