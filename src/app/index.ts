import { useMemo, useState } from "react";
import { calculateAccess } from "../domain/access";
import type { AccessResult } from "../domain/access";
import type { Config, Subject } from "../domain/model";
import type { DiffResult } from "./config-file";
import { computeDiff, exportConfig, parseConfigFile } from "./config-file";
import { addPermission, removePermission, revokePermissionWithDate } from "./permissions";
import { loadConfig, saveConfig } from "./storage";

export type {
  AccessResult,
  AccessSource,
  PermissionStatus,
  PermissionStatusEntry,
  PermissionStatusQuery,
} from "../domain/access";
export { listPermissionStatuses } from "../domain/access";
export type { Config, Group, Permission, Service, Subject, User } from "../domain/model";
export type { DiffResult } from "./config-file";

export type GrantResult = "granted" | "exists";
export type ImportResult = { ok: true; config: Config } | { ok: false; errors: string[] };

export type Simulator = {
  config: Config;
  pendingConfig: Config | null;
  diff: DiffResult;
  checkAccess: (userId: string, serviceId: string, at?: string) => AccessResult;
  grantPermission: (
    subject: Subject,
    serviceId: string,
    validFrom?: string,
    validTo?: string,
  ) => GrantResult;
  revokePermissionWithDate: (permissionId: string, revokedAt: string) => void;
  /** Удалить разрешение навсегда (без даты отзыва). */
  removePermission: (permissionId: string) => void;
  /** Текст файла экспорта для текущей конфигурации. */
  exportJson: () => string;
  /** Проверяет файл целиком. При ошибке конфигурация не меняется, при успехе сохраняется во временное состояние предпросмотра. */
  importJson: (text: string) => ImportResult;
  /** Применяет предпросмотр и очищает его. */
  confirmImport: () => void;
  /** Очищает предпросмотр без применения. */
  cancelImport: () => void;
};

// Слой приложения единственный отдаёт компонентам конфигурацию и результат расчёта и единственный
// обращается к хранилищу браузера. Момент расчёта берётся здесь, модуль расчёта часы не читает.
export const useSimulator = (): Simulator => {
  const [config, setConfig] = useState<Config>(() => loadConfig(window.localStorage));
  const [pendingConfig, setPendingConfig] = useState<Config | null>(null);

  const diff = useMemo(
    () =>
      pendingConfig
        ? computeDiff(config, pendingConfig)
        : { added: [], removed: [], changed: [], kept: [] },
    [config, pendingConfig],
  );

  const replace = (next: Config): void => {
    setConfig(next);
    saveConfig(window.localStorage, next);
  };

  const applyRevocations = (pending: Config, current: Config): Config => {
    const currentMap = new Map(current.permissions.map((p) => [p.id, p]));
    return {
      ...pending,
      permissions: pending.permissions.map((p) => {
        const currentPerm = currentMap.get(p.id);
        if (currentPerm?.revokedAt && !p.revokedAt) {
          return { ...p, revokedAt: currentPerm.revokedAt };
        }
        return p;
      }),
    };
  };

  return {
    config,
    pendingConfig,
    diff,
    checkAccess: (userId, serviceId, at) =>
      calculateAccess(config, {
        userId,
        serviceId,
        at: at ? new Date(at) : new Date(),
      }),
    grantPermission: (subject, serviceId, validFrom, validTo) => {
      const next = addPermission(config, subject, serviceId, validFrom, validTo);
      if (next === config) {
        return "exists";
      }
      replace(next);
      return "granted";
    },
    revokePermissionWithDate: (permissionId, revokedAt) =>
      replace(revokePermissionWithDate(config, permissionId, revokedAt)),
    removePermission: (permissionId) => replace(removePermission(config, permissionId)),
    exportJson: () => exportConfig(config),
    importJson: (text) => {
      const result = parseConfigFile(text);
      if (!result.ok) {
        return result;
      }
      setPendingConfig(result.config);
      return { ok: true, config: result.config };
    },
    confirmImport: () => {
      if (!pendingConfig) return;
      replace(applyRevocations(pendingConfig, config));
      setPendingConfig(null);
    },
    cancelImport: () => {
      setPendingConfig(null);
    },
  };
};
