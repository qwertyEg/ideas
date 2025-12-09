FROM python:3.9-slim

WORKDIR /app

# Устанавливаем системные зависимости для Geo-библиотек (если понадобятся)
RUN apt-get update && apt-get install -y libpq-dev gcc

# Копируем и ставим зависимости
COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt

# Копируем код
COPY . .

# Запускаем сервер
CMD ["uvicorn", "app.main:app", "--host", "0.0.0.0", "--port", "8000", "--reload"]