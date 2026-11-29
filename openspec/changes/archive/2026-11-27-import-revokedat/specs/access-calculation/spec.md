# Spec Delta

## ADDED Requirements

### Requirement: revokedAt из импортированного файла влияет на расчёт доступа

Если разрешение импортировано из файла с полем `revokedAt`, оно **MUST** учитываться при расчёте доступа так же, как если бы было отозвано через UI: `calculateAccess` возвращает неактивное разрешение со статусом `revoked`.

#### Scenario: Импорт файла с revokedAt → статус revoked

- **GIVEN** файл конфигурации с разрешением `{"id": "p1", "subject": {"type": "user", "id": "alice"}, "serviceId": "vault", "revokedAt": "2025-06-01"}`
- **WHEN** файл импортируется через `importJson` и затем вызывается `calculateAccess` с `at: "2025-06-01T00:00:00.000Z"`
- **THEN** разрешение не учитывается в доступе, статус разрешения — `revoked`
