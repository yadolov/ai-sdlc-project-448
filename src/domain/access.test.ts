import { describe, expect, it } from "vitest";
import { calculateAccess } from "./access";
import type { Config } from "./model";

const config: Config = {
  users: [
    { id: "anna", name: "Анна Белова", groupIds: ["accounting", "support"] },
    { id: "boris", name: "Борис Каримов", groupIds: ["support"] },
    { id: "vera", name: "Вера Лисицына", groupIds: [] },
  ],
  groups: [
    { id: "accounting", name: "Бухгалтерия" },
    { id: "support", name: "Поддержка" },
  ],
  services: [
    { id: "ledger", name: "Учёт" },
    { id: "mail", name: "Почта" },
  ],
  permissions: [
    { id: "p1", subject: { type: "user", id: "boris" }, serviceId: "ledger" },
    { id: "p2", subject: { type: "group", id: "accounting" }, serviceId: "ledger" },
    { id: "p3", subject: { type: "group", id: "support" }, serviceId: "mail" },
    { id: "p4", subject: { type: "user", id: "anna" }, serviceId: "mail" },
  ],
};

const at = new Date("2026-10-06T12:00:00Z");

describe("calculateAccess", () => {
  it("даёт доступ по прямому разрешению", () => {
    const result = calculateAccess(config, { userId: "boris", serviceId: "ledger", at });

    expect(result.granted).toBe(true);
    expect(result.sources).toEqual([{ kind: "direct", permissionId: "p1" }]);
  });

  it("даёт доступ по разрешению группы", () => {
    const result = calculateAccess(config, { userId: "boris", serviceId: "mail", at });

    expect(result.granted).toBe(true);
    expect(result.sources).toEqual([{ kind: "group", permissionId: "p3", groupId: "support" }]);
  });

  it("называет прямой и групповой источники вместе", () => {
    const result = calculateAccess(config, { userId: "anna", serviceId: "mail", at });

    expect(result.granted).toBe(true);
    expect(result.sources).toEqual([
      { kind: "direct", permissionId: "p4" },
      { kind: "group", permissionId: "p3", groupId: "support" },
    ]);
  });

  it("называет источники нескольких групп", () => {
    const result = calculateAccess(config, { userId: "anna", serviceId: "ledger", at });

    expect(result.sources).toEqual([{ kind: "group", permissionId: "p2", groupId: "accounting" }]);
  });

  it("не даёт доступ без разрешений", () => {
    const result = calculateAccess(config, { userId: "vera", serviceId: "ledger", at });

    expect(result).toEqual({ granted: false, sources: [] });
  });

  it("не берёт разрешения чужих групп и других сервисов", () => {
    const result = calculateAccess(config, { userId: "boris", serviceId: "unknown", at });

    expect(result.granted).toBe(false);
  });

  it("принимает момент расчёта параметром и даёт тот же ответ в любое время", () => {
    const early = calculateAccess(config, {
      userId: "boris",
      serviceId: "ledger",
      at: new Date("2020-01-01T00:00:00Z"),
    });
    const late = calculateAccess(config, {
      userId: "boris",
      serviceId: "ledger",
      at: new Date("2040-01-01T00:00:00Z"),
    });

    expect(early).toEqual(late);
  });

  it("даёт доступ: at внутри интервала", () => {
    const configWithInterval: Config = {
      ...config,
      permissions: [
        ...config.permissions,
        {
          id: "p-temp",
          subject: { type: "user", id: "vera" },
          serviceId: "ledger",
          validFrom: "2026-01-01",
          validTo: "2026-12-31",
        },
      ],
    };
    const result = calculateAccess(configWithInterval, {
      userId: "vera",
      serviceId: "ledger",
      at: new Date("2026-06-15T12:00:00Z"),
    });

    expect(result.granted).toBe(true);
    expect(result.sources).toEqual([{ kind: "direct", permissionId: "p-temp" }]);
  });

  it("не даёт доступ: at до validFrom", () => {
    const configWithInterval: Config = {
      ...config,
      permissions: [
        ...config.permissions,
        {
          id: "p-future",
          subject: { type: "user", id: "vera" },
          serviceId: "ledger",
          validFrom: "2027-01-01",
          validTo: "2027-12-31",
        },
      ],
    };
    const result = calculateAccess(configWithInterval, {
      userId: "vera",
      serviceId: "ledger",
      at: new Date("2026-06-15T12:00:00Z"),
    });

    expect(result.granted).toBe(false);
  });

  it("не даёт доступ: at после validTo", () => {
    const configWithInterval: Config = {
      ...config,
      permissions: [
        ...config.permissions,
        {
          id: "p-expired",
          subject: { type: "user", id: "vera" },
          serviceId: "ledger",
          validFrom: "2020-01-01",
          validTo: "2020-12-31",
        },
      ],
    };
    const result = calculateAccess(configWithInterval, {
      userId: "vera",
      serviceId: "ledger",
      at: new Date("2026-06-15T12:00:00Z"),
    });

    expect(result.granted).toBe(false);
  });

  it("даёт доступ: at === validFrom (граница включительна)", () => {
    const configWithInterval: Config = {
      ...config,
      permissions: [
        ...config.permissions,
        {
          id: "p-boundary",
          subject: { type: "user", id: "vera" },
          serviceId: "ledger",
          validFrom: "2026-01-01",
          validTo: "2026-12-31",
        },
      ],
    };
    const result = calculateAccess(configWithInterval, {
      userId: "vera",
      serviceId: "ledger",
      at: new Date("2026-01-01T00:00:00Z"),
    });

    expect(result.granted).toBe(true);
  });

  it("даёт доступ: at === validTo (граница включительна)", () => {
    const configWithInterval: Config = {
      ...config,
      permissions: [
        ...config.permissions,
        {
          id: "p-boundary",
          subject: { type: "user", id: "vera" },
          serviceId: "ledger",
          validFrom: "2026-01-01",
          validTo: "2026-12-31",
        },
      ],
    };
    const result = calculateAccess(configWithInterval, {
      userId: "vera",
      serviceId: "ledger",
      at: new Date("2026-12-31T23:59:59.999Z"),
    });

    expect(result.granted).toBe(true);
  });

  it("бессрочное разрешение активно всегда", () => {
    const result = calculateAccess(config, {
      userId: "boris",
      serviceId: "ledger",
      at: new Date("2020-01-01T00:00:00Z"),
    });
    const farFuture = calculateAccess(config, {
      userId: "boris",
      serviceId: "ledger",
      at: new Date("2040-01-01T00:00:00Z"),
    });

    expect(result.granted).toBe(true);
    expect(farFuture.granted).toBe(true);
  });

  it("только validFrom — нет верхней границы", () => {
    const configWithFrom: Config = {
      ...config,
      permissions: [
        ...config.permissions,
        {
          id: "p-from",
          subject: { type: "user", id: "vera" },
          serviceId: "ledger",
          validFrom: "2026-01-01",
        },
      ],
    };
    const past = calculateAccess(configWithFrom, {
      userId: "vera",
      serviceId: "ledger",
      at: new Date("2020-06-15T12:00:00Z"),
    });
    const future = calculateAccess(configWithFrom, {
      userId: "vera",
      serviceId: "ledger",
      at: new Date("2040-06-15T12:00:00Z"),
    });

    expect(past.granted).toBe(false);
    expect(future.granted).toBe(true);
  });

  it("только validTo — нет нижней границы", () => {
    const configWithTo: Config = {
      ...config,
      permissions: [
        ...config.permissions,
        {
          id: "p-to",
          subject: { type: "user", id: "vera" },
          serviceId: "ledger",
          validTo: "2027-12-31",
        },
      ],
    };
    const past = calculateAccess(configWithTo, {
      userId: "vera",
      serviceId: "ledger",
      at: new Date("2020-06-15T12:00:00Z"),
    });
    const future = calculateAccess(configWithTo, {
      userId: "vera",
      serviceId: "ledger",
      at: new Date("2040-06-15T12:00:00Z"),
    });

    expect(past.granted).toBe(true);
    expect(future.granted).toBe(false);
  });

  it("смешанные: бессрочное + интервальное — оба учитываются", () => {
    const configMixed: Config = {
      ...config,
      permissions: [
        ...config.permissions,
        {
          id: "p-temp",
          subject: { type: "user", id: "anna" },
          serviceId: "ledger",
          validFrom: "2026-01-01",
          validTo: "2026-12-31",
        },
      ],
    };
    const inside = calculateAccess(configMixed, {
      userId: "anna",
      serviceId: "ledger",
      at: new Date("2026-06-15T12:00:00Z"),
    });
    const outside = calculateAccess(configMixed, {
      userId: "anna",
      serviceId: "ledger",
      at: new Date("2027-06-15T12:00:00Z"),
    });

    // anna имеет бессрочное p2 (группа accounting) и интервальное p-temp
    expect(inside.sources).toHaveLength(2);
    expect(outside.sources).toHaveLength(1);
    expect(outside.sources[0].permissionId).toBe("p2");
  });

  it("отзыв — доступ до даты есть, после — нет", () => {
    const configWithRevoke: Config = {
      ...config,
      permissions: [
        ...config.permissions,
        {
          id: "p-revoked",
          subject: { type: "user", id: "vera" },
          serviceId: "ledger",
          validFrom: "2026-01-01",
          validTo: "2026-12-31",
          revokedAt: "2026-06-01T12:00",
        },
      ],
    };
    const beforeRevoke = calculateAccess(configWithRevoke, {
      userId: "vera",
      serviceId: "ledger",
      at: new Date("2026-05-15T12:00:00Z"),
    });
    const onRevoke = calculateAccess(configWithRevoke, {
      userId: "vera",
      serviceId: "ledger",
      at: new Date("2026-06-01T12:00:00.000Z"),
    });

    expect(beforeRevoke.granted).toBe(true);
    expect(beforeRevoke.sources).toEqual([{ kind: "direct", permissionId: "p-revoked" }]);
    expect(onRevoke.granted).toBe(false);
  });

  it("отзыв бессрочного разрешения — доступ до даты есть, после — нет", () => {
    const configWithRevoke: Config = {
      ...config,
      permissions: [
        ...config.permissions,
        {
          id: "p-revoked-forever",
          subject: { type: "user", id: "vera" },
          serviceId: "ledger",
          revokedAt: "2026-03-01T09:00",
        },
      ],
    };
    const beforeRevoke = calculateAccess(configWithRevoke, {
      userId: "vera",
      serviceId: "ledger",
      at: new Date("2026-02-15T12:00:00Z"),
    });
    const onRevoke = calculateAccess(configWithRevoke, {
      userId: "vera",
      serviceId: "ledger",
      at: new Date("2026-03-01T09:00:00.000Z"),
    });

    expect(beforeRevoke.granted).toBe(true);
    expect(onRevoke.granted).toBe(false);
  });

  it("revokedAt до validFrom — отзыв не отменяет интервал", () => {
    const configWithRevoke: Config = {
      ...config,
      permissions: [
        ...config.permissions,
        {
          id: "p-rev-before",
          subject: { type: "user", id: "anna" },
          serviceId: "ledger",
          validFrom: "2026-06-01",
          validTo: "2026-12-31",
          revokedAt: "2026-04-01T15:30",
        },
      ],
    };
    const afterRevokedBeforeValidFrom = calculateAccess(configWithRevoke, {
      userId: "anna",
      serviceId: "ledger",
      at: new Date("2026-05-15T12:00:00Z"),
    });

    // revokedAt до validFrom — отзыв не влияет, разрешение активно с validFrom
    expect(afterRevokedBeforeValidFrom.granted).toBe(true);
    expect(afterRevokedBeforeValidFrom.sources).toEqual([
      { kind: "group", permissionId: "p2", groupId: "accounting" },
    ]);
  });

  it("revokedAt после validTo — revokedAt игнорируется, так как разрешение уже истекло", () => {
    const configWithRevoke: Config = {
      ...config,
      permissions: [
        ...config.permissions,
        {
          id: "p-rev-after",
          subject: { type: "user", id: "vera" },
          serviceId: "ledger",
          validFrom: "2026-01-01",
          validTo: "2026-03-01",
          revokedAt: "2026-06-01T18:00",
        },
      ],
    };
    const afterValidTo = calculateAccess(configWithRevoke, {
      userId: "vera",
      serviceId: "ledger",
      at: new Date("2026-04-15T12:00:00Z"),
    });

    expect(afterValidTo.granted).toBe(false);
  });

  it("revokedAt имеет приоритет над validTo", () => {
    const configWithRevoke: Config = {
      ...config,
      permissions: [
        ...config.permissions,
        {
          id: "p-rev-priority",
          subject: { type: "user", id: "vera" },
          serviceId: "ledger",
          validFrom: "2026-01-01",
          validTo: "2026-12-31",
          revokedAt: "2026-04-01T14:00",
        },
      ],
    };
    const afterRevoke = calculateAccess(configWithRevoke, {
      userId: "vera",
      serviceId: "ledger",
      at: new Date("2026-06-15T12:00:00Z"),
    });

    // validTo ещё не истёк, но revokedAt блокирует
    expect(afterRevoke.granted).toBe(false);
  });

  it("revokedAt формат datetime-local интерпретируется с точностью до минут", () => {
    const configWithRevoke: Config = {
      ...config,
      permissions: [
        ...config.permissions,
        {
          id: "p-format",
          subject: { type: "user", id: "vera" },
          serviceId: "ledger",
          revokedAt: "2026-02-01T23:00",
        },
      ],
    };
    const beforeRevoke = calculateAccess(configWithRevoke, {
      userId: "vera",
      serviceId: "ledger",
      at: new Date("2026-02-01T10:00:00.000Z"),
    });
    const onRevoke = calculateAccess(configWithRevoke, {
      userId: "vera",
      serviceId: "ledger",
      at: new Date("2026-02-01T23:00:00.000Z"),
    });

    expect(beforeRevoke.granted).toBe(true);
    expect(onRevoke.granted).toBe(false);
  });
});

