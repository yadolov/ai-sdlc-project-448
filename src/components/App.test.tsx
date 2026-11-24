import { MantineProvider } from "@mantine/core";
import { render, screen, within } from "@testing-library/react";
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
