import { Container, List, NativeSelect, Paper, Stack, Text, Title } from "@mantine/core";
import { useState } from "react";
import { useSimulator } from "../app";
import type { AccessSource, Config } from "../app";
import { ConfigTransfer } from "./ConfigTransfer";
import { PermissionsPanel } from "./PermissionsPanel";

const describeSource = (source: AccessSource, config: Config): string => {
  if (source.kind === "direct") {
    return "Прямое разрешение";
  }
  const group = config.groups.find((candidate) => candidate.id === source.groupId);
  return `Группа «${group?.name ?? source.groupId}»`;
};

export const App = () => {
  const {
    config,
    checkAccess,
    grantPermission,
    revokePermissionWithDate,
    removePermission,
    exportJson,
    importJson,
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
        <ConfigTransfer exportJson={exportJson} onImport={importJson} />
      </Stack>
    </Container>
  );
};
