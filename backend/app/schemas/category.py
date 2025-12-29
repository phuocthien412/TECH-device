# app/schemas/category.py
# Version: 1.0 - Category Schema (Recursive Tree)
from typing import Optional, Annotated, List
from datetime import datetime
from pydantic import BaseModel, Field, BeforeValidator

PyObjectId = Annotated[str, BeforeValidator(str)]

class CategoryBase(BaseModel):
    name: str = Field(..., min_length=1)
    slug: str = Field(..., min_length=1)
    parent_id: Optional[PyObjectId] = None
    description: Optional[str] = None
    image: Optional[str] = None
    is_active: bool = True

class CategoryCreate(CategoryBase):
    pass

class CategoryUpdate(BaseModel):
    name: Optional[str] = None
    slug: Optional[str] = None
    parent_id: Optional[PyObjectId] = None
    description: Optional[str] = None
    image: Optional[str] = None
    is_active: Optional[bool] = None

class CategoryResponse(CategoryBase):
    id: Optional[PyObjectId] = Field(alias="_id", default=None)
    created_at: Optional[datetime] = None
    updated_at: Optional[datetime] = None
    
    # Optional: For returning a tree structure, we might need a 'children' field
    # but usually we handle tree construction in the service/router or frontend.
    # children: Optional[List['CategoryResponse']] = None

    class Config:
        populate_by_name = True
        arbitrary_types_allowed = True
