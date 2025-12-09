from pydantic import BaseModel
from typing import Dict, Any, Optional
from uuid import UUID

# Базовая схема
class FieldBase(BaseModel):
    name: str
    crop_type: str
    # Геометрия придет в формате GeoJSON (dict)
    geometry: Dict[str, Any] 

# Схема для создания (то, что шлет юзер)
class FieldCreate(FieldBase):
    pass

# Схема для ответа (то, что отдаем юзеру)
class FieldResponse(FieldBase):
    id: UUID

    class Config:
        orm_mode = True