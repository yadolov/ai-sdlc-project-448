import { MantineProvider } from "@mantine/core";
import { act, fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { ConfigTransfer } from "./ConfigTransfer";
import { seedConfig } from "../app/seed";
import { exportConfig } from "../app/config-file";
import type { Config } from "../domain/model";
import type { ImportResult } from "../app";

const renderComponent = (props: Partial<React.ComponentProps<typeof ConfigTransfer>> = {}) =>
  render(
    <MantineProvider>
      <ConfigTransfer
        exportJson={() => exportConfig(seedConfig)}
        onImport={() => ({ ok: false, errors: [] })}
        pendingConfig={null}
        onConfirm={() => {}}
        onCancel={() => {}}
        diff={{ added: [], removed: [], changed: [], kept: [] }}
        {...props}
      />
    </MantineProvider>,
  );

const createFile = (config: Record<string, unknown>): File =>
  new File([JSON.stringify(config, null, 2)], "config.json", { type: "application/json" });

describe("ConfigTransfer", () => {
  it("показывает предпросмотр при pendingConfig", () => {
    renderComponent({ pendingConfig: seedConfig });

    expect(screen.getByTestId("import-preview")).toBeInTheDocument();
    expect(screen.getByTestId("import-confirm")).toBeInTheDocument();
    expect(screen.getByTestId("import-cancel")).toBeInTheDocument();
  });

  it("скрывает предпросмотр при null pendingConfig", () => {
    renderComponent();

    expect(screen.queryByTestId("import-preview")).not.toBeInTheDocument();
  });

  it("подтверждение вызывает onConfirm", async () => {
    const user = userEvent.setup();
    const onConfirm = vi.fn<() => void>();
    renderComponent({ pendingConfig: seedConfig, onConfirm });

    await user.click(screen.getByTestId("import-confirm"));
    expect(onConfirm).toHaveBeenCalledTimes(1);
  });

  it("скрывает предпросмотр после подтверждения через пропсы", async () => {
    const user = userEvent.setup();
    let pending: Config | null = seedConfig;
    const onConfirm = vi.fn<() => void>(() => {
      pending = null;
    });

    const { rerender } = render(
      <MantineProvider>
        <ConfigTransfer
          exportJson={() => exportConfig(seedConfig)}
          onImport={() => ({ ok: false, errors: [] })}
          pendingConfig={pending}
          onConfirm={onConfirm}
          onCancel={() => {}}
          diff={{ added: [], removed: [], changed: [], kept: [] }}
        />
      </MantineProvider>,
    );

    expect(screen.getByTestId("import-preview")).toBeInTheDocument();

    await user.click(screen.getByTestId("import-confirm"));
    expect(onConfirm).toHaveBeenCalledTimes(1);

    rerender(
      <MantineProvider>
        <ConfigTransfer
          exportJson={() => exportConfig(seedConfig)}
          onImport={() => ({ ok: false, errors: [] })}
          pendingConfig={pending}
          onConfirm={onConfirm}
          onCancel={() => {}}
          diff={{ added: [], removed: [], changed: [], kept: [] }}
        />
      </MantineProvider>,
    );

    expect(screen.queryByTestId("import-preview")).not.toBeInTheDocument();
  });

  it("отмена вызывает onCancel", async () => {
    const user = userEvent.setup();
    const onCancel = vi.fn<() => void>();
    renderComponent({ pendingConfig: seedConfig, onCancel });

    await user.click(screen.getByTestId("import-cancel"));
    expect(onCancel).toHaveBeenCalledTimes(1);
  });

  it("скрывает предпросмотр после отмены через пропсы", async () => {
    const user = userEvent.setup();
    let pending: Config | null = seedConfig;
    const onCancel = vi.fn<() => void>(() => {
      pending = null;
    });

    const { rerender } = render(
      <MantineProvider>
        <ConfigTransfer
          exportJson={() => exportConfig(seedConfig)}
          onImport={() => ({ ok: false, errors: [] })}
          pendingConfig={pending}
          onConfirm={() => {}}
          onCancel={onCancel}
          diff={{ added: [], removed: [], changed: [], kept: [] }}
        />
      </MantineProvider>,
    );

    expect(screen.getByTestId("import-preview")).toBeInTheDocument();

    await user.click(screen.getByTestId("import-cancel"));
    expect(onCancel).toHaveBeenCalledTimes(1);

    rerender(
      <MantineProvider>
        <ConfigTransfer
          exportJson={() => exportConfig(seedConfig)}
          onImport={() => ({ ok: false, errors: [] })}
          pendingConfig={pending}
          onConfirm={() => {}}
          onCancel={onCancel}
          diff={{ added: [], removed: [], changed: [], kept: [] }}
        />
      </MantineProvider>,
    );

    expect(screen.queryByTestId("import-preview")).not.toBeInTheDocument();
  });

  it("ошибка парсинга показывает import-error", async () => {
    const onImport = vi.fn<(text: string) => ImportResult>(() => ({
      ok: false,
      errors: ["Неверный формат"],
    }));
    renderComponent({ onImport });

    const file = createFile({ invalid: true });

    await act(async () => {
      fireEvent.change(screen.getByTestId("import-input"), {
        target: { files: [file] },
      });
    });

    expect(screen.getByTestId("import-error")).toBeInTheDocument();
    expect(screen.getByTestId("import-error")).toHaveTextContent("Неверный формат");
  });

  it("новый файл обновляет предпросмотр", async () => {
    const onImport = vi.fn<(text: string) => ImportResult>((text: string) => {
      const parsed = JSON.parse(text);
      return { ok: true, config: parsed };
    });

    render(
      <MantineProvider>
        <ConfigTransfer
          exportJson={() => exportConfig(seedConfig)}
          onImport={onImport}
          pendingConfig={seedConfig}
          onConfirm={() => {}}
          onCancel={() => {}}
          diff={{ added: [], removed: [], changed: [], kept: [] }}
        />
      </MantineProvider>,
    );

    const file1 = createFile({
      version: 1,
      users: [],
      groups: [],
      services: [],
      permissions: [{ id: "p1", subject: { type: "user", id: "u1" }, serviceId: "s1" }],
    });

    await act(async () => {
      fireEvent.change(screen.getByTestId("import-input"), {
        target: { files: [file1] },
      });
    });

    expect(onImport).toHaveBeenCalledTimes(1);
  });

  it("показывает строку import-preview-added для добавленного разрешения", () => {
    renderComponent({
      pendingConfig: seedConfig,
      diff: { added: ["p-new"], removed: [], changed: [], kept: [] },
    });

    expect(screen.getByTestId("import-preview-added-p-new")).toBeInTheDocument();
  });

  it("показывает строку import-preview-removed для удалённого разрешения", () => {
    renderComponent({
      pendingConfig: seedConfig,
      diff: { added: [], removed: ["p-old"], changed: [], kept: [] },
    });

    expect(screen.getByTestId("import-preview-removed-p-old")).toBeInTheDocument();
  });

  it("показывает строку import-preview-changed для изменённого разрешения", () => {
    renderComponent({
      pendingConfig: seedConfig,
      diff: { added: [], removed: [], changed: ["p-mod"], kept: [] },
    });

    expect(screen.getByTestId("import-preview-changed-p-mod")).toBeInTheDocument();
  });

  it("показывает строку import-preview-kept для сохранённого отзыва", () => {
    renderComponent({
      pendingConfig: seedConfig,
      diff: { added: [], removed: [], changed: [], kept: ["p-rev"] },
    });

    expect(screen.getByTestId("import-preview-kept-p-rev")).toBeInTheDocument();
  });

  it("показывает import-preview-empty при идентичных конфигурациях", () => {
    renderComponent({
      pendingConfig: seedConfig,
      diff: { added: [], removed: [], changed: [], kept: [] },
    });

    expect(screen.getByTestId("import-preview-empty")).toBeInTheDocument();
    expect(screen.queryByTestId(/^import-preview-added-/)).not.toBeInTheDocument();
    expect(screen.queryByTestId(/^import-preview-removed-/)).not.toBeInTheDocument();
    expect(screen.queryByTestId(/^import-preview-changed-/)).not.toBeInTheDocument();
    expect(screen.queryByTestId(/^import-preview-kept-/)).not.toBeInTheDocument();
  });

  describe("статус импорта", () => {
    it("не показывает import-status при начальной загрузке", () => {
      renderComponent();

      expect(screen.queryByTestId("import-status")).not.toBeInTheDocument();
    });

    it("не показывает import-status после отмены", async () => {
      const user = userEvent.setup();
      const onImport = vi.fn<(text: string) => ImportResult>((text: string) => {
        const parsed = JSON.parse(text);
        return { ok: true, config: parsed };
      });
      const onCancel = vi.fn<() => void>();
      let pending: Config | null = seedConfig;

      const { rerender } = render(
        <MantineProvider>
          <ConfigTransfer
            exportJson={() => exportConfig(seedConfig)}
            onImport={onImport}
            pendingConfig={pending}
            onConfirm={() => {}}
            onCancel={() => {
              onCancel();
              pending = null;
            }}
            diff={{ added: [], removed: [], changed: [], kept: [] }}
          />
        </MantineProvider>,
      );

      const file = createFile({
        version: 1,
        users: [],
        groups: [],
        services: [],
        permissions: [],
      });

      await act(async () => {
        fireEvent.change(screen.getByTestId("import-input"), {
          target: { files: [file] },
        });
      });

      expect(screen.getByTestId("import-preview")).toBeInTheDocument();

      await user.click(screen.getByTestId("import-cancel"));

      rerender(
        <MantineProvider>
          <ConfigTransfer
            exportJson={() => exportConfig(seedConfig)}
            onImport={onImport}
            pendingConfig={pending}
            onConfirm={() => {}}
            onCancel={onCancel}
            diff={{ added: [], removed: [], changed: [], kept: [] }}
          />
        </MantineProvider>,
      );

      expect(screen.queryByTestId("import-preview")).not.toBeInTheDocument();
      expect(screen.queryByTestId("import-status")).not.toBeInTheDocument();
    });

    it("показывает import-status после подтверждения", async () => {
      const user = userEvent.setup();
      const onImport = vi.fn<(text: string) => ImportResult>((text: string) => {
        const parsed = JSON.parse(text);
        return { ok: true, config: parsed };
      });
      const onConfirm = vi.fn<() => void>();
      let pending: Config | null = seedConfig;

      const { rerender } = render(
        <MantineProvider>
          <ConfigTransfer
            exportJson={() => exportConfig(seedConfig)}
            onImport={onImport}
            pendingConfig={pending}
            onConfirm={() => {
              onConfirm();
              pending = null;
            }}
            onCancel={() => {}}
            diff={{ added: [], removed: [], changed: [], kept: [] }}
          />
        </MantineProvider>,
      );

      const file = createFile({
        version: 1,
        users: [],
        groups: [],
        services: [],
        permissions: [],
      });

      await act(async () => {
        fireEvent.change(screen.getByTestId("import-input"), {
          target: { files: [file] },
        });
      });

      expect(screen.getByTestId("import-preview")).toBeInTheDocument();

      await user.click(screen.getByTestId("import-confirm"));

      rerender(
        <MantineProvider>
          <ConfigTransfer
            exportJson={() => exportConfig(seedConfig)}
            onImport={onImport}
            pendingConfig={pending}
            onConfirm={onConfirm}
            onCancel={() => {}}
            diff={{ added: [], removed: [], changed: [], kept: [] }}
          />
        </MantineProvider>,
      );

      expect(screen.queryByTestId("import-preview")).not.toBeInTheDocument();
      expect(screen.getByTestId("import-status")).toBeInTheDocument();
      expect(screen.getByTestId("import-status")).toHaveTextContent("Конфигурация заменена");
    });
  });
});
