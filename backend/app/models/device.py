# app/models/device.py
# Version: 1.0 - Init CMP Module
# Description: Database model for devices in the Comparison (CMP) module.

from pydantic import BaseModel, Field
from typing import Optional, Dict, Any, List
from datetime import datetime

class DeviceInDB(BaseModel):
    """
    Represents a device in the database.
    Uses flat display structure for device specifications.
    """
    name: str = Field(..., index=True)
    brand: Optional[str] = Field(None, index=True)
    category: Optional[str] = Field(None, index=True)
    
    # Flat display structure (should also include Brand and Category for consistency)
    display: Dict[str, Any] = Field(default_factory=dict)
    spec_order: List[str] = Field(default_factory=list)
    filter: Dict[str, Any] = Field(default_factory=dict)
    
    image: Optional[str] = None
    images: List[str] = Field(default_factory=list)
    service_status: Optional[str] = None

    is_active: bool = True
    
    created_at: datetime = Field(default_factory=datetime.now)
    updated_at: datetime = Field(default_factory=datetime.now)

    class Config:
        collection = "cmp_devices"
