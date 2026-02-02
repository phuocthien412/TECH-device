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
    brand: Optional[str] = None  # Keep for backward compatibility or display name
    category: Optional[str] = None  # Keep for backward compatibility or display name

    # CMP minimal structure (Primary)
    display: Dict[str, Any] = Field(default_factory=dict, description="Flat display specifications (replacing specs)")
    spec_order: List[str] = Field(default_factory=list, description="Display field order (replacing raw_data)")
    filter: Dict[str, Any] = Field(default_factory=dict, description="Precomputed filter metadata")

    # Legacy / generic dynamic fields
    specs: Optional[Dict[str, Any]] = Field(default_factory=dict, description="DEPRECATED: Nested dynamic specifications")
    raw_data: Optional[Dict[str, Any]] = Field(default_factory=dict, description="DEPRECATED: Backup of flat parsed data")
    service_status: Optional[str] = None

class DeviceCreate(DeviceBase):
    pass

class DeviceUpdate(BaseModel):
    name: Optional[str] = None
    brand_id: Optional[PyObjectId] = None
    category_id: Optional[PyObjectId] = None
    brand: Optional[str] = None
    category: Optional[str] = None
    # CMP minimal structure (optional)
    display: Optional[Dict[str, Any]] = None
    spec_order: Optional[List[str]] = None
    filter: Optional[Dict[str, Any]] = None

    # Legacy / generic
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
