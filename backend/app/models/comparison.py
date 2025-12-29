# app/models/comparison.py
from pydantic import BaseModel, Field
from typing import List, Optional
from datetime import datetime

class Comparison(BaseModel):
    user_id: str
    device_ids: List[str] = []
    updated_at: datetime = Field(default_factory=datetime.utcnow)

class ComparisonUpdate(BaseModel):
    device_ids: List[str]
