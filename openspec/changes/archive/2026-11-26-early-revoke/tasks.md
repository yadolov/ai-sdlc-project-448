# Tasks

## 1. Модель данных

- [x] 1.1 Добавить поле `revokedAt?: string` в тип `Permission` в `src/domain/model.ts` и запустить `make lint` для проверки типов
- [x] 1.2 Добавить поле `revokedAt?: string` в тип `Permission` в `src/app/index.ts` (реэкспорт) и запустить `make lint`

## 2. Расчёт доступа

- [x] 2.1 Добавить проверку `revokedAt` в `calculateAccess` в `src/domain/access.ts` — первый приоритет: если `revokedAt` установлен и `at >= revokedDate`, разрешение не учитывается
- [x] 2.2 Добавить юнит-тесты для `calculateAccess` с `revokedAt` в `src/domain/access.test.ts` (или в существующий тестовый файл):
  - Отзыв с интервалом — доступ до даты есть, после — нет
  - Отзыв бессрочного разрешения — доступ до даты есть, после — нет
  - `revokedAt` до `validFrom` — доступ до `validFrom` есть
  - `revokedAt` после `validTo` — `revokedAt` игнорируется
  - `revokedAt` имеет приоритет над `validTo`
  - `revokedAt` формат YYYY-MM-DD интерпретируется как начало даты в UTC
- [x] 2.3 Запустить `make test` и убедиться, что все тесты проходят

## 3. App layer — операция отзыва

- [x] 3.1 Добавить функцию `revokePermissionWithDate(config, permissionId, revokedAt)` в `src/app/permissions.ts` — возвращает новый Config с `revokedAt` установленным на указанное разрешение
- [x] 3.2 Добавить юнит-тесты для `revokePermissionWithDate` в `src/app/permissions.test.ts`:
  - Помечает `revokedAt` на указанное разрешение
  - Не меняет другие разрешения
  - No-op на неизвестный ID
- [x] 3.3 Заменить `revokePermission` на `revokePermissionWithDate` в интерфейсе `Simulator` в `src/app/index.ts` — обновить сигнатуру на `revokePermissionWithDate(permissionId, revokedAt: string)`
- [x] 3.4 Запустить `make test` и убедиться, что все тесты проходят

## 4. UI — поле даты и кнопка отзыва

- [x] 4.1 Добавить единое поле выбора даты (`<input type="date">`) в `PermissionsPanel` — состояние `revokeDate`, значение по умолчанию пустое
- [x] 4.2 Изменить рендер кнопки `permission-revoke-<id>` — показывать только если `permission.validFrom || permission.validTo` и `!permission.revokedAt`
- [x] 4.3 Обработать клик по кнопке «Отозвать» — вызвать `revokePermissionWithDate(permission.id, revokeDate || today)`
- [x] 4.4 Добавить тесты UI в `src/components/Permissions.test.tsx`:
  - Кнопка `permission-revoke-<id>` есть для разрешения с интервалом
  - Кнопка `permission-revoke-<id>` отсутствует для бессрочного разрешения
  - Кнопка `permission-revoke-<id>` отсутствует для отозванного разрешения
  - После отзыва кнопка исчезает
- [x] 4.5 Запустить `make test` и убедиться, что все тесты проходят

## 5. Экспорт/импорт

- [x] 5.1 Проверить, что `exportConfig` в `src/app/config-file.ts` включает `revokedAt` через spread (должно работать автоматически)
- [x] 5.2 Добавить тест: `revokedAt` сохраняется в экспортируемом JSON
- [x] 5.3 Добавить тест: импорт файла без `revokedAt` проходит успешно, разрешение считается неотозванным
- [x] 5.4 Запустить `make test` и убедиться, что все тесты проходят

## 6. Финальная проверка

- [x] 6.1 Запустить `make lint` и `make lint-arch` — все проверки проходят
- [x] 6.2 Запустить `make test` — все тесты проходят
- [x] 6.3 Проверить, что `calculateAccess` возвращает корректные результаты при комбинации `validFrom`, `validTo` и `revokedAt`
