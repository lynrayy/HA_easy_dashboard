export type ObzorSectionKey =
  | "main"
  | "lighting"
  | "sockets"
  | "mobile"
  | "automations"
  | "other";

export interface ObzorGlobalSettings {
  hide_empty_sections: boolean;
  sections: Record<ObzorSectionKey, boolean>;
  hidden_device_types: string[];
  hidden_tabs: string[];
}

export interface ObzorAreaSettings {
  apply_individual: boolean;
  sections: Partial<Record<ObzorSectionKey, boolean>>;
  hide_empty_sections?: boolean;
  section_names: Partial<Record<ObzorSectionKey, string>>;
  main_minimize_cards: boolean;
  hide_types: string[];
}

export interface ObzorStrategyConfig {
  type: "obzor_plus";
  area_options?: Record<string, ObzorAreaSettings>;
}

export function defaultGlobalSettings(): ObzorGlobalSettings {
  return {
    hide_empty_sections: false,
    sections: {
      main: true,
      lighting: true,
      sockets: true,
      mobile: true,
      automations: true,
      other: true,
    },
    hidden_device_types: [],
    hidden_tabs: [],
  };
}

export function defaultAreaSettings(): ObzorAreaSettings {
  return {
    apply_individual: false,
    sections: {},
    section_names: {},
    main_minimize_cards: false,
    hide_types: [],
  };
}

export function normalizeGlobalSettings(value?: Record<string, unknown>): ObzorGlobalSettings {
  const defaults = defaultGlobalSettings();
  if (!value) return defaults;
  const sections = value.sections && typeof value.sections === "object"
    ? value.sections as Record<string, unknown>
    : {};
  return {
    hide_empty_sections: value.hide_empty_sections === true,
    sections: {
      main: sections.main !== false,
      lighting: sections.lighting !== false,
      sockets: sections.sockets !== false,
      mobile: sections.mobile !== false,
      automations: sections.automations !== false,
      other: sections.other !== false,
    },
    hidden_device_types: Array.isArray(value.hidden_device_types)
      ? value.hidden_device_types.filter((item): item is string => typeof item === "string")
      : [],
    hidden_tabs: Array.isArray(value.hidden_tabs)
      ? value.hidden_tabs.filter((item): item is string => typeof item === "string")
      : [],
  };
}

export function normalizeAreaSettings(value?: Record<string, unknown>): ObzorAreaSettings {
  if (!value) return defaultAreaSettings();
  const sections = value.sections && typeof value.sections === "object"
    ? value.sections as Record<string, unknown>
    : {};
  const names = value.section_names && typeof value.section_names === "object"
    ? value.section_names as Record<string, unknown>
    : {};
  return {
    apply_individual: value.apply_individual === true,
    sections: Object.fromEntries(
      Object.entries(sections).filter(([, enabled]) => typeof enabled === "boolean")
    ) as Partial<Record<ObzorSectionKey, boolean>>,
    hide_empty_sections:
      typeof value.hide_empty_sections === "boolean"
        ? value.hide_empty_sections
        : undefined,
    section_names: Object.fromEntries(
      Object.entries(names).filter(([, name]) => typeof name === "string")
    ) as Partial<Record<ObzorSectionKey, string>>,
    main_minimize_cards: value.main_minimize_cards === true,
    hide_types: Array.isArray(value.hide_types)
      ? value.hide_types.filter((item): item is string => typeof item === "string")
      : [],
  };
}

export function resolveAreaSettings(
  globalSettings: ObzorGlobalSettings,
  areaSettings?: ObzorAreaSettings
): ObzorAreaSettings & { global: ObzorGlobalSettings } {
  const area = normalizeAreaSettings(
    areaSettings as unknown as Record<string, unknown>
  );
  if (!area.apply_individual) {
    return {
      ...defaultAreaSettings(),
      apply_individual: false,
      sections: { ...globalSettings.sections },
      hide_empty_sections: globalSettings.hide_empty_sections,
      hide_types: [...globalSettings.hidden_device_types],
      global: globalSettings,
    };
  }
  return {
    ...area,
    sections: { ...globalSettings.sections, ...area.sections },
    hide_empty_sections:
      area.hide_empty_sections ?? globalSettings.hide_empty_sections,
    global: globalSettings,
  };
}

export function resolveDashboardUrlPath(): string | null {
  const segments = window.location.pathname.split("/").filter(Boolean);
  if (!segments.length || segments[0] === "lovelace") return null;
  return segments[0];
}

export async function saveAreaSettings(
  callWS: (message: Record<string, unknown>) => Promise<Record<string, unknown>>,
  areaId: string,
  settings: ObzorAreaSettings
): Promise<void> {
  const urlPath = resolveDashboardUrlPath();
  const config = await callWS({ type: "lovelace/config", url_path: urlPath, force: true });
  const strategy = config.strategy;
  if (!strategy || typeof strategy !== "object") {
    throw new Error("This dashboard is not an Obzor+ strategy");
  }
  const strategyConfig = strategy as Record<string, unknown>;
  const currentOptions =
    strategyConfig.area_options && typeof strategyConfig.area_options === "object"
      ? strategyConfig.area_options as Record<string, unknown>
      : {};
  await callWS({
    type: "lovelace/config/save",
    url_path: urlPath,
    config: {
      ...config,
      strategy: {
        ...strategyConfig,
        area_options: {
          ...currentOptions,
          [areaId]: settings,
        },
      },
    },
  });
}

export async function refreshDashboard(
  callWS: (message: Record<string, unknown>) => Promise<Record<string, unknown>>,
  urlPath: string | null
): Promise<void> {
  const config = await callWS({
    type: "lovelace/config",
    url_path: urlPath,
    force: true,
  });
  if (!config.strategy || typeof config.strategy !== "object") {
    throw new Error("Cannot refresh a dashboard without a Lovelace strategy");
  }
  await callWS({
    type: "lovelace/config/save",
    url_path: urlPath,
    config,
  });
}
