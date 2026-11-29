import { describe, expect, it } from "vitest";
import { calculateAccess } from "../domain/access";
import { addPermission, removePermission, revokePermissionWithDate } from "./permissions";
import { seedConfig } from "./seed";

const accessOf = (config: typeof seedConfig, userId: string, serviceId: string) =>
  calculateAccess(config, { userId, serviceId, at: new Date("2026-01-01T00:00:00Z") });

describe("добавление разрешения", () => {
  it("добавляет постоянное разрешение пользователю и не трогает остальные", () => {
    const next = addPermission(seedConfig, { type: "user", id: "vera" }, "ledger");

    expect(next.permissions).toHaveLength(seedConfig.permissions.length + 1);
    expect(next.permissions.slice(0, seedConfig.permissions.length)).toEqual(
      seedConfig.permissions,
    );
    expect(accessOf(next, "vera", "ledger").granted).toBe(true);
  });

  it("добавляет разрешение группе, и доступ получают её участники", () => {
    const next = addPermission(seedConfig, { type: "group", id: "support" }, "ledger");

    expect(accessOf(next, "boris", "ledger").granted).toBe(true);
    expect(accessOf(next, "vera", "ledger").granted).toBe(false);
  });

  it("не создаёт дубль уже выданного разрешения", () => {
    const next = addPermission(seedConfig, { type: "user", id: "anna" }, "ledger");

    expect(next).toEqual(seedConfig);
  });

  it("не мутирует исходную конфигурацию и выдаёт уникальные идентификаторы", () => {
    const before = structuredClone(seedConfig);
    const first = addPermission(seedConfig, { type: "user", id: "vera" }, "ledger");
    const second = addPermission(first, { type: "user", id: "vera" }, "mail");

    expect(seedConfig).toEqual(before);
    const ids = second.permissions.map((permission) => permission.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it("добавляет разрешение с обоими интервалами", () => {
    const next = addPermission(
      seedConfig,
      { type: "user", id: "vera" },
      "ledger",
      "2026-01-01",
      "2026-12-31",
    );

    const newPermission = next.permissions[next.permissions.length - 1];
    expect(newPermission.validFrom).toBe("2026-01-01");
    expect(newPermission.validTo).toBe("2026-12-31");
    expect(accessOf(next, "vera", "ledger").granted).toBe(true);
  });

  it("добавляет разрешение с только validFrom", () => {
    const next = addPermission(seedConfig, { type: "user", id: "vera" }, "ledger", "2026-06-01");

    const newPermission = next.permissions[next.permissions.length - 1];
    expect(newPermission.validFrom).toBe("2026-06-01");
    expect(newPermission.validTo).toBeUndefined();
  });

  it("добавляет разрешение без интервалов (как раньше)", () => {
    const next = addPermission(seedConfig, { type: "user", id: "vera" }, "ledger");

    const newPermission = next.permissions[next.permissions.length - 1];
    expect(newPermission.validFrom).toBeUndefined();
    expect(newPermission.validTo).toBeUndefined();
  });

  it("интервалы сохраняются и влияют на accessOf", () => {
    const next = addPermission(
      seedConfig,
      { type: "user", id: "vera" },
      "ledger",
      "2026-06-01",
      "2026-06-30",
    );

    const inside = calculateAccess(next, {
      userId: "vera",
      serviceId: "ledger",
      at: new Date("2026-06-15T12:00:00Z"),
    });
    const outside = calculateAccess(next, {
      userId: "vera",
      serviceId: "ledger",
      at: new Date("2026-07-15T12:00:00Z"),
    });

    expect(inside.granted).toBe(true);
    expect(outside.granted).toBe(false);
  });
});

describe("отзыв разрешения", () => {
  it("убирает только выбранное разрешение", () => {
    const next = removePermission(seedConfig, "p1");

    expect(next.permissions.map((permission) => permission.id)).toEqual(["p2", "p3", "p4", "p5"]);
  });

  it("сохраняет независимый источник доступа того же сотрудника", () => {
    const next = removePermission(seedConfig, "p1");
    const result = accessOf(next, "anna", "ledger");

    expect(result.granted).toBe(true);
    expect(result.sources).toEqual([{ kind: "group", permissionId: "p2", groupId: "accounting" }]);
  });

  it("закрывает доступ, когда источник был единственным", () => {
    const next = removePermission(seedConfig, "p3");

    expect(accessOf(next, "boris", "repository").granted).toBe(false);
  });

  it("не меняет конфигурацию при неизвестном идентификаторе", () => {
    expect(removePermission(seedConfig, "missing")).toEqual(seedConfig);
  });
});

describe("отзыв разрешения с датой", () => {
  it("помечает revokedAt на указанное разрешение", () => {
    const next = revokePermissionWithDate(seedConfig, "p1", "2026-03-01");

    const revoked = next.permissions.find((p) => p.id === "p1");
    expect(revoked?.revokedAt).toBe("2026-03-01");
  });

  it("не меняет другие разрешения", () => {
    const next = revokePermissionWithDate(seedConfig, "p1", "2026-03-01");

    expect(next.permissions.find((p) => p.id === "p2")?.revokedAt).toBeUndefined();
    expect(next.permissions.find((p) => p.id === "p3")?.revokedAt).toBeUndefined();
    expect(next.permissions.length).toBe(seedConfig.permissions.length);
  });

  it("no-op на неизвестный ID", () => {
    const next = revokePermissionWithDate(seedConfig, "missing", "2026-03-01");

    expect(next).toEqual(seedConfig);
  });
});
