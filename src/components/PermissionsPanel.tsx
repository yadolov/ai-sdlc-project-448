import { Button, Group, NativeSelect, Paper, Stack, Text, Title } from "@mantine/core";
import { useState } from "react";
import type { Config, GrantResult, Permission, Subject } from "../app";

type Props = {
  config: Config;
  onGrant: (
    subject: Subject,
    serviceId: string,
    validFrom?: string,
    validTo?: string,
  ) => GrantResult;
  onRevoke: (permissionId: string) => void;
};

const subjectName = (subject: Subject, config: Config): string => {
  if (subject.type === "user") {
    return config.users.find(({ id }) => id === subject.id)?.name ?? subject.id;
  }
  const name = config.groups.find(({ id }) => id === subject.id)?.name ?? subject.id;
  return `Группа «${name}»`;
};

const describePermission = (permission: Permission, config: Config): string => {
  const service = config.services.find(({ id }) => id === permission.serviceId);
  const subjectText = subjectName(permission.subject, config);
  const serviceText = service?.name ?? permission.serviceId;
  let text = `${subjectText}: ${serviceText}`;
  if (permission.validFrom || permission.validTo) {
    const fmt = (iso: string | undefined) => {
      if (!iso) return "?";
      const datePart = iso.split("T")[0];
      const [y, m, d] = datePart.split("-");
      return `${d}.${m}.${y}`;
    };
    text += `\n${fmt(permission.validFrom)} – ${fmt(permission.validTo)}`;
  }
  return text;
};

const toSubject = (value: string): Subject | null => {
  const [type, id] = value.split(":");
  return (type === "user" || type === "group") && id ? { type, id } : null;
};

export const PermissionsPanel = ({ config, onGrant, onRevoke }: Props) => {
  const [subjectValue, setSubjectValue] = useState("");
  const [serviceId, setServiceId] = useState("");
  const [message, setMessage] = useState("");
  const [validFrom, setValidFrom] = useState("");
  const [validTo, setValidTo] = useState("");

  const subject = toSubject(subjectValue);

  const validationOk = !validFrom || !validTo || new Date(validFrom) <= new Date(validTo);

  const grant = () => {
    if (!subject || !serviceId || !validationOk) {
      return;
    }
    setMessage(
      onGrant(subject, serviceId, validFrom || undefined, validTo || undefined) === "exists"
        ? "Это разрешение уже выдано"
        : "Разрешение выдано",
    );
  };

  return (
    <Paper withBorder p="md">
      <Stack gap="sm">
        <Title order={2} size="h3">
          Разрешения
        </Title>
        {config.permissions.map((permission) => (
          <Group
            key={permission.id}
            justify="space-between"
            data-testid={`permission-item-${permission.id}`}
          >
            <Text>{describePermission(permission, config)}</Text>
            <Button
              variant="default"
              size="xs"
              data-testid={`permission-remove-${permission.id}`}
              onClick={() => onRevoke(permission.id)}
            >
              Отозвать
            </Button>
          </Group>
        ))}
        <Group align="flex-end">
          <NativeSelect
            label="Кому выдать"
            data-testid="permission-subject-select"
            value={subjectValue}
            onChange={(event) => setSubjectValue(event.currentTarget.value)}
            data={[
              { value: "", label: "Не выбрано" },
              ...config.users.map((user) => ({ value: `user:${user.id}`, label: user.name })),
              ...config.groups.map((group) => ({
                value: `group:${group.id}`,
                label: `Группа «${group.name}»`,
              })),
            ]}
          />
          <NativeSelect
            label="К какому сервису"
            data-testid="permission-service-select"
            value={serviceId}
            onChange={(event) => setServiceId(event.currentTarget.value)}
            data={[
              { value: "", label: "Не выбран" },
              ...config.services.map((service) => ({ value: service.id, label: service.name })),
            ]}
          />
          <input
            type="datetime-local"
            data-testid="permission-starts-at"
            value={validFrom}
            onChange={(event) => setValidFrom(event.currentTarget.value)}
            aria-label="Начало"
          />
          <input
            type="datetime-local"
            data-testid="permission-expires-at"
            value={validTo}
            onChange={(event) => setValidTo(event.currentTarget.value)}
            aria-label="Окончание"
          />
          <Button
            data-testid="permission-add"
            disabled={!subject || !serviceId || !validationOk}
            onClick={grant}
          >
            Выдать
          </Button>
        </Group>
        {message && <Text data-testid="permission-message">{message}</Text>}
      </Stack>
    </Paper>
  );
};
