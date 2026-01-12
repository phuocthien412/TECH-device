# app/schemas/service_action.py
# Version: 1.0 - Service action schedule schema

from typing import Optional, Annotated
from datetime import date, datetime
from pydantic import BaseModel, Field, BeforeValidator

PyObjectId = Annotated[str, BeforeValidator(str)]


class ServiceActionBase(BaseModel):
    device_id: PyObjectId = Field(..., description="Device ObjectId")
    status: str = Field(..., description="Service status")
    start_date: date
    end_date: Optional[date] = None


class ServiceActionCreate(ServiceActionBase):
    pass


class ServiceActionUpdate(BaseModel):
    status: Optional[str] = None
    start_date: Optional[date] = None
    end_date: Optional[date] = None


class ServiceActionResponse(ServiceActionBase):
    id: Optional[PyObjectId] = Field(alias="_id", default=None)
    device_name: Optional[str] = None
    device_brand: Optional[str] = None
    device_category: Optional[str] = None
    created_at: Optional[datetime] = None
    updated_at: Optional[datetime] = None

    class Config:
        populate_by_name = True
        arbitrary_types_allowed = True
