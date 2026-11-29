# Proposal

## Why

Парсер конфигурации (`parseConfigFile`) не читает поле `revokedAt` из JSON-файла при импорте. Поле игнорируется, и разрешение импортируется как активное, даже если в файле явно указан `revokedAt`. При этом экспорт включает `revokedAt` через spread-оператор, а логика расчёта доступа (`isPermissionActive`) корректно обрабатывает отозванные разрешения. Результат — разрыв между экспортом и импортом: отозванное разрешение экспортируется, но при повторном импорте снова становится активным.

## What Changes

- Парсер `readPermission` начнёт читать `revokedAt` из JSON с валидацией формата `YYYY-MM-DD`.
- Парсер начнёт проверять, что внутри файла нет двух разрешений с одинаковым `subject` + `serviceId` — это нарушение бизнес-смысла модели (полная замена конфигурации).
- Спецификация `config-import` получит явное требование и инстанцированный сценарий для `revokedAt`.
- Спецификация `access-calculation` получит инстанцированный сценарий: «импорт файла с `revokedAt` → статус `revoked`».
- ADR `time.md` получит одно предложение о приоритете отзыва над истечением.

## Capabilities

### Modified Capabilities

- **config-import**: требование «Парсер читает `revokedAt` из JSON» + валидация формата `YYYY-MM-DD` + проверка уникальности `subject` + `serviceId` внутри файла.
- **access-calculation**: инстанцированный сценарий end-to-end: «импорт с `revokedAt` → `calculateAccess` возвращает неактивное разрешение со статусом `revoked`».

## Impact

- **Код**: `src/app/config-file.ts` (чтение и валидация `revokedAt`), `src/app/config-file.test.ts` (тесты).
- **Спецификации**: `openspec/specs/config-import/spec.md`, `openspec/specs/access-calculation/spec.md`.
- **Документация**: `docs/adr/time.md`.
