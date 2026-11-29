import { Container, List, NativeSelect, Paper, Stack, Text, Title } from "@mantine/core";
import { useState } from "react";
import { useSimulator } from "../app";
import type { AccessSource, Config, PermissionStatus, PermissionStatusEntry } from "../app";
import { listPermissionStatuses } from "../app";
import { ConfigTransfer } from "./ConfigTransfer";
import { PermissionsPanel } from "./PermissionsPanel";

const statusConfig: Record<PermissionStatus, { label: string; color: string }> = {
  active: { label: "действует", color: "green" },
  revoked: { label: "отозвано", color: "red" },
  expired: { label: "истекло", color: "gray" },
  pending: { label: "ещё не началось", color: "yellow" },
};

const describeStatusEntry = (entry: PermissionStatusEntry, config: Config): string => {
  const base =
    entry.subjectType === "user"
      ? "Прямое разрешение"
      : `Групповое разрешение (группа «${config.groups.find((g) => g.id === entry.groupId)?.name ?? entry.groupId}»)`;
  return `${base} — ${statusConfig[entry.status].label}`;
};

const formatDate = (value: string | undefined): string => {
  if (!value) return "—";
  return value;
};

const describeSource = (source: AccessSource, config: Config): string => {
  if (source.kind === "direct") {
    return "Прямое разрешение";
  }
  const group = config.groups.find((candidate) => candidate.id === source.groupId);
  return `Группа «${group?.name ?? source.groupId}»`;
};

const explainSource = (
  entry: PermissionStatusEntry,
  config: Config,
): { source: string; status: string } => {
  const source =
    entry.subjectType === "user"
      ? "Прямое разрешение"
      : `Группа «${config.groups.find((g) => g.id === entry.groupId)?.name ?? entry.groupId}»`;
  const status = statusConfig[entry.status].label;
  return { source, status };
};

export const App = () => {
  const {
    config,
    pendingConfig,
    diff,
    checkAccess,
    grantPermission,
    revokePermissionWithDate,
    removePermission,
    exportJson,
    importJson,
    confirmImport,
    cancelImport,
  } = useSimulator();
  const [userId, setUserId] = useState("");
  const [serviceId, setServiceId] = useState("");
  const [groupId, setGroupId] = useState("");
  const [evaluationTime, setEvaluationTime] = useState(() => {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}T${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
  });

  const filteredUsers = groupId
    ? config.users.filter((user) => user.groupIds.includes(groupId))
    : config.users;

  const handleGroupIdChange = (event: React.ChangeEvent<HTMLSelectElement>) => {
    const nextGroupId = event.currentTarget.value;
    if (
      nextGroupId &&
      userId &&
      !config.users.find((u) => u.id === userId)?.groupIds.includes(nextGroupId)
    ) {
      setUserId("");
    }
    setGroupId(nextGroupId);
  };

  const result = userId && serviceId ? checkAccess(userId, serviceId, evaluationTime) : null;
  const statusEntries =
    userId && serviceId
      ? listPermissionStatuses(config, { userId, serviceId, at: new Date(evaluationTime) })
      : [];

  return (
    <Container size="sm" py="xl">
      <Stack gap="md">
        <Title order={1}>Симулятор политик доступа</Title>
        <NativeSelect
          label="Группа"
          data-testid="group-filter"
          value={groupId}
          onChange={handleGroupIdChange}
          data={[
            { value: "", label: "Все группы" },
            ...config.groups.map((group) => ({
              value: group.id,
              label: group.name,
            })),
          ]}
        />
        <NativeSelect
          label="Сотрудник"
          data-testid="user-select"
          value={userId}
          onChange={(event) => setUserId(event.currentTarget.value)}
          data={[
            { value: "", label: "Не выбран" },
            ...filteredUsers.map((user) => ({ value: user.id, label: user.name })),
          ]}
        />
        <NativeSelect
          label="Сервис"
          data-testid="service-select"
          value={serviceId}
          onChange={(event) => setServiceId(event.currentTarget.value)}
          data={[
            { value: "", label: "Не выбран" },
            ...config.services.map((service) => ({ value: service.id, label: service.name })),
          ]}
        />
        <input
          type="datetime-local"
          data-testid="evaluation-time"
          value={evaluationTime}
          onChange={(event) => setEvaluationTime(event.currentTarget.value)}
          aria-label="Время проверки"
        />
        <Paper withBorder p="md">
          <Text data-testid="access-result" fw={600}>
            {result === null
              ? "Выберите сотрудника и сервис"
              : result.granted
                ? "Доступ есть"
                : "Доступа нет"}
          </Text>
          {result?.granted && (
            <List data-testid="access-sources" mt="sm">
              {result.sources.map((source) => (
                <List.Item key={source.permissionId}>{describeSource(source, config)}</List.Item>
              ))}
            </List>
          )}
        </Paper>
        {userId && serviceId && (
          <Paper withBorder p="md" data-testid="access-explanation">
            {statusEntries.length === 0 ? (
              <Text>Разрешений для этой пары нет</Text>
            ) : (
              <List>
                {statusEntries.map((entry) => {
                  const { source, status } = explainSource(entry, config);
                  return (
                    <List.Item
                      key={entry.permissionId}
                      data-testid={`explanation-item-${entry.permissionId}`}
                      data-status={entry.status}
                    >
                      {source} — {status}
                    </List.Item>
                  );
                })}
              </List>
            )}
          </Paper>
        )}
        {statusEntries.length > 0 && (
          <Paper withBorder p="md">
            <Text fw={600} mb="sm">
              Статусы разрешений
            </Text>
            <List data-testid="permission-statuses">
              {statusEntries.map((entry) => (
                <List.Item key={entry.permissionId}>
                  <Stack gap="xs">
                    <Text color={statusConfig[entry.status].color} fw={500}>
                      {describeStatusEntry(entry, config)}
                    </Text>
                    {(() => {
                      const permission = config.permissions.find(
                        (p) => p.id === entry.permissionId,
                      );
                      return permission ? (
                        <List size="sm" color="dimmed">
                          <List.Item>Действует с: {formatDate(permission.validFrom)}</List.Item>
                          <List.Item>Действует до: {formatDate(permission.validTo)}</List.Item>
                          <List.Item>Отозвано: {formatDate(permission.revokedAt)}</List.Item>
                        </List>
                      ) : null;
                    })()}
                  </Stack>
                </List.Item>
              ))}
            </List>
          </Paper>
        )}
        <PermissionsPanel
          config={config}
          evaluationTime={evaluationTime}
          onGrant={grantPermission}
          onRevoke={(permissionId, revokedAt) => {
            if (revokedAt) {
              revokePermissionWithDate(permissionId, revokedAt);
            } else {
              removePermission(permissionId);
            }
          }}
        />
        <ConfigTransfer
          exportJson={exportJson}
          onImport={importJson}
          pendingConfig={pendingConfig}
          onConfirm={confirmImport}
          onCancel={cancelImport}
          diff={diff}
        />
      </Stack>
    </Container>
  );
};
