# Tasks

## 1. Расчёт различий конфигураций

- [x] 1.1 Добавить функцию `computeDiff(current: Config, target: Config)` в `src/app/config-file.ts` и вернуть объект `{ added: string[], removed: string[], changed: string[], kept: string[] }` — списки идентификаторов разрешений. Написать unit-тесты для всех четырёх категорий: добавленное разрешение, удалённое разрешение, изменённое разрешение, сохранённый отзыв, идентичные конфигурации.

## 2. Тесты «до подтверждения данные не меняются»

- [x] 2.1 Написать тесты, что до нажатия `import-confirm` `access-result` возвращает текущую конфигурацию, экспорт равен исходному, `localStorage` не изменён. Тесты пишутся до реализации `pendingConfig`.

## 3. Состояние предпросмотра в useSimulator

- [x] 3.1 Добавить `pendingConfig: Config | null` в `useSimulator`, изменить `importJson` чтобы он возвращал `{ ok: true; config: Config }` вместо `{ ok: true }` и сохранял результат в `pendingConfig`. Написать тесты.

- [x] 3.2 Добавить `confirmImport()` и `cancelImport()` в `Simulator`. `confirmImport` применяет `pendingConfig` и очищает: перед заменой конфигурации копирует `revokedAt` из текущей конфигурации в `pendingConfig` для всех разрешений, которые есть в текущей конфигурации с `revokedAt` и есть в `pendingConfig` без `revokedAt`. `cancelImport` очищает `pendingConfig`. Написать тесты.

## 4. UI предпросмотра в ConfigTransfer

- [x] 4.1 Обновить `ConfigTransfer.tsx`: при наличии `pendingConfig` показывать `import-preview` с кнопками `import-confirm` и `import-cancel`. При `null` — обычный режим. Добавить строки `import-preview-added-*`, `import-preview-removed-*`, `import-preview-changed-*`, `import-preview-kept-*`, `import-preview-empty`.

- [x] 4.2 Написать тесты для `ConfigTransfer`: предпросмотр при pendingConfig, подтверждение, отмена, ошибка парсинга, новый файл обновляет предпросмотр.

## 5. Интеграция с App

- [x] 5.1 Передать `pendingConfig`, `confirmImport`, `cancelImport` в `ConfigTransfer` из `App.tsx`. Написать интеграционные тесты.

## 6. Проверка и форматирование

- [x] 6.1 Запустить `make test` и убедиться, что все тесты проходят.

- [x] 6.2 Запустить `make lint` и `make lint-arch`, убедиться что линтинг проходит.

- [x] 6.3 Запустить `npx oxfmt --write` на изменённых файлах.

- [x] 6.4 Запустить `npx openspec validate --all --strict` и убедиться что валидация проходит.
