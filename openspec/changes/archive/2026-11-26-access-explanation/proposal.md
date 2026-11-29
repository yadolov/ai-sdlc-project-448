# Proposal

## Why

При отзыве прямого разрешения на репозиторий симулятор показывает, что доступ есть, потому что его держит группа. Список источников в результате расчёта показывает только то, что действует сейчас, и по нему не видно, что стало с отозванным разрешением и когда оно перестало действовать. Сотрудник не видит полную картину: какие разрешения были, какие отозваны, какие истекли, какие ещё не начались.

## What Changes

- Новая функция `listPermissionStatuses` в `src/domain/access.ts`, которая возвращает все разрешения на выбранный сервис с их состоянием (`active` / `revoked` / `expired` / `pending`) на выбранный момент.
- Функция возвращает только разрешения, которые относятся к сотруднику (прямые + групповые, где сотрудник состоит в группе).
- Расширение `AccessSource` в UI: при выборе сотрудника и сервиса показывается отдельная панель со списком всех разрешений и их статусов.
- Приватная функция `isPermissionActive` объединяет логику проверки активности для `calculateAccess` и `listPermissionStatuses`.

## Capabilities

### New Capabilities

- `access-explanation`: Возврат всех разрешений сотрудника на сервис с их состоянием на выбранный момент времени.

### Modified Capabilities

- `access-calculation`: Добавление новой функции `listPermissionStatuses` и приватной функции `isPermissionActive` в модуль расчёта доступа.

## Impact

- `src/domain/access.ts` — новая функция `listPermissionStatuses`, приватная `isPermissionActive`, новые типы `PermissionStatus`, `PermissionStatusEntry`, `PermissionStatusQuery`.
- `src/app/index.ts` — реэкспорт новых типов.
- `src/components/App.tsx` — расширение панели результата проверки доступа: отображение списка статусов разрешений.
- `src/domain/access.test.ts` — новые тесты на `listPermissionStatuses` и интеграционный тест согласованности с `calculateAccess`.
