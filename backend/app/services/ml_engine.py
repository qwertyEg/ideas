def calculate_soil_moisture(weather_history: list, crop_type: str = "wheat") -> dict:
    """
    Рассчитывает водный баланс почвы по методу FAO-56.
    """
    if not weather_history:
        return {
            "moisture_percent": 0,
            "status": "error",
            "recommendation": "Нет данных о погоде. Проверьте соединение."
        }

    # 1. Коэффициент культуры (Kc). 
    # Кукуруза пьет больше, чем пшеница.
    kc_map = {
        "wheat": 1.0,  # Пшеница
        "corn": 1.2,   # Кукуруза (пьет на 20% больше)
        "soy": 1.15
    }
    kc = kc_map.get(crop_type, 1.0)

    # 2. Параметры почвы (Упрощенно для MVP)
    # Полевая влагоемкость (сколько воды почва может удержать), мм
    max_storage_mm = 140.0 
    # Текущий запас воды (начинаем с предположения, что поле наполовину полно)
    current_storage = 70.0 

    # 3. СИМУЛЯЦИЯ БАЛАНСА ПО ДНЯМ
    # Пробегаем по истории и считаем, как менялась влага
    for day in weather_history:
        rain = day['rain']
        et0 = day['et0'] # Эталонное испарение
        
        # Реальное испарение = Эталон * Коэффициент культуры
        et_crop = et0 * kc 

        # Формула баланса: Было + Дождь - Испарение
        current_storage = current_storage + rain - et_crop

        # Ограничения физики (почва не может держать больше максимума и меньше 0)
        if current_storage > max_storage_mm:
            current_storage = max_storage_mm # Лишняя вода ушла в грунтовые воды
        if current_storage < 0:
            current_storage = 0 # Абсолютная засуха

    # 4. Анализ результата
    # Переводим мм в проценты влажности (0..100%)
    moisture_percent = int((current_storage / max_storage_mm) * 100)

    # 5. Генерация рекомендации
    status = "ok"
    recommendation = "Полив не требуется. Влажность в норме."
    
    # Порог стресса (обычно 50% от доступной влаги)
    if moisture_percent < 50:
        status = "warning"
        # Сколько надо долить до 80%?
        deficit = (0.8 * max_storage_mm) - current_storage
        recommendation = f"Внимание! Дефицит влаги. Рекомендуется полив: {int(deficit)} мм ({int(deficit)*10} м3/га)."
    
    if moisture_percent < 30:
        status = "critical"
        deficit = (0.9 * max_storage_mm) - current_storage
        recommendation = f"КРИТИЧЕСКАЯ ЗАСУХА! Срочно внести: {int(deficit)} мм."

    return {
        "moisture_percent": moisture_percent,
        "water_mm": int(current_storage),
        "status": status,
        "recommendation": recommendation,
        "last_updated": weather_history[-1]['dt'] if weather_history else "N/A"
    }