# app/schemas/device.py
# Version: 1.0 - Device Schema with Dynamic Specs
from typing import Optional, Dict, Any, Annotated
from datetime import datetime
from pydantic import BaseModel, Field, BeforeValidator

# Helper for ObjectId
PyObjectId = Annotated[str, BeforeValidator(str)]

class DeviceBase(BaseModel):
    name: str = Field(..., description="Device Name (e.g., AP-503H)")
    brand_id: Optional[PyObjectId] = None
    category_id: Optional[PyObjectId] = None
    brand: Optional[str] = None # Keep for backward compatibility or display name
    category: Optional[str] = None # Keep for backward compatibility or display name
    specs: Dict[str, Any] = Field(default_factory=dict, description="Nested dynamic specifications")
    raw_data: Dict[str, Any] = Field(default_factory=dict, description="Backup of flat parsed data")
    service_status: Optional[str] = None

class DeviceCreate(DeviceBase):
    pass

class DeviceUpdate(BaseModel):
    name: Optional[str] = None
    brand_id: Optional[PyObjectId] = None
    category_id: Optional[PyObjectId] = None
    brand: Optional[str] = None
    category: Optional[str] = None
    specs: Optional[Dict[str, Any]] = None
    raw_data: Optional[Dict[str, Any]] = None
    service_status: Optional[str] = None

class DeviceResponse(DeviceBase):
    id: Optional[PyObjectId] = Field(alias="_id", default=None)
    created_at: Optional[datetime] = None
    updated_at: Optional[datetime] = None

    class Config:
        populate_by_name = True
        arbitrary_types_allowed = True