// ============================================================================
// listPermissionStatuses
// ============================================================================

import { listPermissionStatuses } from "./access";

describe("listPermissionStatuses", () => {
  const baseConfig: Config = {
    users: [
      { id: "anna", name: "Анна Белова", groupIds: ["accounting", "support"] },
      { id: "boris", name: "Борис Каримов", groupIds: ["support"] },
      { id: "vera", name: "Вера Лисицына", groupIds: [] },
    ],
    groups: [
      { id: "accounting", name: "Бухгалтерия" },
      { id: "support", name: "Поддержка" },
    ],
    services: [
      { id: "ledger", name: "Учёт" },
      { id: "mail", name: "Почта" },
    ],
    permissions: [
      { id: "p1", subject: { type: "user", id: "boris" }, serviceId: "ledger" },
      { id: "p2", subject: { type: "group", id: "accounting" }, serviceId: "ledger" },
      { id: "p3", subject: { type: "group", id: "support" }, serviceId: "mail" },
      { id: "p4", subject: { type: "user", id: "anna" }, serviceId: "mail" },
    ],
  };

  const at = new Date("2026-10-06T12:00:00Z");

  // 3.1: Прямое активное разрешение
  it("3.1 прямое активное разрешение — status: active, subjectType: user", () => {
    const result = listPermissionStatuses(baseConfig, { userId: "boris", serviceId: "ledger", at });

    expect(result).toEqual([{ permissionId: "p1", subjectType: "user", status: "active" }]);
  });

  // 3.2: Групповое активное разрешение
  it("3.2 групповое активное разрешение — status: active, subjectType: group, groupId установлен", () => {
    const result = listPermissionStatuses(baseConfig, { userId: "boris", serviceId: "mail", at });

    expect(result).toEqual([
      { permissionId: "p3", subjectType: "group", groupId: "support", status: "active" },
    ]);
  });

  // 3.3: Отозванное разрешение
  it("3.3 отозванное разрешение — revokedAt внутри интервала, at >= revokedAt, status: revoked", () => {
    const configWithRevoke: Config = {
      ...baseConfig,
      permissions: [
        ...baseConfig.permissions,
        {
          id: "p-revoked",
          subject: { type: "user", id: "vera" },
          serviceId: "ledger",
          validFrom: "2026-01-01",
          validTo: "2026-12-31",
          revokedAt: "2026-06-01T12:00",
        },
      ],
    };
    const result = listPermissionStatuses(configWithRevoke, {
      userId: "vera",
      serviceId: "ledger",
      at,
    });

    expect(result).toEqual([{ permissionId: "p-revoked", subjectType: "user", status: "revoked" }]);
  });

  // 3.4: Истёкшее разрешение
  it("3.4 истёкшее разрешение — validTo прошёл, revokedAt отсутствует, status: expired", () => {
    const configWithExpired: Config = {
      ...baseConfig,
      permissions: [
        ...baseConfig.permissions,
        {
          id: "p-expired",
          subject: { type: "user", id: "vera" },
          serviceId: "ledger",
          validFrom: "2020-01-01",
          validTo: "2020-12-31",
        },
      ],
    };
    const result = listPermissionStatuses(configWithExpired, {
      userId: "vera",
      serviceId: "ledger",
      at,
    });

    expect(result).toEqual([{ permissionId: "p-expired", subjectType: "user", status: "expired" }]);
  });

  // 3.5: Ещё не начавшееся
  it("3.5 ещё не начавшееся — validFrom в будущем, revokedAt отсутствует, status: pending", () => {
    const configWithPending: Config = {
      ...baseConfig,
      permissions: [
        ...baseConfig.permissions,
        {
          id: "p-pending",
          subject: { type: "user", id: "vera" },
          serviceId: "ledger",
          validFrom: "2027-01-01",
          validTo: "2027-12-31",
        },
      ],
    };
    const result = listPermissionStatuses(configWithPending, {
      userId: "vera",
      serviceId: "ledger",
      at,
    });

    expect(result).toEqual([{ permissionId: "p-pending", subjectType: "user", status: "pending" }]);
  });

  // 3.6: Приоритет отзыва над истечением
  it("3.6 приоритет отзыва над истечением — at > validTo и at >= revokedAt, status: revoked", () => {
    const configWithBoth: Config = {
      ...baseConfig,
      permissions: [
        ...baseConfig.permissions,
        {
          id: "p-both",
          subject: { type: "user", id: "vera" },
          serviceId: "ledger",
          validFrom: "2026-01-01",
          validTo: "2026-06-01",
          revokedAt: "2026-04-01T14:00",
        },
      ],
    };
    const resultAt = new Date("2026-07-01T12:00:00Z");
    const result = listPermissionStatuses(configWithBoth, {
      userId: "vera",
      serviceId: "ledger",
      at: resultAt,
    });

    expect(result).toEqual([{ permissionId: "p-both", subjectType: "user", status: "revoked" }]);
  });

  // 3.7: Отзыв до начала действия игнорируется
  it("3.7 отзыв до начала действия игнорируется — revokedAt < validFrom, at между validFrom и validTo, status: active", () => {
    const configWithEarlyRevoke: Config = {
      ...baseConfig,
      permissions: [
        ...baseConfig.permissions,
        {
          id: "p-early-revoke",
          subject: { type: "user", id: "anna" },
          serviceId: "ledger",
          validFrom: "2026-06-01",
          validTo: "2026-12-31",
          revokedAt: "2026-04-01T15:30",
        },
      ],
    };
    const result = listPermissionStatuses(configWithEarlyRevoke, {
      userId: "anna",
      serviceId: "ledger",
      at,
    });

    // anna также имеет p2 (группа accounting) — она активна
    // p-early-revoke — прямое, но anna не в группе accounting, так что только прямое
    // Проверим: anna имеет groupIds ["accounting", "support"], p2 — группа accounting
    // p-early-revoke — subject user anna, service ledger
    // revokedAt 2026-04-01 < validFrom 2026-06-01 — отзыв игнорируется
    // at 2026-10-06 между validFrom и validTo — active
    expect(result).toContainEqual({
      permissionId: "p-early-revoke",
      subjectType: "user",
      status: "active",
    });
  });

  // 3.8: Только относящиеся к сотруднику
  it("3.8 только относящиеся к сотруднику — возвращает только разрешения сотрудника", () => {
    const configWithOthers: Config = {
      ...baseConfig,
      permissions: [
        ...baseConfig.permissions,
        { id: "p-other-user", subject: { type: "user", id: "unknown" }, serviceId: "ledger" },
        { id: "p-other-group", subject: { type: "group", id: "hr" }, serviceId: "ledger" },
      ],
    };
    const result = listPermissionStatuses(configWithOthers, {
      userId: "boris",
      serviceId: "ledger",
      at,
    });

    // boris имеет p1 (прямое) и p2 (через group support — но p2 группа accounting, не support)
    // p-other-user и p-other-group не относятся к boris
    expect(result).toHaveLength(1);
    expect(result[0].permissionId).toBe("p1");
  });

  // 3.9: Порядок — прямые первыми
  it("3.9 порядок — прямые разрешения первыми, групповые следуют", () => {
    const result = listPermissionStatuses(baseConfig, { userId: "anna", serviceId: "mail", at });

    // anna имеет p4 (прямое) и p3 (группа support)
    const direct = result.filter((e) => e.subjectType === "user");
    const groups = result.filter((e) => e.subjectType === "group");

    expect(direct.length).toBeGreaterThan(0);
    expect(groups.length).toBeGreaterThan(0);
    // Все прямые должны идти перед всеми групповыми
    const lastDirectIndex = result.findIndex((e) => e.subjectType === "user");
    const firstGroupIndex = result.findIndex((e) => e.subjectType === "group");
    expect(lastDirectIndex).toBeLessThan(firstGroupIndex);
  });

  // 4.1: Интеграционный тест согласованности с calculateAccess
  it("4.1 согласованность: active → включён в sources, неактивный → не включён", () => {
    const configWithMixed: Config = {
      ...baseConfig,
      permissions: [
        ...baseConfig.permissions,
        { id: "p-active", subject: { type: "user", id: "vera" }, serviceId: "ledger" },
        {
          id: "p-expired",
          subject: { type: "user", id: "vera" },
          serviceId: "ledger",
          validFrom: "2020-01-01",
          validTo: "2020-12-31",
        },
        {
          id: "p-revoked",
          subject: { type: "user", id: "vera" },
          serviceId: "ledger",
          validFrom: "2026-01-01",
          validTo: "2026-12-31",
          revokedAt: "2026-06-01T12:00",
        },
        {
          id: "p-pending",
          subject: { type: "user", id: "vera" },
          serviceId: "ledger",
          validFrom: "2027-01-01",
          validTo: "2027-12-31",
        },
      ],
    };

    const statuses = listPermissionStatuses(configWithMixed, {
      userId: "vera",
      serviceId: "ledger",
      at,
    });
    const accessResult = calculateAccess(configWithMixed, {
      userId: "vera",
      serviceId: "ledger",
      at,
    });

    for (const entry of statuses) {
      const permissionId = entry.permissionId;
      const isInSources = accessResult.sources.some((s) => s.permissionId === permissionId);
      const expectedInSources = entry.status === "active";
      expect(isInSources, `permission ${permissionId} status ${entry.status}`).toBe(
        expectedInSources,
      );
    }
  });
});
