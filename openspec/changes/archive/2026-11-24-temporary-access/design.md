# Design: temporary-access

## Overview

Добавляем поддержку интервалов действия разрешений в симулятор политик доступа. Интервал задаётся двумя опциональными полями `validFrom` и `validTo` (ISO-строки `YYYY-MM-DD` или `YYYY-MM-DDTHH:MM`). Если оба поля заданы, разрешение активно только когда момент расчёта `at` попадает в `[validFrom, validTo]` включительно. Если поля отсутствуют — разрешение бессрочное (как сейчас).

## Design decisions

Решения по представлению времени задокументированы в `docs/adr/time.md`.

## Changes by layer

### Domain layer (`src/domain/model.ts`)

**Permission** получает два опциональных поля:

```ts
export type Permission = {
  id: string;
  subject: Subject;
  serviceId: string;
  validFrom?: string;  // ISO "YYYY-MM-DD" или "YYYY-MM-DDTHH:MM", опционально
  validTo?: string;    // ISO "YYYY-MM-DD" или "YYYY-MM-DDTHH:MM", опционально
};
```

Оба поля опциональны для backward compatibility.

### Domain layer (`src/domain/access.ts`)

`calculateAccess` фильтрует разрешения по интервалу. После получения `forService` (разрешения на сервис) добавляется фильтр:

```ts
const active = forService.filter((permission) => {
  if (!permission.validFrom && !permission.validTo) return true;
  const atDate = new Date(query.at);
  const from = permission.validFrom ? new Date(permission.validFrom + "T00:00:00.000Z") : null;
  const to = permission.validTo ? new Date(permission.validTo + "T23:59:59.999Z") : null;
  if (from && atDate < from) return false;
  if (to && atDate > to) return false;
  return true;
});
```

Ключевые решения:
- Границы включительные: день начала и день окончания — разрешение активно.
- Даты парсятся как полночные UTC-моменты, чтобы избежать проблем с часовыми поясами.
- Если задан только `validFrom` — нет верхней границы. Если только `validTo` — нет нижней.
- Если оба null — бессрочное, как раньше.

### App layer (`src/app/permissions.ts`)

`addPermission` получает два новых опциональных параметра `validFrom` и `validTo` и передаёт их в создаваемое разрешение. Сигнатура меняется:

```ts
export const addPermission = (
  config: Config,
  subject: Subject,
  serviceId: string,
  validFrom?: string,
  validTo?: string,
): Config => { ... };
```

### App layer (`src/app/config-file.ts`)

`readPermission` парсит опциональные поля `validFrom` и `validTo` как строки. Если они присутствуют — проверяет формат ISO-даты (`YYYY-MM-DD`) или datetime (`YYYY-MM-DDTHH:MM`). Если нет — игнорирует.

`exportConfig` сериализует поля как ISO-строки.

### App layer (`src/app/index.ts`)

`useSimulator` — `grantPermission` передаёт даты из UI. `checkAccess` уже передаёт `at: new Date()` — ничего не меняем.

### UI: PermissionsPanel (`src/components/PermissionsPanel.tsx`)

Добавляем два datetime-local picker'а inline в форму выдачи:
- Селектор «Начало» (validFrom) — опциональный, по умолчанию пустой.
- Селектор «Окончание» (validTo) — опциональный, по умолчанию пустой.
- Валидация: если оба заполнены, `validFrom ≤ validTo`.
- Кнопка «Выдать» передаёт даты в `onGrant`.

В списке разрешений — показываем срок под описанием, только если задан:
```
Анна Белова: Учёт
С 01.10.2026 по 31.12.2026
```

### UI: App (`src/components/App.tsx`)

Добавляем четвёртый селектор «Время проверки» (datetime-local input):
- По умолчанию `new Date()` с точностью до минут.
- При смене даты — пересчёт доступа.
- Нельзя очистить — всегда есть значение.

### Тесты

**TDD-подход:**
1. Сначала пишем тесты для `calculateAccess` с интервалами.
2. Потом пишем код.
3. Обновляем существующие тесты: добавляем `validFrom`/`validTo` к разрешениям в тестовых конфигах.
4. Добавляем новые тесты для edge-кейсов.
