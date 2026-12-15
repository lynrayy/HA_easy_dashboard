# Обзор+ — правила для агента

## Проект
Интеграция Home Assistant: новый тип панели «Обзор+» (dashboard strategy).
Требования — в SPEC.md. Текущий план и прогресс — в PLAN.md.

## Структура
- custom_components/obzor_plus/ — Python: подключает JS и хранит избранное
- frontend/src/ — TypeScript: стратегия, карточки, редакторы настроек
- сборка фронтенда кладётся в custom_components/obzor_plus/frontend/
- dev/ — docker-compose и конфиг тестового Home Assistant

## Правила
- Целевая версия: Home Assistant 2026.5 или новее.
- API Home Assistant не угадывай: сверяйся с developers.home-assistant.io и исходниками home-assistant/frontend и core. Если не проверил, так и напиши.
- Используй штатные карточки (tile), свои пиши только там, где штатных не хватает.
- Все строки интерфейса — в файлах локализации (ru, en).
- Один этап за раз. После этапа остановись, напиши, как проверить, и дождись ответа.
- Не добавляй функции, которых нет в SPEC.md.
- Работай только с тестовым HA из dev/. Боевой сервер не трогай.
- Токены и пароли не коммить.

## Проверка
Перед тем как сказать «готово»: сборка и тесты проходят, HA стартует без ошибок в логах.
Команды сборки, тестов и запуска допиши сюда, когда они появятся.

## Проверка Этапа 0
- frontend: `cd frontend && npm test && npm run build`
- Python syntax: `python -m compileall -q custom_components`
- Docker Compose: `cd dev && docker compose config`
- запуск тестового HA: `cd dev && docker compose pull && docker compose up -d`
- остановка тестового HA: `cd dev && docker compose down`
- лог HA: `cd dev && docker compose logs --no-color homeassistant`
