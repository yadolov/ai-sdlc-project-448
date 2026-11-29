# Proposal

## Why

Сейчас отзыв разрешения — это немедленное и необратимое удаление записи из конфигурации. В реальных политиках доступа сотрудник может иметь временный доступ, и администратору нужно отозвать его с определённой даты — например, досрочно закрыть контракт, не трогая остальной интервал. Текущий механизм не позволяет отозвать доступ «с 1 марта», сохранив разрешение как историю и сохранив доступ до этой даты.

## What Changes

- Добавить поле `revokedAt?: string` в тип `Permission` — дата, с которой разрешение перестаёт учитываться при расчёте доступа.
- Изменить `calculateAccess` — добавить проверку `revokedAt` с абсолютным приоритетом над `validFrom`/`validTo`.
- Изменить UI — вместо немедленного удаления разрешения кнопка «Отозвать» запрашивает дату (единое поле на панели) и помечает разрешение `revokedAt`. Пустое поле означает использование текущего `evaluation-time`. После отзыва сообщение `permission-message` обновляется на «Разрешение отозвано».
- Кнопка «Отозвать» рендерится только для разрешений с `validFrom` или `validTo`. После отзыва кнопка исчезает.
- Постоянные разрешения (без `validFrom`/`validTo`) не имеют кнопки отзыва.
- `revokedAt` экспортируется в JSON и восстанавливается при импорте (обратная совместимость: старый файл без `revokedAt` работает как раньше).

## Capabilities

### Modified Capabilities

- `access-calculation`: добавляется требование о проверке `revokedAt` — отзыв с даты как приоритетный барьер, независимый от `validFrom`/`validTo`.

## Impact

- `src/domain/model.ts` — новое поле `revokedAt` в `Permission`.
- `src/domain/access.ts` — новая проверка в `calculateAccess`.
- `src/app/permissions.ts` — новая функция `revokePermissionWithDate`.
- `src/app/index.ts` — замена `revokePermission` на `revokePermissionWithDate` в интерфейсе `Simulator`.
- `src/components/PermissionsPanel.tsx` — единое поле выбора даты отзыва, условный рендер кнопки отзыва.
- `src/app/config-file.ts` — экспорт/импорт включает `revokedAt` (через spread).
- Тесты: `src/app/permissions.test.ts`, `src/components/Permissions.test.tsx`, `src/components/App.test.tsx`.
- ADR `docs/adr/time.md` — `revokedAt` использует тот же формат `YYYY-MM-DD`, согласовано.
