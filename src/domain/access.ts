import type { Config } from "./model";

export type AccessQuery = {
  userId: string;
  serviceId: string;
  /** Момент расчёта. Модуль не читает часы, время приходит от вызывающего. */
  at: Date;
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

  const active = forService.filter((permission) => {
    const atDate = query.at;

    // Отзыв имеет абсолютный приоритет: если дата расчёта >= revokedAt, разрешение не учитывается.
    // revokedAt действует только после validFrom (отзыв не может отменить начало действия).
    if (permission.revokedAt) {
      const revokedDate = new Date(
        permission.revokedAt.includes("T")
          ? permission.revokedAt
          : `${permission.revokedAt}T00:00:00.000Z`,
      );
      const from = permission.validFrom ? new Date(`${permission.validFrom}T00:00:00.000Z`) : null;
      // revokedAt считается после начала действия разрешения
      if (from && revokedDate < from) {
        // Отзыв до начала действия — не влияет
      } else if (atDate >= revokedDate) {
        return false;
      }
    }

    if (!permission.validFrom && !permission.validTo) return true;
    const from = permission.validFrom
      ? new Date(
          `${permission.validFrom.includes("T") ? permission.validFrom : permission.validFrom + "T00:00:00.000Z"}`,
        )
      : null;
    const to = permission.validTo
      ? new Date(
          `${permission.validTo.includes("T") ? permission.validTo : permission.validTo + "T23:59:59.999Z"}`,
        )
      : null;
    if (from && atDate < from) return false;
    if (to && atDate > to) return false;
    return true;
  });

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
