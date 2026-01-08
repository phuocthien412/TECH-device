# app/models/device.py
# Version: 1.0 - Init CMP Module
# Description: Database model for devices in the Comparison (CMP) module.

from pydantic import BaseModel, Field
from typing import Optional, Dict, Any
from datetime import datetime

class DeviceInDB(BaseModel):
    """
    Represents a device in the database.
    This model is designed to be schemaless for device specifications.
    """
    name: str = Field(..., index=True)
    brand: Optional[str] = Field(None, index=True)
    category: Optional[str] = Field(None, index=True)
    
    # Dynamic attributes for device specifications (e.g., "RAM", "CPU", "Screen Size")
    # This allows for a flexible, schemaless design.
    specs: Dict[str, Any] = Field(default_factory=dict)
    
    service_status: Optional[str] = None

    is_active: bool = True
    
    created_at: datetime = Field(default_factory=datetime.now)
    updated_at: datetime = Field(default_factory=datetime.now)

    class Config:
        collection = "cmp_devices"
