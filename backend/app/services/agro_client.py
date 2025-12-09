import requests
from datetime import datetime, timedelta

class AgroClient:
    def __init__(self):
        # Open-Meteo не требует ключа, это Open Source магия
        self.base_url = "https://api.open-meteo.com/v1/forecast"

    def get_historical_weather(self, lat: float, lon: float, days_count: int = 14):
        """
        Запрашиваем реальные агро-данные:
        1. precipitation_sum (Осадки, мм)
        2. et0_fao_evapotranspiration (Испарение влаги, мм) - КРИТИЧНО ВАЖНО для расчета
        """
        try:
            # Формируем запрос
            params = {
                "latitude": lat,
                "longitude": lon,
                "daily": ["precipitation_sum", "et0_fao_evapotranspiration", "temperature_2m_max"],
                "timezone": "auto",
                "past_days": days_count,
                "forecast_days": 1 # Нам нужен и прогноз на завтра
            }
            
            response = requests.get(self.base_url, params=params)
            response.raise_for_status()
            data = response.json()
            
            # Преобразуем сложный ответ Open-Meteo в наш простой список
            daily_data = data.get("daily", {})
            times = daily_data.get("time", [])
            rains = daily_data.get("precipitation_sum", [])
            et0s = daily_data.get("et0_fao_evapotranspiration", []) # Испарение
            temps = daily_data.get("temperature_2m_max", [])

            clean_data = []
            for i in range(len(times)):
                clean_data.append({
                    "dt": times[i], # Дата "2023-10-10"
                    "rain": rains[i] if rains[i] is not None else 0.0,
                    "et0": et0s[i] if et0s[i] is not None else 3.0, # Если данных нет, берем среднее 3мм
                    "temp": temps[i]
                })
            
            return clean_data

        except Exception as e:
            print(f"❌ API Error: {e}")
            # Возвращаем пустой список, чтобы не крашить сервер, но в логах увидим ошибку
            return []