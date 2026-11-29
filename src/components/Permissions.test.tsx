import { MantineProvider } from "@mantine/core";
import { fireEvent, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import { exportConfig } from "../app/config-file";
import { seedConfig } from "../app/seed";
import { STORAGE_KEY } from "../app/storage";
import { App } from "./App";

const renderApp = () =>
  render(
    <MantineProvider>
      <App />
    </MantineProvider>,
  );

const pickAccess = async (user: string, service: string) => {
  const events = userEvent.setup();
  await events.selectOptions(screen.getByTestId("user-select"), user);
  await events.selectOptions(screen.getByTestId("service-select"), service);
};

const upload = async (text: string) => {
  const file = new File([text], "config.json", { type: "application/json" });
  await userEvent.setup().upload(screen.getByTestId("import-input"), file);
};

describe("редактирование разрешений", () => {
  it("показывает все разрешения конфигурации", () => {
    renderApp();

    expect(screen.getAllByTestId(/^permission-item-/)).toHaveLength(seedConfig.permissions.length);
    expect(screen.getByTestId("permission-item-p3")).toHaveTextContent("Борис Каримов");
    expect(screen.getByTestId("permission-item-p3")).toHaveTextContent("Репозиторий");
  });

  it("добавляет разрешение, и расчёт сразу его учитывает", async () => {
    renderApp();
    const events = userEvent.setup();
    await events.selectOptions(screen.getByTestId("permission-subject-select"), "Вера Лисицына");
    await events.selectOptions(screen.getByTestId("permission-service-select"), "Учёт");
    await events.click(screen.getByTestId("permission-add"));
    await pickAccess("Вера Лисицына", "Учёт");

    expect(screen.getByTestId("access-result")).toHaveTextContent("Доступ есть");
  });

  it("сообщает о повторной выдаче и не создаёт дубль", async () => {
    renderApp();
    const events = userEvent.setup();
    await events.selectOptions(screen.getByTestId("permission-subject-select"), "Анна Белова");
    await events.selectOptions(screen.getByTestId("permission-service-select"), "Учёт");
    await events.click(screen.getByTestId("permission-add"));

    expect(screen.getByTestId("permission-message")).toHaveTextContent("уже выдано");
    expect(screen.getAllByTestId(/^permission-item-/)).toHaveLength(seedConfig.permissions.length);
  });

  it("отзыв одного разрешения сохраняет независимый источник доступа", async () => {
    renderApp();
    await userEvent.setup().click(screen.getByTestId("permission-remove-p1"));
    await pickAccess("Анна Белова", "Учёт");

    expect(screen.queryByTestId("permission-item-p1")).not.toBeInTheDocument();
    expect(screen.getByTestId("access-result")).toHaveTextContent("Доступ есть");
    expect(screen.getByTestId("access-sources")).toHaveTextContent("Группа «Бухгалтерия»");
    expect(screen.getByTestId("access-sources")).not.toHaveTextContent("Прямое разрешение");
  });

  it("изменения переживают перезагрузку страницы", async () => {
    const first = renderApp();
    await userEvent.setup().click(screen.getByTestId("permission-remove-p3"));
    first.unmount();
    renderApp();

    expect(screen.queryByTestId("permission-item-p3")).not.toBeInTheDocument();
    expect(screen.getAllByTestId(/^permission-item-/)).toHaveLength(4);
  });

  it("форма показывает два date-picker'а", () => {
    renderApp();

    expect(screen.getByTestId("permission-starts-at")).toBeInTheDocument();
    expect(screen.getByTestId("permission-expires-at")).toBeInTheDocument();
  });

  it("валидация: нельзя выдать если validFrom > validTo", async () => {
    renderApp();
    const events = userEvent.setup();
    await events.selectOptions(screen.getByTestId("permission-subject-select"), "Вера Лисицына");
    await events.selectOptions(screen.getByTestId("permission-service-select"), "Учёт");
    await events.type(screen.getByTestId("permission-starts-at"), "2026-12-31T23:59");
    await events.type(screen.getByTestId("permission-expires-at"), "2026-01-01T00:00");

    expect(screen.getByTestId("permission-add")).toBeDisabled();
  });

  it("выданное разрешение с интервалом отображает срок в списке", async () => {
    renderApp();
    const events = userEvent.setup();
    await events.selectOptions(screen.getByTestId("permission-subject-select"), "Вера Лисицына");
    await events.selectOptions(screen.getByTestId("permission-service-select"), "Учёт");
    await events.type(screen.getByTestId("permission-starts-at"), "2026-06-01T00:00");
    await events.type(screen.getByTestId("permission-expires-at"), "2026-12-31T23:59");
    await events.click(screen.getByTestId("permission-add"));

    const item = screen.getByTestId("permission-item-p6");
    expect(item).toHaveTextContent("01.06.2026");
    expect(item).toHaveTextContent("31.12.2026");
  });

  it("выданное разрешение без интервалов не показывает срок", async () => {
    renderApp();
    const events = userEvent.setup();
    await events.selectOptions(screen.getByTestId("permission-subject-select"), "Вера Лисицына");
    await events.selectOptions(screen.getByTestId("permission-service-select"), "Учёт");
    await events.click(screen.getByTestId("permission-add"));

    const item = screen.getByTestId("permission-item-p6");
    expect(item).not.toHaveTextContent("06.06.2026");
  });

  it("выдача временного разрешения рядом с постоянным не сообщает «уже выдано»", async () => {
    renderApp();
    const events = userEvent.setup();
    const initialCount = seedConfig.permissions.length;

    // Сначала выдаём постоянное разрешение (без интервалов).
    await events.selectOptions(screen.getByTestId("permission-subject-select"), "Вера Лисицына");
    await events.selectOptions(screen.getByTestId("permission-service-select"), "Учёт");
    await events.click(screen.getByTestId("permission-add"));

    expect(screen.getByTestId("permission-message")).toHaveTextContent("Разрешение выдано");
    expect(screen.getAllByTestId(/^permission-item-/)).toHaveLength(initialCount + 1);

    // Теперь выдаём временное разрешение на тот же сервис тому же сотруднику.
    await events.selectOptions(screen.getByTestId("permission-subject-select"), "Вера Лисицына");
    await events.selectOptions(screen.getByTestId("permission-service-select"), "Учёт");
    await events.type(screen.getByTestId("permission-starts-at"), "2026-06-01T00:00");
    await events.type(screen.getByTestId("permission-expires-at"), "2026-12-31T23:59");
    await events.click(screen.getByTestId("permission-add"));

    expect(screen.getByTestId("permission-message")).toHaveTextContent("Разрешение выдано");
    expect(screen.getAllByTestId(/^permission-item-/)).toHaveLength(initialCount + 2);
  });

  it("кнопка permission-revoke-<id> есть для разрешения с интервалом", async () => {
    renderApp();
    const events = userEvent.setup();

    // Выдаём разрешение с интервалом
    await events.selectOptions(screen.getByTestId("permission-subject-select"), "Вера Лисицына");
    await events.selectOptions(screen.getByTestId("permission-service-select"), "Учёт");
    await events.type(screen.getByTestId("permission-starts-at"), "2026-06-01T00:00");
    await events.type(screen.getByTestId("permission-expires-at"), "2026-12-31T23:59");
    await events.click(screen.getByTestId("permission-add"));

    // Кнопка отзыва присутствует
    expect(screen.getByTestId("permission-revoke-p6")).toBeInTheDocument();
  });

  it("кнопка permission-revoke-<id> отсутствует для бессрочного разрешения", () => {
    renderApp();

    // p1 — бессрочное разрешение, кнопки отзыва нет
    expect(screen.queryByTestId("permission-revoke-p1")).not.toBeInTheDocument();
  });

  it("кнопка permission-revoke-<id> отсутствует для отозванного разрешения", async () => {
    renderApp();
    const events = userEvent.setup();

    // Выдаём разрешение с интервалом
    await events.selectOptions(screen.getByTestId("permission-subject-select"), "Вера Лисицына");
    await events.selectOptions(screen.getByTestId("permission-service-select"), "Учёт");
    await events.type(screen.getByTestId("permission-starts-at"), "2026-06-01T00:00");
    await events.type(screen.getByTestId("permission-expires-at"), "2026-12-31T23:59");
    await events.click(screen.getByTestId("permission-add"));

    // Отозываем его
    await events.type(screen.getByTestId("permission-revoked-at"), "2026-07-01T10:30");
    await events.click(screen.getByTestId("permission-revoke-p6"));

    // Кнопка отзыва исчезает
    expect(screen.queryByTestId("permission-revoke-p6")).not.toBeInTheDocument();
  });

  it("сообщение permission-message говорит «Разрешение отозвано» после нажатия кнопки отзыва", async () => {
    renderApp();
    const events = userEvent.setup();

    // Выдаём разрешение с интервалом
    await events.selectOptions(screen.getByTestId("permission-subject-select"), "Вера Лисицына");
    await events.selectOptions(screen.getByTestId("permission-service-select"), "Учёт");
    await events.type(screen.getByTestId("permission-starts-at"), "2026-06-01T00:00");
    await events.type(screen.getByTestId("permission-expires-at"), "2026-12-31T23:59");
    await events.click(screen.getByTestId("permission-add"));

    // Отозываем без указания даты — используется evaluation-time
    await events.click(screen.getByTestId("permission-revoke-p6"));

    expect(screen.getByTestId("permission-message")).toHaveTextContent("Разрешение отозвано");
  });

  it("пустое поле permission-revoked-at использует evaluation-time как момент отзыва", async () => {
    renderApp();
    const events = userEvent.setup();

    // Устанавливаем evaluation-time в будущее
    const evalInput = screen.getByTestId("evaluation-time") as HTMLInputElement;
    fireEvent.change(evalInput, { target: { value: "2026-08-15T14:00" } });

    // Выдаём разрешение с интервалом
    await events.selectOptions(screen.getByTestId("permission-subject-select"), "Вера Лисицына");
    await events.selectOptions(screen.getByTestId("permission-service-select"), "Учёт");
    await events.type(screen.getByTestId("permission-starts-at"), "2026-06-01T00:00");
    await events.type(screen.getByTestId("permission-expires-at"), "2026-12-31T23:59");
    await events.click(screen.getByTestId("permission-add"));

    // Отозываем без указания даты — должно подставиться evaluation-time
    await events.click(screen.getByTestId("permission-revoke-p6"));

    // Разрешение помечено revokedAt = evaluation-time
    const revokedItem = screen.getByTestId("permission-item-p6");
    expect(revokedItem).toHaveTextContent("Отозван: 15.08.2026 14:00");
  });
});

describe("импорт конфигурации", () => {
  const imported = {
    ...seedConfig,
    permissions: [seedConfig.permissions[4]],
  };

  it("заменяет конфигурацию целиком и сохраняет её в браузере", async () => {
    const user = userEvent.setup();
    renderApp();
    await upload(exportConfig(imported));

    // Сначала показывается предпросмотр
    expect(screen.getByTestId("import-preview")).toBeInTheDocument();

    // Подтверждаем импорт
    await user.click(screen.getByTestId("import-confirm"));
    await screen.findByTestId("import-status");

    const items = screen.getAllByTestId(/^permission-item-/);
    expect(items).toHaveLength(1);
    expect(within(items[0]).getByText(/Поддержка/)).toBeInTheDocument();
    expect(localStorage.getItem(STORAGE_KEY)).toBe(exportConfig(imported));
  });

  it("отвергает некорректный файл, показывает причину и не меняет конфигурацию", async () => {
    renderApp();
    const broken = JSON.parse(exportConfig(seedConfig));
    broken.permissions[0].serviceId = "vault";
    await upload(JSON.stringify(broken));

    expect(await screen.findByTestId("import-error")).toHaveTextContent(
      "permissions[0]: нет сервиса «vault»",
    );
    expect(screen.getAllByTestId(/^permission-item-/)).toHaveLength(seedConfig.permissions.length);
    expect(localStorage.getItem(STORAGE_KEY)).toBeNull();
  });

  it("после ошибки следующий корректный файл принимается и сообщение об ошибке уходит", async () => {
    const user = userEvent.setup();
    renderApp();
    await upload("{oops");
    await screen.findByTestId("import-error");
    await upload(exportConfig(imported));

    expect(screen.queryByTestId("import-error")).not.toBeInTheDocument();
    expect(screen.getByTestId("import-preview")).toBeInTheDocument();

    // Подтверждаем
    await user.click(screen.getByTestId("import-confirm"));
    await screen.findByTestId("import-status");
  });
});

describe("экспорт конфигурации", () => {
  it("отдаёт текущую конфигурацию для скачивания в формате файла импорта", async () => {
    renderApp();
    await userEvent.setup().click(screen.getByTestId("permission-remove-p5"));

    const href = screen.getByTestId("export-link").getAttribute("href") ?? "";
    const expected = {
      ...seedConfig,
      permissions: seedConfig.permissions.slice(0, 4),
    };
    expect(decodeURIComponent(href)).toBe(
      `data:application/json;charset=utf-8,${exportConfig(expected)}`,
    );
    expect(screen.getByTestId("export-link")).toHaveAttribute(
      "download",
      "access-policy-config.json",
    );
  });
});
