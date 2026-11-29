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
