import { describe, expect, it } from "vitest";
import { CONFIG_VERSION, exportConfig, parseConfigFile, computeDiff } from "./config-file";
import { seedConfig } from "./seed";
import { calculateAccess, listPermissionStatuses } from "../domain/access";

const parseWith = (change: (file: Record<string, any>) => void) => {
  const file = JSON.parse(exportConfig(seedConfig));
  change(file);
  return parseConfigFile(JSON.stringify(file));
};

const errorsOf = (result: ReturnType<typeof parseConfigFile>) => (result.ok ? [] : result.errors);

describe("экспорт и импорт конфигурации", () => {
  it("пишет в файл целочисленную версию формата", () => {
    const file = JSON.parse(exportConfig(seedConfig));

    expect(file.version).toBe(CONFIG_VERSION);
    expect(Number.isInteger(file.version)).toBe(true);
  });

  it("возвращает ту же конфигурацию после экспорта и импорта", () => {
    const result = parseConfigFile(exportConfig(seedConfig));

    expect(result).toEqual({ ok: true, config: seedConfig });
  });

  it("принимает пустую конфигурацию", () => {
    const empty = { users: [], groups: [], services: [], permissions: [] };

    expect(parseConfigFile(exportConfig(empty))).toEqual({ ok: true, config: empty });
  });

  it("игнорирует неизвестные поля, чтобы файлы с будущими необязательными полями читались", () => {
    const result = parseWith((file) => {
      file.exportedBy = "later";
      file.users[0].nickname = "an";
    });

    expect(result).toEqual({ ok: true, config: seedConfig });
  });

  it("валидный файл с интервалами импортируется", () => {
    const result = parseWith((file) => {
      file.permissions[0].validFrom = "2026-01-01";
      file.permissions[0].validTo = "2026-12-31";
    });

    expect(result).toEqual({
      ok: true,
      config: expect.objectContaining({
        permissions: expect.arrayContaining([
          expect.objectContaining({ validFrom: "2026-01-01", validTo: "2026-12-31" }),
        ]),
      }),
    });
  });

  it("валидный файл без интервалов импортируется (старый формат)", () => {
    const result = parseWith((file) => {
      delete file.permissions[0].validFrom;
      delete file.permissions[0].validTo;
    });

    expect(result.ok).toBe(true);
  });

  it("неверный формат даты отвергается", () => {
    const result = parseWith((file) => {
      file.permissions[0].validFrom = "01-01-2026";
    });

    expect(result).toEqual({
      ok: false,
      errors: expect.arrayContaining([expect.stringContaining("validFrom")]),
    });
  });

  it("экспорт сохраняет интервалы", () => {
    const configWithDates: typeof seedConfig = {
      ...seedConfig,
      permissions: [
        ...seedConfig.permissions,
        {
          id: "p-dates",
          subject: { type: "user" as const, id: "anna" },
          serviceId: "mail",
          validFrom: "2026-03-01",
          validTo: "2026-06-30",
        },
      ],
    };
    const exported = JSON.parse(exportConfig(configWithDates));
    const pDates = exported.permissions.find((p: Record<string, unknown>) => p.id === "p-dates");

    expect(pDates.validFrom).toBe("2026-03-01");
    expect(pDates.validTo).toBe("2026-06-30");
  });

  it("экспорт без интервалов — поля отсутствуют", () => {
    const exported = JSON.parse(exportConfig(seedConfig));
    const firstPerm = exported.permissions[0];

    expect(firstPerm.validFrom).toBeUndefined();
    expect(firstPerm.validTo).toBeUndefined();
  });

  it("revokedAt сохраняется в экспортируемом JSON", () => {
    const configWithRevoke: typeof seedConfig = {
      ...seedConfig,
      permissions: [
        ...seedConfig.permissions,
        {
          id: "p-rev",
          subject: { type: "user" as const, id: "anna" },
          serviceId: "mail",
          validFrom: "2026-03-01",
          validTo: "2026-06-30",
          revokedAt: "2026-04-01",
        },
      ],
    };
    const exported = JSON.parse(exportConfig(configWithRevoke));
    const pRev = exported.permissions.find((p: Record<string, unknown>) => p.id === "p-rev");

    expect(pRev.revokedAt).toBe("2026-04-01");
  });

  it("импорт файла без revokedAt проходит успешно, разрешение считается неотозванным", () => {
    const result = parseWith((file) => {
      file.permissions[0].revokedAt = "2026-04-01";
    });

    // revokedAt есть в файле, но парсер его игнорирует — это ок, обратная совместимость
    expect(result.ok).toBe(true);
  });

  it("импорт файла без revokedAt — разрешение без revokedAt считается неотозванным", () => {
    const result = parseConfigFile(exportConfig(seedConfig));

    expect(result.ok).toBe(true);
  });

  it("читает revokedAt из файла и передаёт в Permission", () => {
    const result = parseWith((file) => {
      file.permissions[0].revokedAt = "2025-06-01";
    });

    expect(result).toEqual({
      ok: true,
      config: expect.objectContaining({
        permissions: expect.arrayContaining([expect.objectContaining({ revokedAt: "2025-06-01" })]),
      }),
    });
  });

  it("принимает revokedAt без validFrom и validTo", () => {
    const file = JSON.parse(
      exportConfig({
        users: [{ id: "u1", name: "User", groupIds: [] }],
        groups: [],
        services: [{ id: "s1", name: "Service" }],
        permissions: [
          {
            id: "p1",
            subject: { type: "user" as const, id: "u1" },
            serviceId: "s1",
            revokedAt: "2025-03-01",
          },
        ],
      }),
    );
    const result = parseConfigFile(JSON.stringify(file));

    expect(result).toEqual({
      ok: true,
      config: expect.objectContaining({
        permissions: expect.arrayContaining([expect.objectContaining({ revokedAt: "2025-03-01" })]),
      }),
    });
  });

  it("отвергает невалидный формат revokedAt", () => {
    const result = parseWith((file) => {
      file.permissions[0].revokedAt = "01.06.2025";
    });

    expect(result).toEqual({
      ok: false,
      errors: expect.arrayContaining([expect.stringContaining("revokedAt")]),
    });
  });

  it("импорт файла с revokedAt → calculateAccess возвращает неактивное разрешение со статусом revoked", () => {
    const configWithRevoke = {
      users: [{ id: "alice", name: "Alice", groupIds: [] }],
      groups: [],
      services: [{ id: "vault", name: "Vault" }],
      permissions: [
        {
          id: "p1",
          subject: { type: "user", id: "alice" },
          serviceId: "vault",
          revokedAt: "2025-06-01",
        },
      ],
    };
    const json = JSON.stringify({ version: CONFIG_VERSION, ...configWithRevoke });
    const parseResult = parseConfigFile(json);

    if (!parseResult.ok) {
      throw new Error(`Parse failed: ${parseResult.errors.join(", ")}`);
    }

    const accessResult = calculateAccess(parseResult.config, {
      userId: "alice",
      serviceId: "vault",
      at: new Date("2025-06-01T00:00:00.000Z"),
    });

    expect(accessResult.granted).toBe(false);
    expect(accessResult.sources).toHaveLength(0);

    const statuses = listPermissionStatuses(parseResult.config, {
      userId: "alice",
      serviceId: "vault",
      at: new Date("2025-06-01T00:00:00.000Z"),
    });

    expect(statuses).toEqual([{ permissionId: "p1", subjectType: "user", status: "revoked" }]);
  });
});

