from sqlalchemy import Column, Integer, String, Float
from geoalchemy2 import Geometry
from .database import Base
import uuid
from sqlalchemy.dialects.postgresql import UUID

class Field(Base):
    __tablename__ = "fields"

    # Используем UUID как первичный ключ (профессиональный стандарт)
    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    name = Column(String, index=True)
    crop_type = Column(String, default="wheat") # Тип культуры: wheat, corn, etc.
    
    # СЕРДЦЕ ПРОЕКТА: Геометрия. 
    # srid=4326 означает GPS координаты (широта/долгота)
    geometry = Column(Geometry('POLYGON', srid=4326))