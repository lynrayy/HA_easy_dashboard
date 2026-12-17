export function defaultGlobalSettings() {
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
export function defaultAreaSettings() {
    return {
        apply_individual: false,
        sections: {},
        section_names: {},
        main_minimize_cards: false,
        hide_types: [],
    };
}
export function normalizeGlobalSettings(value) {
    const defaults = defaultGlobalSettings();
    if (!value)
        return defaults;
    const sections = value.sections && typeof value.sections === "object"
        ? value.sections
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
            ? value.hidden_device_types.filter((item) => typeof item === "string")
            : [],
        hidden_tabs: Array.isArray(value.hidden_tabs)
            ? value.hidden_tabs.filter((item) => typeof item === "string")
            : [],
    };
}
export function normalizeAreaSettings(value) {
    if (!value)
        return defaultAreaSettings();
    const sections = value.sections && typeof value.sections === "object"
        ? value.sections
        : {};
    const names = value.section_names && typeof value.section_names === "object"
        ? value.section_names
        : {};
    return {
        apply_individual: value.apply_individual === true,
        sections: Object.fromEntries(Object.entries(sections).filter(([, enabled]) => typeof enabled === "boolean")),
        hide_empty_sections: typeof value.hide_empty_sections === "boolean"
            ? value.hide_empty_sections
            : undefined,
        section_names: Object.fromEntries(Object.entries(names).filter(([, name]) => typeof name === "string")),
        main_minimize_cards: value.main_minimize_cards === true,
        hide_types: Array.isArray(value.hide_types)
            ? value.hide_types.filter((item) => typeof item === "string")
            : [],
    };
}
export function resolveAreaSettings(globalSettings, areaSettings) {
    const area = normalizeAreaSettings(areaSettings);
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
        hide_empty_sections: area.hide_empty_sections ?? globalSettings.hide_empty_sections,
        global: globalSettings,
    };
}
export function resolveDashboardUrlPath() {
    const segments = window.location.pathname.split("/").filter(Boolean);
    if (!segments.length || segments[0] === "lovelace")
        return null;
    return segments[0];
}
export async function saveAreaSettings(callWS, areaId, settings) {
    const urlPath = resolveDashboardUrlPath();
    const config = await callWS({ type: "lovelace/config", url_path: urlPath, force: true });
    const strategy = config.strategy;
    if (!strategy || typeof strategy !== "object") {
        throw new Error("This dashboard is not an Obzor+ strategy");
    }
    const strategyConfig = strategy;
    const currentOptions = strategyConfig.area_options && typeof strategyConfig.area_options === "object"
        ? strategyConfig.area_options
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
export async function refreshDashboard(callWS, urlPath) {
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
