# Tasks

## 1. Чтение revokedAt в парсере

- [x] 1.1 Добавить чтение и валидацию revokedAt в readPermission() и verify тестами в config-file.test.ts
- [x] 1.2 Добавить тест: невалидный формат revokedAt (например "01.06.2025") → ошибка валидации

## 2. Проверка уникальности subject + serviceId

- [x] 2.1 Добавить проверку дубликатов subject+serviceId в parseConfigFile() и verify тестами в config-file.test.ts
- [x] 2.2 Добавить тест: два разрешения с одинаковым subject+serviceId → ошибка валидации
- [x] 2.3 Добавить тест: разрешения с одинаковым subject, но разными serviceId → успешно

## 3. Спецификация config-import

- [x] 3.1 Добавить в openspec/specs/config-import/spec.md требование «Поле revokedAt в JSON» с тремя сценариями
- [x] 3.2 Добавить в openspec/specs/config-import/spec.md требование «Уникальность субъекта и сервиса в файле» с двумя сценариями

## 4. Спецификация access-calculation

- [x] 4.1 Добавить в openspec/specs/access-calculation/spec.md сценарий «Импорт файла с revokedAt → статус revoked»

## 5. ADR time.md

- [x] 5.1 Добавить одно предложение в docs/adr/time.md о приоритете revokedAt над validTo

## 6. Верификация

- [x] 6.1 Запустить make lint и убедиться, что линтинг проходит
- [x] 6.2 Запустить make lint-arch и убедиться, что архитектурный линтинг проходит
- [x] 6.3 Запустить make test и убедиться, что все тесты проходят
