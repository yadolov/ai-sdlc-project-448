import type { Config, Permission } from "./model";

export type AccessQuery = {
  userId: string;
  serviceId: string;
  /** Момент расчёта. Модуль не читает часы, время приходит от вызывающего. */
  at: Date;
};

export type PermissionStatus = "active" | "revoked" | "expired" | "pending";

export type PermissionStatusEntry = {
  permissionId: string;
  subjectType: "user" | "group";
  status: PermissionStatus;
  groupId?: string;
};

export type PermissionStatusQuery = {
  userId: string;
  serviceId: string;
  /** Момент расчёта. Модуль не читает часы, время приходит от вызывающего. */
  at: Date;
};

const parseDate = (iso: string | undefined): Date | null => {
  if (!iso) return null;
  if (iso.includes("T")) {
    return new Date(iso);
  }
  return new Date(`${iso}T00:00:00.000Z`);
};

const parseEndDate = (iso: string | undefined): Date | null => {
  if (!iso) return null;
  if (iso.includes("T")) {
    return new Date(iso);
  }
  return new Date(`${iso}T23:59:59.999Z`);
};

const isPermissionActive = (permission: Permission, at: Date): boolean => {
  // Отзыв имеет абсолютный приоритет: если дата расчёта >= revokedAt, разрешение не учитывается.
  // revokedAt действует только после validFrom (отзыв не может отменить начало действия).
  if (permission.revokedAt) {
    const revokedDate = new Date(
      permission.revokedAt.includes("T")
        ? permission.revokedAt
        : `${permission.revokedAt}T00:00:00.000Z`,
    );
    const from = parseDate(permission.validFrom);
    // revokedAt считается после начала действия разрешения
    if (from && revokedDate < from) {
      // Отзыв до начала действия — не влияет
    } else if (at >= revokedDate) {
      return false;
    }
  }

  if (!permission.validFrom && !permission.validTo) return true;
  const from = parseDate(permission.validFrom);
  const to = parseEndDate(permission.validTo);
  if (from && at < from) return false;
  if (to && at > to) return false;
  return true;
};

const determineInactiveStatus = (permission: Permission, at: Date): PermissionStatus => {
  // Приоритет отзыва над истечением: если at >= revokedAt (и revokedAt >= validFrom или validFrom отсутствует), статус revoked
  if (permission.revokedAt) {
    const revokedDate = new Date(
      permission.revokedAt.includes("T")
        ? permission.revokedAt
        : `${permission.revokedAt}T00:00:00.000Z`,
    );
    const from = parseDate(permission.validFrom);
    // revokedAt действует только после validFrom
    if (from && revokedDate < from) {
      // Отзыв до начала действия — игнорируем, статус определяется интервалом
    } else if (at >= revokedDate) {
      return "revoked";
    }
  }

  // Проверка истечения
  if (permission.validTo) {
    const to = parseEndDate(permission.validTo);
    if (to && at > to) {
      return "expired";
    }
  }

  // Проверка ещё не начавшегося
  if (permission.validFrom) {
    const from = parseDate(permission.validFrom);
    if (from && at < from) {
      return "pending";
    }
  }

  // На случай, если neither validFrom nor validTo set, но isPermissionActive вернул false
  // (теоретически невозможно, но для полноты)
  return "expired";
};

export type AccessSource =
  | { kind: "direct"; permissionId: string }
  | { kind: "group"; permissionId: string; groupId: string };

export type AccessResult = { granted: boolean; sources: AccessSource[] };

export const calculateAccess = (config: Config, query: AccessQuery): AccessResult => {
  const user = config.users.find((candidate) => candidate.id === query.userId);
  const groupIds = user?.groupIds ?? [];
  const forService = config.permissions.filter(
    (permission) => permission.serviceId === query.serviceId,
  );

  const active = forService.filter((permission) => isPermissionActive(permission, query.at));

  const direct: AccessSource[] = active
    .filter(({ subject }) => subject.type === "user" && subject.id === query.userId)
    .map(({ id }) => ({ kind: "direct", permissionId: id }));
  const viaGroups: AccessSource[] = active
    .filter(({ subject }) => subject.type === "group" && groupIds.includes(subject.id))
    .map(({ id, subject }) => ({ kind: "group", permissionId: id, groupId: subject.id }));

  // Прямые источники идут первыми, групповые следуют в порядке разрешений.
  const sources = [...direct, ...viaGroups];

  return { granted: sources.length > 0, sources };
};

export const listPermissionStatuses = (
  config: Config,
  query: PermissionStatusQuery,
): PermissionStatusEntry[] => {
  const user = config.users.find((candidate) => candidate.id === query.userId);
  const groupIds = user?.groupIds ?? [];

  const forService = config.permissions.filter(
    (permission) => permission.serviceId === query.serviceId,
  );

  const entries: PermissionStatusEntry[] = [];

  for (const permission of forService) {
    const subject = permission.subject;

    // Определяем, относится ли разрешение к сотруднику
    if (subject.type === "user" && subject.id === query.userId) {
      // Прямое разрешение
      const status = isPermissionActive(permission, query.at)
        ? "active"
        : determineInactiveStatus(permission, query.at);
      entries.push({ permissionId: permission.id, subjectType: "user", status });
    } else if (subject.type === "group" && groupIds.includes(subject.id)) {
      // Групповое разрешение
      const status = isPermissionActive(permission, query.at)
        ? "active"
        : determineInactiveStatus(permission, query.at);
      entries.push({
        permissionId: permission.id,
        subjectType: "group",
        groupId: subject.id,
        status,
      });
    }
  }

  // Прямые разрешения идут первыми, групповые — следом
  const direct = entries.filter((e) => e.subjectType === "user");
  const viaGroups = entries.filter((e) => e.subjectType === "group");

  return [...direct, ...viaGroups];
};
