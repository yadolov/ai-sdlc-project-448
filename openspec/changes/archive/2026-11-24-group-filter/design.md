# Design: group-filter

## Контекст

Экран проверки доступа реализован в компоненте `App.tsx`. Сейчас он содержит `user-select` (список всех сотрудников), `service-select` (список сервисов) и блок `access-result` / `access-sources`. Компонент хранит состояние `userId` и `serviceId` через `useState`.

## Решение

### Добавление состояния группы

В `App.tsx` добавляется новое состояние `groupId` типа `string`:

```ts
const [groupId, setGroupId] = useState("");
```

Значение по умолчанию — пустая строка, что соответствует «Все группы».

### Добавление элемента group-filter

Перед `user-select` вставляется новый `NativeSelect`:

```tsx
<NativeSelect
  label="Группа"
  data-testid="group-filter"
  value={groupId}
  onChange={(event) => setGroupId(event.currentTarget.value)}
  data={[
    { value: "", label: "Все группы" },
    ...config.groups.map((group) => ({
      value: group.id,
      label: group.name,
    })),
  ]}
/>
```

### Фильтрация списка сотрудников

Список данных для `user-select` формируется на основе `groupId`:

```ts
const filteredUsers = groupId
  ? config.users.filter((user) => user.groupIds.includes(groupId))
  : config.users;
```

`user-select` использует `filteredUsers` вместо `config.users`. При смене фильтра:

- Если выбранный `userId` входит в `filteredUsers` — он остаётся выбранным.
- Если нет — `userId` сбрасывается в `""`, и `result` становится `null`.

### Сброс сотрудника при потере членства в группе

При изменении `groupId` проверяется, входит ли текущий `userId` в отфильтрованный список. Если нет — вызывается `setUserId("")`. Это гарантирует, что `access-result` переходит в состояние «Выберите сотрудника и сервис».

### Возврат к «Все группы»

При выборе «Все группы» (`groupId = ""`) `filteredUsers` содержит всех сотрудников. Текущий `userId` остаётся без изменений (если он был сброшен ранее — он не восстанавливается, так как `setUserId("")` уже установлен).

### Порядок элементов

`group-filter` вставляется в JSX перед `user-select`, сохраняя визуальный порядок:

```
group-filter → user-select → service-select → access-result → PermissionsPanel
```

### Границы

- `PermissionsPanel` не модифицируется.
- `calculateAccess` не модифицируется.
- `ConfigTransfer` не модифицируется.
- `data-testid` существующих элементов не переименовываются.
