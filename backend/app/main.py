from fastapi import FastAPI, Depends, HTTPException
from fastapi.middleware.cors import CORSMiddleware  # <-- ВАЖНЫЙ ИМПОРТ ДЛЯ ФРОНТА
from sqlalchemy.orm import Session
from geoalchemy2.shape import to_shape, from_shape
from shapely.geometry import shape, mapping
import json

# Импорты из твоих модулей
from .database import engine, get_db, Base
from .models import Field
from .schemas import FieldCreate, FieldResponse
from .services.agro_client import AgroClient
from .services.ml_engine import calculate_soil_moisture

# 1. СОЗДАЕМ ТАБЛИЦЫ В БД
# В продакшене нужен Alembic, но для MVP сделаем авто-создание при старте
Base.metadata.create_all(bind=engine)

app = FastAPI(title="AgroFlow MVP")

# --- НАСТРОЙКА CORS (ЧТОБЫ ФРОНТ РАБОТАЛ) ---
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],  # Разрешаем запросы с любых источников (localhost:5173 и др.)
    allow_credentials=True,
    allow_methods=["*"],  # Разрешаем все методы (GET, POST, OPTIONS...)
    allow_headers=["*"],  # Разрешаем все заголовки
)
# -------------------------------------------

# Эндпоинт 1: Создать поле
@app.post("/fields/", response_model=FieldResponse)
def create_field(field: FieldCreate, db: Session = Depends(get_db)):
    # Превращаем GeoJSON dict в WKT формат для базы данных
    # Используем библиотеку shapely для работы с геометрией
    try:
        geom_shape = shape(field.geometry)
        # srid=4326 это стандарт GPS координат
        wkt_element = from_shape(geom_shape, srid=4326)
    except Exception as e:
        raise HTTPException(status_code=400, detail=f"Invalid geometry: {str(e)}")

    db_field = Field(
        name=field.name, 
        crop_type=field.crop_type, 
        geometry=wkt_element
    )
    db.add(db_field)
    db.commit()
    db.refresh(db_field)
    
    # Конвертируем обратно в GeoJSON для ответа фронтенду
    # to_shape достает геометрию из формата PostGIS
    response_geom = mapping(to_shape(db_field.geometry))
    
    return FieldResponse(
        id=db_field.id,
        name=db_field.name,
        crop_type=db_field.crop_type,
        geometry=response_geom
    )

# Эндпоинт 2: Получить все поля
@app.get("/fields/", response_model=list[FieldResponse])
def read_fields(skip: int = 0, limit: int = 100, db: Session = Depends(get_db)):
    fields = db.query(Field).offset(skip).limit(limit).all()
    
    # Преобразуем объекты БД в Pydantic схемы
    results = []
    for f in fields:
        # Обязательно конвертируем геометрию обратно в JSON
        geom = mapping(to_shape(f.geometry))
        results.append(FieldResponse(
            id=f.id,
            name=f.name,
            crop_type=f.crop_type,
            geometry=geom
        ))
    return results

# Эндпоинт 3: Аналитика и Погода
@app.get("/fields/{field_id}/analytics")
def get_analytics(field_id: str, db: Session = Depends(get_db)):
    # 1. Ищем поле
    field = db.query(Field).filter(Field.id == field_id).first()
    if not field:
        raise HTTPException(status_code=404, detail="Field not found")

    # 2. Достаем центр поля (широта/долгота) для запроса погоды
    polygon = to_shape(field.geometry)
    lat = polygon.centroid.y
    lon = polygon.centroid.x

    # 3. Запрос к API (Open-Meteo)
    client = AgroClient()
    # Запрашиваем данные за 30 дней для точности математической модели
    weather_data = client.get_historical_weather(lat, lon, days_count=30)

    # 4. Математика (передаем тип культуры, т.к. кукуруза и пшеница пьют по-разному)
    result = calculate_soil_moisture(weather_data, crop_type=field.crop_type)

    return {
        "field_name": field.name,
        "crop": field.crop_type,
        "coordinates": {"lat": lat, "lon": lon},
        "analytics": result,
        "weather_history": weather_data[-7:] # Фронту отдаем только последнюю неделю для графика
    }