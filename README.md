# Обзор+

Интеграция Home Assistant, которая добавляет стратегию панели Lovelace «Обзор+» с вкладками по комнатам, автоматическими секциями и избранными устройствами.

## Установка через HACS

1. Установите и настройте HACS.
2. Откройте **HACS → Integrations → меню ⋮ → Custom repositories**.
3. Добавьте `https://github.com/lynrayy/HA_easy_dashboard` с категорией **Integration**.
4. Найдите **Obzor+**, установите интеграцию и перезапустите Home Assistant.
5. Откройте **Settings → Devices & services → Add integration**, найдите **Obzor+** и завершите добавление.
6. Создайте панель Lovelace со стратегией **Обзор+**.

Избранное и настройки сохраняются в хранилище Home Assistant. Удаление config entry или обновление интеграции не удаляет эти данные.

## Обновление и удаление

Обновляйте интеграцию через HACS и перезапускайте Home Assistant после обновления. Перед удалением сначала удалите config entry **Obzor+** в **Settings → Devices & services**, затем удалите интеграцию в HACS и перезапустите Home Assistant. Выгрузка удаляет Lovelace resource; статический HTTP-маршрут HA снимается при перезапуске.

## Выпуск новой версии

Версия в `custom_components/obzor_plus/manifest.json` задаёт версию интеграции. Для публикации создайте GitHub Release с тегом `v<version>` (например, `v0.1.0`); одного Git-тега без GitHub Release недостаточно для списка версий HACS. Репозиторий использует стандартный layout `custom_components/obzor_plus`, отдельный архив интеграции не требуется.

## English

Obzor+ is a Home Assistant integration that adds a Lovelace dashboard strategy with room tabs, automatic sections, and favorite devices.

### Install with HACS

1. Install and configure HACS.
2. Open **HACS → Integrations → ⋮ → Custom repositories**.
3. Add `https://github.com/lynrayy/HA_easy_dashboard` as an **Integration** repository.
4. Find and install **Obzor+**, then restart Home Assistant.
5. Go to **Settings → Devices & services → Add integration**, find **Obzor+**, and complete setup.
6. Create a Lovelace dashboard using the **Obzor+** strategy.

Favorites and settings are stored in Home Assistant storage and are not deleted when the config entry is unloaded or the integration is upgraded.

### Update and uninstall

Update Obzor+ through HACS and restart Home Assistant after the update. To uninstall, first remove the **Obzor+** config entry under **Settings → Devices & services**, then remove the integration in HACS and restart Home Assistant. Unloading removes the Lovelace resource; Home Assistant removes the static HTTP route on restart.

### Releasing

The integration version is defined in `custom_components/obzor_plus/manifest.json`. Publish a GitHub Release with a `v<version>` tag (for example, `v0.1.0`); a Git tag without a GitHub Release is not enough for HACS release selection. The repository uses the standard `custom_components/obzor_plus` layout and does not need a separate integration archive.
