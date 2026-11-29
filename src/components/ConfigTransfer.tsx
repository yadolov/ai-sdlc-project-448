import { Alert, Button, Group, List, Paper, Stack, Text, Title } from "@mantine/core";
import { useState } from "react";
import type { Config, DiffResult } from "../app";
import type { ImportResult } from "../app";

type Props = {
  exportJson: () => string;
  onImport: (text: string) => ImportResult;
  pendingConfig: Config | null;
  onConfirm: () => void;
  onCancel: () => void;
  diff: DiffResult;
};

export const ConfigTransfer = ({
  exportJson,
  onImport,
  pendingConfig,
  onConfirm,
  onCancel,
  diff,
}: Props) => {
  const [errors, setErrors] = useState<string[]>([]);
  const [imported, setImported] = useState(false);
  const [confirmed, setConfirmed] = useState(false);

  const handleFile = async (file: File | undefined) => {
    if (!file) {
      return;
    }
    const result = onImport(await file.text());
    setImported(result.ok);
    setErrors(result.ok ? [] : result.errors);
  };

  const handleConfirm = () => {
    setConfirmed(true);
    onConfirm();
  };

  const handleCancel = () => {
    setConfirmed(false);
    onCancel();
  };

  return (
    <Paper withBorder p="md">
      <Stack gap="sm">
        <Title order={2} size="h3">
          Конфигурация
        </Title>
        <Group>
          <Button
            component="a"
            variant="default"
            data-testid="export-link"
            download="access-policy-config.json"
            href={`data:application/json;charset=utf-8,${encodeURIComponent(exportJson())}`}
          >
            Экспортировать
          </Button>
          <input
            type="file"
            accept=".json,application/json"
            aria-label="Импортировать конфигурацию"
            data-testid="import-input"
            onChange={(event) => {
              void handleFile(event.currentTarget.files?.[0]);
              event.currentTarget.value = "";
            }}
          />
        </Group>
        {imported && !pendingConfig && confirmed && (
          <Text data-testid="import-status">Конфигурация заменена</Text>
        )}
        {errors.length > 0 && (
          <Alert
            color="red"
            title="Файл не принят, конфигурация осталась прежней"
            data-testid="import-error"
          >
            <List>
              {errors.map((error) => (
                <List.Item key={error}>{error}</List.Item>
              ))}
            </List>
          </Alert>
        )}
        {pendingConfig && (
          <Paper data-testid="import-preview" withBorder p="md">
            <Stack gap="sm">
              <Title order={3}>Предпросмотр изменений</Title>
              {diff.added.length === 0 &&
                diff.removed.length === 0 &&
                diff.changed.length === 0 &&
                diff.kept.length === 0 && (
                  <Text data-testid="import-preview-empty">Изменений нет</Text>
                )}
              {diff.added.map((id) => (
                <Text key={id} data-testid={`import-preview-added-${id}`}>
                  Добавлено: {id}
                </Text>
              ))}
              {diff.removed.map((id) => (
                <Text key={id} data-testid={`import-preview-removed-${id}`}>
                  Удалено: {id}
                </Text>
              ))}
              {diff.changed.map((id) => (
                <Text key={id} data-testid={`import-preview-changed-${id}`}>
                  Изменено: {id}
                </Text>
              ))}
              {diff.kept.map((id) => (
                <Text key={id} data-testid={`import-preview-kept-${id}`}>
                  Сохранён отзыв: {id}
                </Text>
              ))}
              <Group>
                <Button data-testid="import-confirm" onClick={handleConfirm}>
                  Подтвердить
                </Button>
                <Button data-testid="import-cancel" variant="default" onClick={handleCancel}>
                  Отмена
                </Button>
              </Group>
            </Stack>
          </Paper>
        )}
      </Stack>
    </Paper>
  );
};