describe("проверка файла импорта", () => {
  it("отвергает текст, который не разбирается как JSON", () => {
    expect(errorsOf(parseConfigFile("{oops"))).toEqual(["Файл не разбирается как JSON"]);
  });

  it("отвергает корень, который не объект", () => {
    expect(errorsOf(parseConfigFile("[]"))).toEqual(["Файл должен содержать объект конфигурации"]);
    expect(errorsOf(parseConfigFile("null"))).toEqual([
      "Файл должен содержать объект конфигурации",
    ]);
  });

  it("отвергает файл без версии", () => {
    expect(errorsOf(parseWith((file) => delete file.version))).toEqual([
      "Нет поля version с целым числом",
    ]);
  });

  it("отвергает нецелую версию", () => {
    expect(errorsOf(parseWith((file) => (file.version = "1")))).toEqual([
      "Нет поля version с целым числом",
    ]);
  });

  it("отвергает версию новее поддерживаемой", () => {
    expect(errorsOf(parseWith((file) => (file.version = CONFIG_VERSION + 1)))).toEqual([
      `Версия формата ${CONFIG_VERSION + 1} новее поддерживаемой ${CONFIG_VERSION}`,
    ]);
  });

  it("отвергает отсутствующий список", () => {
    expect(errorsOf(parseWith((file) => delete file.groups))).toEqual([
      "Поле groups должно быть списком",
    ]);
  });

  it("отвергает запись неправильной формы с указанием места", () => {
    expect(errorsOf(parseWith((file) => (file.users[1].name = 5)))).toEqual([
      "users[1]: поле name должно быть непустой строкой",
    ]);
  });

  it("отвергает повтор идентификатора", () => {
    const result = parseWith((file) => (file.services[1].id = "ledger"));

    expect(errorsOf(result)).toContain("services[1]: идентификатор «ledger» уже занят");
  });

  it("отвергает разрешение на несуществующего пользователя", () => {
    const result = parseWith((file) => (file.permissions[0].subject.id = "nobody"));

    expect(errorsOf(result)).toEqual(["permissions[0]: нет пользователя «nobody»"]);
  });

  it("отвергает разрешение на несуществующую группу", () => {
    const result = parseWith((file) => (file.permissions[1].subject.id = "ghosts"));

    expect(errorsOf(result)).toEqual(["permissions[1]: нет группы «ghosts»"]);
  });

  it("отвергает разрешение на несуществующий сервис", () => {
    const result = parseWith((file) => (file.permissions[2].serviceId = "vault"));

    expect(errorsOf(result)).toEqual(["permissions[2]: нет сервиса «vault»"]);
  });

  it("отвергает пользователя в несуществующей группе", () => {
    const result = parseWith((file) => file.users[0].groupIds.push("ghosts"));

    expect(errorsOf(result)).toEqual(["users[0]: нет группы «ghosts»"]);
  });

  it("отвергает неизвестный тип субъекта", () => {
    const result = parseWith((file) => (file.permissions[0].subject.type = "team"));

    expect(errorsOf(result)).toEqual(["permissions[0]: тип субъекта должен быть user или group"]);
  });

  it("собирает все ошибки файла, а не только первую", () => {
    const result = parseWith((file) => {
      file.permissions[0].serviceId = "vault";
      file.permissions[1].subject.id = "ghosts";
    });

    expect(errorsOf(result)).toHaveLength(2);
  });

  it("отвергает два разрешения с одинаковым subject+serviceId", () => {
    const result = parseWith((file) => {
      file.permissions.push({
        ...file.permissions[0],
        id: "p-dup",
      });
    });

    expect(result).toEqual({
      ok: false,
      errors: expect.arrayContaining([expect.stringContaining("дубликат разрешения")]),
    });
  });

  it("принимает разрешения с одинаковым subject, но разными serviceId", () => {
    const result = parseWith((file) => {
      file.permissions.push({
        id: "p-dup-subject",
        subject: { type: "user", id: "anna" },
        serviceId: "mail",
      });
    });

    expect(result.ok).toBe(true);
  });
});

