import { MantineProvider } from "@mantine/core";
import { fireEvent, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import { App } from "./App";

const renderApp = () =>
  render(
    <MantineProvider>
      <App />
    </MantineProvider>,
  );

const pick = async (user: string, service: string) => {
  const events = userEvent.setup();
  await events.selectOptions(screen.getByTestId("user-select"), user);
  await events.selectOptions(screen.getByTestId("service-select"), service);
};

describe("фильтр по группам", () => {
  it("отображает group-filter и «Все группы» выбрано по умолчанию", () => {
    renderApp();

    expect(screen.getByTestId("group-filter")).toBeInTheDocument();
    const select = screen.getByTestId("group-filter");
    expect(select).toHaveValue("");
  });

  it("содержит все группы конфигурации", () => {
    renderApp();

    const select = screen.getByTestId("group-filter");
    expect(select).toHaveTextContent("Бухгалтерия");
    expect(select).toHaveTextContent("Разработка");
    expect(select).toHaveTextContent("Поддержка");
  });

  it("показывает только участников выбранной группы", async () => {
    const user = userEvent.setup();
    renderApp();

    await user.selectOptions(screen.getByTestId("group-filter"), "development");
    const userSelect = screen.getByTestId("user-select");

    expect(within(userSelect).getByText("Не выбран")).toBeInTheDocument();
    expect(within(userSelect).getByText("Вера Лисицына")).toBeInTheDocument();
    expect(within(userSelect).queryByText("Анна Белова")).not.toBeInTheDocument();
    expect(within(userSelect).queryByText("Борис Каримов")).not.toBeInTheDocument();
  });

  it("показывает только «Не выбран» для группы без участников", async () => {
    const user = userEvent.setup();
    renderApp();

    await user.selectOptions(screen.getByTestId("group-filter"), "accounting");
    const userSelect = screen.getByTestId("user-select");

    expect(within(userSelect).getByText("Не выбран")).toBeInTheDocument();
    expect(within(userSelect).queryByText("Анна Белова")).toBeInTheDocument();
  });

  it("возврат к «Все группы» показывает всех сотрудников", async () => {
    const user = userEvent.setup();
    renderApp();

    await user.selectOptions(screen.getByTestId("group-filter"), "development");
    await user.selectOptions(screen.getByTestId("group-filter"), "");
    const userSelect = screen.getByTestId("user-select");

    expect(within(userSelect).getByText("Не выбран")).toBeInTheDocument();
    expect(within(userSelect).getByText("Анна Белова")).toBeInTheDocument();
    expect(within(userSelect).getByText("Вера Лисицына")).toBeInTheDocument();
    expect(within(userSelect).getByText("Борис Каримов")).toBeInTheDocument();
  });

  it("сотрудник из выбранной группы остаётся выбранным", async () => {
    const user = userEvent.setup();
    renderApp();

    await pick("Вера Лисицына", "Репозиторий");
    expect(screen.getByTestId("access-result")).toHaveTextContent("Доступ есть");

    await user.selectOptions(screen.getByTestId("group-filter"), "development");
    expect(screen.getByTestId("access-result")).toHaveTextContent("Доступ есть");
  });

  it("сотрудник не из группы сбрасывается", async () => {
    const user = userEvent.setup();
    renderApp();

    await pick("Борис Каримов", "Репозиторий");
    expect(screen.getByTestId("access-result")).toHaveTextContent("Доступ есть");

    await user.selectOptions(screen.getByTestId("group-filter"), "development");
    expect(screen.getByTestId("access-result")).toHaveTextContent("Выберите сотрудника и сервис");
  });

  it("возврат к «Все группы» не восстанавливает сброшенного сотрудника", async () => {
    const user = userEvent.setup();
    renderApp();

    await pick("Борис Каримов", "Репозиторий");
    await user.selectOptions(screen.getByTestId("group-filter"), "development");
    expect(screen.getByTestId("access-result")).toHaveTextContent("Выберите сотрудника и сервис");

    await user.selectOptions(screen.getByTestId("group-filter"), "");
    expect(screen.getByTestId("access-result")).toHaveTextContent("Выберите сотрудника и сервис");
  });

  it("group-filter расположен перед user-select в DOM", () => {
    renderApp();

    const groupFilter = screen.getByTestId("group-filter");
    const userSelect = screen.getByTestId("user-select");
    expect(groupFilter.compareDocumentPosition(userSelect)).toBe(Node.DOCUMENT_POSITION_FOLLOWING);
  });
});

describe("экран расчёта доступа", () => {
  it("предлагает выбрать сотрудника и сервис до расчёта", () => {
    renderApp();

    expect(screen.getByTestId("access-result")).toHaveTextContent("Выберите сотрудника и сервис");
  });

  it("показывает доступ по прямому разрешению", async () => {
    renderApp();
    await pick("Борис Каримов", "Репозиторий");

    expect(screen.getByTestId("access-result")).toHaveTextContent("Доступ есть");
    expect(screen.getByTestId("access-sources")).toHaveTextContent("Прямое разрешение");
  });

  it("показывает доступ по разрешению группы", async () => {
    renderApp();
    await pick("Вера Лисицына", "Репозиторий");

    expect(screen.getByTestId("access-result")).toHaveTextContent("Доступ есть");
    expect(screen.getByTestId("access-sources")).toHaveTextContent("Группа «Разработка»");
  });

  it("показывает прямой и групповой источники вместе", async () => {
    renderApp();
    await pick("Анна Белова", "Учёт");

    expect(screen.getByTestId("access-sources")).toHaveTextContent("Прямое разрешение");
    expect(screen.getByTestId("access-sources")).toHaveTextContent("Группа «Бухгалтерия»");
  });

  it("сообщает об отсутствии доступа", async () => {
    renderApp();
    await pick("Вера Лисицына", "Учёт");

    expect(screen.getByTestId("access-result")).toHaveTextContent("Доступа нет");
    expect(screen.queryByTestId("access-sources")).not.toBeInTheDocument();
  });
});

describe("селектор даты проверки", () => {
  const grantWithInterval = async (from: string, to: string) => {
    const events = userEvent.setup();
    await events.selectOptions(screen.getByTestId("permission-subject-select"), "Вера Лисицына");
    await events.selectOptions(screen.getByTestId("permission-service-select"), "Учёт");
    const fromInput = screen.getByTestId("permission-starts-at") as HTMLInputElement;
    const toInput = screen.getByTestId("permission-expires-at") as HTMLInputElement;
    fireEvent.change(fromInput, { target: { value: from } });
    fireEvent.change(toInput, { target: { value: to } });
    await events.click(screen.getByTestId("permission-add"));
  };

  const setCheckDate = async (value: string) => {
    const input = screen.getByTestId("evaluation-time") as HTMLInputElement;
    fireEvent.change(input, { target: { value } });
  };

  const pickAccess = async (user: string, service: string) => {
    const events = userEvent.setup();
    await events.selectOptions(screen.getByTestId("user-select"), user);
    await events.selectOptions(screen.getByTestId("service-select"), service);
  };

  it("селектор даты отображается", () => {
    renderApp();

    expect(screen.getByTestId("evaluation-time")).toBeInTheDocument();
  });

  it("по умолчанию — сегодняшняя дата", () => {
    renderApp();

    const input = screen.getByTestId("evaluation-time") as HTMLInputElement;
    const today = new Date();
    const expected = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, "0")}-${String(today.getDate()).padStart(2, "0")}T${String(today.getHours()).padStart(2, "0")}:${String(today.getMinutes()).padStart(2, "0")}`;
    expect(input.value).toBe(expected);
  });

  it("при смене даты результат пересчитывается", async () => {
    renderApp();
    await grantWithInterval("2026-06-01T00:00", "2026-12-31T23:59");
    await pickAccess("Вера Лисицына", "Учёт");

    expect(screen.getByTestId("access-result")).toHaveTextContent("Доступ есть");

    await setCheckDate("2026-09-15T00:00");
    expect(screen.getByTestId("access-result")).toHaveTextContent("Доступ есть");

    await setCheckDate("2027-01-15T00:00");
    expect(screen.getByTestId("access-result")).toHaveTextContent("Доступа нет");
  });

  it("разрешение активно на дату проверки → доступ есть", async () => {
    renderApp();
    await grantWithInterval("2026-01-01T00:00", "2026-12-31T23:59");
    await pickAccess("Вера Лисицына", "Учёт");

    await setCheckDate("2026-06-15T00:00");
    expect(screen.getByTestId("access-result")).toHaveTextContent("Доступ есть");
  });

  it("разрешение истекло к дате проверки → доступа нет", async () => {
    renderApp();
    await grantWithInterval("2026-01-01T00:00", "2026-06-30T23:59");
    await pickAccess("Вера Лисицына", "Учёт");

    await setCheckDate("2026-09-15T00:00");
    expect(screen.getByTestId("access-result")).toHaveTextContent("Доступа нет");
  });
});

// ============================================================================
// access-explanation
// ============================================================================

describe("access-explanation", () => {
  const grantWithInterval = async (user: string, service: string, from: string, to: string) => {
    const events = userEvent.setup();
    await events.selectOptions(screen.getByTestId("permission-subject-select"), user);
    await events.selectOptions(screen.getByTestId("permission-service-select"), service);
    const fromInput = screen.getByTestId("permission-starts-at") as HTMLInputElement;
    const toInput = screen.getByTestId("permission-expires-at") as HTMLInputElement;
    fireEvent.change(fromInput, { target: { value: from } });
    fireEvent.change(toInput, { target: { value: to } });
    await events.click(screen.getByTestId("permission-add"));
  };

  const pickAccess = async (user: string, service: string) => {
    const events = userEvent.setup();
    await events.selectOptions(screen.getByTestId("user-select"), user);
    await events.selectOptions(screen.getByTestId("service-select"), service);
  };

  const setCheckDate = async (value: string) => {
    const input = screen.getByTestId("evaluation-time") as HTMLInputElement;
    fireEvent.change(input, { target: { value } });
  };

  it("контейнер отсутствует, пока не выбраны сотрудник и сервис", () => {
    renderApp();

    expect(screen.queryByTestId("access-explanation")).not.toBeInTheDocument();
  });

  it("контейнер появляется при выборе сотрудника и сервиса", async () => {
    renderApp();
    await pickAccess("Борис Каримов", "Репозиторий");

    expect(screen.getByTestId("access-explanation")).toBeInTheDocument();
  });

  it("содержит explanation-item для прямого разрешения", async () => {
    renderApp();
    await pickAccess("Борис Каримов", "Репозиторий");

    expect(screen.getByTestId("explanation-item-p3")).toBeInTheDocument();
  });

  it("содержит explanation-item для группового разрешения", async () => {
    renderApp();
    await pickAccess("Вера Лисицына", "Репозиторий");

    expect(screen.getByTestId("explanation-item-p4")).toBeInTheDocument();
  });

  it("содержит explanation-item для прямого и группового разрешения", async () => {
    renderApp();
    await pickAccess("Анна Белова", "Учёт");

    expect(screen.getByTestId("explanation-item-p1")).toBeInTheDocument();
    expect(screen.getByTestId("explanation-item-p2")).toBeInTheDocument();
  });

  it("у действующего прямого разрешения data-status='active' и текст содержит «действует»", async () => {
    renderApp();
    await pickAccess("Борис Каримов", "Репозиторий");

    const item = screen.getByTestId("explanation-item-p3");
    expect(item).toHaveAttribute("data-status", "active");
    expect(item).toHaveTextContent("Прямое разрешение");
    expect(item).toHaveTextContent("действует");
  });

  it("у действующего группового разрешения data-status='active' и текст содержит название группы", async () => {
    renderApp();
    await pickAccess("Вера Лисицына", "Репозиторий");

    const item = screen.getByTestId("explanation-item-p4");
    expect(item).toHaveAttribute("data-status", "active");
    expect(item).toHaveTextContent("Группа");
    expect(item).toHaveTextContent("«Разработка»");
    expect(item).toHaveTextContent("действует");
  });

  it("у отозванного разрешения data-status='revoked' и текст содержит «отозвано»", async () => {
    renderApp();
    await grantWithInterval("Вера Лисицына", "Учёт", "2026-01-01T00:00", "2026-12-31T23:59");
    await pickAccess("Вера Лисицына", "Учёт");

    const revokeInput = screen.getByTestId("permission-revoked-at") as HTMLInputElement;
    fireEvent.change(revokeInput, { target: { value: "2026-06-01T10:00" } });
    await userEvent.setup().click(screen.getByTestId("permission-revoke-p6"));

    const item = screen.getByTestId("explanation-item-p6");
    expect(item).toHaveAttribute("data-status", "revoked");
    expect(item).toHaveTextContent("отозвано");
  });

  it("у истёкшего разрешения data-status='expired' и текст содержит «истекло»", async () => {
    renderApp();
    await grantWithInterval("Вера Лисицына", "Учёт", "2026-01-01T00:00", "2026-06-30T23:59");
    await pickAccess("Вера Лисицына", "Учёт");

    await setCheckDate("2026-09-15T00:00");

    const item = screen.getByTestId("explanation-item-p6");
    expect(item).toHaveAttribute("data-status", "expired");
    expect(item).toHaveTextContent("истекло");
  });

  it("у ещё не начавшегося разрешения data-status='pending' и текст содержит «ещё не началось»", async () => {
    renderApp();
    await grantWithInterval("Вера Лисицына", "Учёт", "2027-01-01T00:00", "2027-12-31T23:59");
    await pickAccess("Вера Лисицына", "Учёт");

    const item = screen.getByTestId("explanation-item-p6");
    expect(item).toHaveAttribute("data-status", "pending");
    expect(item).toHaveTextContent("ещё не началось");
  });

  it("смена evaluation-time меняет статус в объяснении без перезагрузки", async () => {
    renderApp();
    await grantWithInterval("Вера Лисицына", "Учёт", "2026-01-01T00:00", "2026-06-30T23:59");
    await pickAccess("Вера Лисицына", "Учёт");

    await setCheckDate("2026-03-15T00:00");
    expect(screen.getByTestId("explanation-item-p6")).toHaveAttribute("data-status", "active");

    await setCheckDate("2026-09-15T00:00");
    expect(screen.getByTestId("explanation-item-p6")).toHaveAttribute("data-status", "expired");
  });

  it("отозванное прямое разрешение остаётся в объяснении, если группа действует", async () => {
    renderApp();
    // p1 — прямое anna → ledger (active)
    // p2 — группа accounting → ledger (active)
    // Сначала удаляем p1, чтобы выдать новое с интервалом
    await userEvent.setup().click(screen.getByTestId("permission-remove-p1"));

    // Выдаём anna прямое на ledger с интервалом (ID p6)
    await grantWithInterval("Анна Белова", "Учёт", "2026-01-01T00:00", "2026-12-31T23:59");
    await pickAccess("Анна Белова", "Учёт");

    // Отозвём новое прямое разрешение (p6)
    const revokeInput = screen.getByTestId("permission-revoked-at") as HTMLInputElement;
    fireEvent.change(revokeInput, { target: { value: "2026-06-01T10:00" } });
    await userEvent.setup().click(screen.getByTestId("permission-revoke-p6"));

    // access-result: p6 отозвано, но p2 (группа accounting) действует → доступ есть
    expect(screen.getByTestId("access-result")).toHaveTextContent("Доступ есть");
    // access-sources — только группа
    expect(screen.getByTestId("access-sources")).toHaveTextContent("Группа «Бухгалтерия»");
    expect(screen.getByTestId("access-sources")).not.toHaveTextContent("Прямое разрешение");

    // В объяснении: группа active, прямое p6 revoked
    const groupItem = screen.getByTestId("explanation-item-p2");
    expect(groupItem).toHaveAttribute("data-status", "active");
    const directItem = screen.getByTestId("explanation-item-p6");
    expect(directItem).toHaveAttribute("data-status", "revoked");
  });

  it("пара без разрешений показывает сообщение", async () => {
    renderApp();
    await pickAccess("Вера Лисицына", "Учёт");

    expect(screen.getByTestId("access-explanation")).toHaveTextContent(
      "Разрешений для этой пары нет",
    );
  });

  it("число explanation-item равно числу пунктов в access-sources", async () => {
    renderApp();
    await pickAccess("Анна Белова", "Учёт");

    const explanationItems = screen
      .getAllByTestId(/^explanation-item-/)
      .filter((el) => el.closest("[data-testid='access-explanation']"));

    // Для пары Анна/Учёт: 2 источника в access-sources и 2 items в explanation
    expect(explanationItems.length).toBe(2);
  });

  it("доступ есть тогда и только тогда, когда есть строка со статусом active", async () => {
    renderApp();
    await grantWithInterval("Вера Лисицына", "Учёт", "2026-01-01T00:00", "2026-12-31T23:59");
    await pickAccess("Вера Лисицына", "Учёт");

    // Активно → доступ есть
    expect(screen.getByTestId("access-result")).toHaveTextContent("Доступ есть");
    expect(
      screen.queryByTestId("access-explanation")?.querySelectorAll('[data-status="active"]'),
    ).toHaveLength(1);

    // Истекло → доступа нет
    await setCheckDate("2027-01-15T00:00");
    expect(screen.getByTestId("access-result")).toHaveTextContent("Доступа нет");
    expect(
      screen.queryByTestId("access-explanation")?.querySelectorAll('[data-status="active"]'),
    ).toHaveLength(0);
  });

  it("старый формат без интервалов — все разрешения active", async () => {
    renderApp();
    await pickAccess("Анна Белова", "Учёт");

    const p1 = screen.getByTestId("explanation-item-p1");
    expect(p1).toHaveAttribute("data-status", "active");
    expect(p1).toHaveTextContent("действует");

    const p2 = screen.getByTestId("explanation-item-p2");
    expect(p2).toHaveAttribute("data-status", "active");
    expect(p2).toHaveTextContent("действует");
  });
});
