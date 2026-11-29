# Tasks

## 1. Новые типы и приватная функция в access.ts

- [x] 1.1 Добавить типы `PermissionStatus`, `PermissionStatusEntry`, `PermissionStatusQuery` в `src/domain/access.ts` и реэкспортировать из `src/app/index.ts`; проверить компиляцию
- [x] 1.2 Добавить приватную функцию `isPermissionActive(permission: Permission, at: Date): boolean` в `src/domain/access.ts`, использующую ту же логику revocation + interval, что и `calculateAccess`; проверить, что существующие тесты `access.test.ts` проходят

## 2. Функция listPermissionStatuses

- [x] 2.1 Реализовать `listPermissionStatuses(config, query)` в `src/domain/access.ts`: фильтрует по `serviceId`, определяет, относится ли разрешение к сотруднику (прямое или групповое с `groupIds`), определяет статус через `isPermissionActive`, сортирует — прямые первыми; проверить, что функция компилируется
- [x] 2.2 Реэкспортировать `listPermissionStatuses` из `src/app/index.ts`; проверить импорт из компонента

## 3. Тесты на listPermissionStatuses

- [x] 3.1 Тест: прямое активное разрешение — `status: "active"`, `subjectType: "user"`; проверить прохождение
- [x] 3.2 Тест: групповое активное разрешение — `status: "active"`, `subjectType: "group"`, `groupId` установлен; проверить прохождение
- [x] 3.3 Тест: отозванное разрешение — `revokedAt` внутри интервала, `at >= revokedAt`; `status: "revoked"`; проверить прохождение
- [x] 3.4 Тест: истёкшее разрешение — `validTo` прошёл, `revokedAt` отсутствует; `status: "expired"`; проверить прохождение
- [x] 3.5 Тест: ещё не начавшееся — `validFrom` в будущем, `revokedAt` отсутствует; `status: "pending"`; проверить прохождение
- [x] 3.6 Тест: приоритет отзыва над истечением — `at > validTo` и `at >= revokedAt`; `status: "revoked"`; проверить прохождение
- [x] 3.7 Тест: отзыв до начала действия игнорируется — `revokedAt < validFrom`, `at` между `validFrom` и `validTo`; `status: "active"`; проверить прохождение
- [x] 3.8 Тест: только относящиеся к сотруднику — на сервисе есть разрешения для других пользователей/групп; функция возвращает только относящиеся; проверить прохождение
- [x] 3.9 Тест: порядок — прямые разрешения первыми; проверить, что в массиве прямые идут перед групповыми

## 4. Интеграционный тест согласованности

- [x] 4.1 Параметризованный тест: для каждого разрешения в результате `listPermissionStatuses`, если `status === "active"` — `calculateAccess` включает `permissionId` в `sources`; если `status !== "active"` — не включает; проверить прохождение всех сценариев

## 5. Расширение UI в App.tsx

- [x] 5.1 Добавить вызов `listPermissionStatuses` в `App.tsx` при выборе сотрудника и сервиса; проверить, что результат отображается под текущим блоком «Доступ есть/нет»
- [x] 5.2 Добавить маппинг статусов на текст и цвет: `active` → зелёный, `revoked` → красный, `expired` → серый, `pending` → жёлтый; проверить отображение
- [x] 5.3 Добавить поиск дат в `config.permissions` по `permissionId` для отображения `validFrom`, `validTo`, `revokedAt` в карточках статуса; проверить отображение дат

## 6. Финальная проверка

- [x] 6.1 Запустить `make test` и убедиться, что все тесты проходят; проверить вывод команды
- [x] 6.2 Запустить `make lint` и убедиться, что линтинг проходит; проверить вывод команды