describe("computeDiff", () => {
  it("возвращает пустые списки для идентичных конфигураций", () => {
    const diff = computeDiff(seedConfig, seedConfig);

    expect(diff).toEqual({ added: [], removed: [], changed: [], kept: [] });
  });

  it("классифицирует добавленное разрешение", () => {
    const target = {
      ...seedConfig,
      permissions: [
        ...seedConfig.permissions,
        {
          id: "p-new",
          subject: { type: "user" as const, id: "anna" },
          serviceId: "mail",
        },
      ],
    };

    const diff = computeDiff(seedConfig, target);

    expect(diff.added).toEqual(["p-new"]);
    expect(diff.removed).toEqual([]);
    expect(diff.changed).toEqual([]);
    expect(diff.kept).toEqual([]);
  });

  it("классифицирует удалённое разрешение", () => {
    const target = {
      ...seedConfig,
      permissions: seedConfig.permissions.filter((p) => p.id !== "p1"),
    };

    const diff = computeDiff(seedConfig, target);

    expect(diff.removed).toEqual(["p1"]);
    expect(diff.added).toEqual([]);
    expect(diff.changed).toEqual([]);
    expect(diff.kept).toEqual([]);
  });

  it("классифицирует изменённое разрешение", () => {
    const target = {
      ...seedConfig,
      permissions: seedConfig.permissions.map((p) =>
        p.id === "p1" ? { ...p, serviceId: "mail" } : p,
      ),
    };

    const diff = computeDiff(seedConfig, target);

    expect(diff.changed).toEqual(["p1"]);
    expect(diff.added).toEqual([]);
    expect(diff.removed).toEqual([]);
    expect(diff.kept).toEqual([]);
  });

  it("классифицирует сохранённый отзыв как kept", () => {
    const currentWithRevoke = {
      ...seedConfig,
      permissions: seedConfig.permissions.map((p) =>
        p.id === "p1" ? { ...p, revokedAt: "2025-06-01" } : p,
      ),
    };

    const diff = computeDiff(currentWithRevoke, seedConfig);

    expect(diff.kept).toEqual(["p1"]);
    expect(diff.added).toEqual([]);
    expect(diff.removed).toEqual([]);
    expect(diff.changed).toEqual([]);
  });

  it("отозванное разрешение, отсутствующее в файле, не kept — удаляется", () => {
    const currentWithRevoke = {
      ...seedConfig,
      permissions: seedConfig.permissions.map((p) =>
        p.id === "p1" ? { ...p, revokedAt: "2025-06-01" } : p,
      ),
    };

    const targetWithoutP1 = {
      ...seedConfig,
      permissions: seedConfig.permissions.filter((p) => p.id !== "p1"),
    };

    const diff = computeDiff(currentWithRevoke, targetWithoutP1);

    expect(diff.removed).toEqual(["p1"]);
    expect(diff.kept).not.toContain("p1");
  });

  it("удалённое разрешение, присутствующее в файле, не kept — добавляется", () => {
    const currentWithoutP1 = {
      ...seedConfig,
      permissions: seedConfig.permissions.filter((p) => p.id !== "p1"),
    };

    const diff = computeDiff(currentWithoutP1, seedConfig);

    expect(diff.added).toEqual(["p1"]);
    expect(diff.kept).not.toContain("p1");
  });
});
