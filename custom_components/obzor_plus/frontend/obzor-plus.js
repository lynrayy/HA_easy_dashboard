import { createAreaViews } from "./areas.js?v=b10a1fb6f611f6f0";
import "./favorite-cards.js?v=b10a1fb6f611f6f0";
import "./other-section-card.js?v=b10a1fb6f611f6f0";
import "./favorites.js?v=b10a1fb6f611f6f0";
import "./settings-card.js?v=b10a1fb6f611f6f0";
import "./settings-editor.js?v=b10a1fb6f611f6f0";
import "./entity-type-picker.js?v=b10a1fb6f611f6f0";
import "./unassigned-section-card.js?v=b10a1fb6f611f6f0";
import { groupEntitiesByArea, groupOtherEntitiesByDomain, shouldRegenerateForRegistryChanges, } from "./device-sections.js?v=b10a1fb6f611f6f0";
import { getObzorLocale } from "./localization.js?v=b10a1fb6f611f6f0";
import { normalizeAreaSettings, normalizeGlobalSettings, refreshDashboard, resolveAreaSettings, } from "./settings.js?v=b10a1fb6f611f6f0";
import { createAreaSettingsAccessSection, createMainSection, createTileCard, createEntitySection, createAutomationsSection, } from "./sections.js?v=b10a1fb6f611f6f0";
const obzorWindow = window;
function localeKey(language) {
    return language.slice(0, 2);
}
const liveSettingsWatchers = new WeakMap();
function watchGlobalSettings(hass, dashboardPath, settings) {
    const connection = hass.connection;
    const existing = liveSettingsWatchers.get(connection);
    if (existing) {
        existing.dashboardPaths.add(dashboardPath);
        existing.signature = JSON.stringify(settings);
        return;
    }
    const watcher = {
        signature: JSON.stringify(settings),
        dashboardPaths: new Set([dashboardPath]),
    };
    liveSettingsWatchers.set(connection, watcher);
    void connection.subscribeMessage((message) => {
        const next = normalizeGlobalSettings(message);
        const signature = JSON.stringify(next);
        if (signature === watcher.signature)
            return;
        watcher.signature = signature;
        for (const path of watcher.dashboardPaths) {
            void refreshDashboard((message) => hass.callWS(message), path).catch((error) => {
                console.error("Unable to apply Obzor+ settings live", error);
            });
        }
    }, { type: "obzor_plus/subscribe_settings" }).catch((error) => {
        liveSettingsWatchers.delete(connection);
        console.error("Unable to subscribe to Obzor+ live settings", error);
    });
}
obzorWindow.customStrategies ??= [];
if (!obzorWindow.customStrategies.some((entry) => entry.type === "obzor_plus" && entry.strategyType === "dashboard")) {
    obzorWindow.customStrategies.push({
        type: "obzor_plus",
        name: "Обзор+",
        description: "Автоматические вкладки по комнатам",
        strategyType: "dashboard",
    });
}
class ObzorPlusDashboardStrategy extends HTMLElement {
    static async generate(config, hass) {
        const areas = Object.values(hass.areas ?? {});
        let globalSettings = normalizeGlobalSettings();
        try {
            globalSettings = normalizeGlobalSettings(await hass.callWS({ type: "obzor_plus/settings" }));
        }
        catch (error) {
            console.error("Unable to load Obzor+ settings", error);
        }
        watchGlobalSettings(hass, window.location.pathname.split("/").filter(Boolean)[0] === "lovelace"
            ? null
            : window.location.pathname.split("/").filter(Boolean)[0] ?? null, globalSettings);
        const visibleAreas = areas.filter((area) => !globalSettings.hidden_tabs.includes(area.area_id));
        const areaViews = createAreaViews(visibleAreas);
        const locale = getObzorLocale(hass.language);
        const automationAreas = await hass.callWS({
            type: "obzor_plus/automation_areas",
        });
        const standardEmptyText = hass.localize("ui.panel.lovelace.strategy.entities.no_entities") ||
            locale.emptySection;
        const views = areaViews.length > 0
            ? areaViews.map((areaView) => {
                const areaId = areaView.path;
                const areaOptions = config.area_options && typeof config.area_options === "object"
                    ? config.area_options[areaId]
                    : undefined;
                const areaSettings = resolveAreaSettings(globalSettings, normalizeAreaSettings(areaOptions));
                const grouped = groupEntitiesByArea(hass, areaId, automationAreas, areaSettings.hide_types);
                const sections = [];
                const sectionName = (key, fallback) => areaSettings.section_names[key]?.trim() || fallback;
                if (areaSettings.sections.main) {
                    sections.push(createMainSection([
                        {
                            type: "custom:obzor-plus-main-section",
                            areaId,
                            locale: localeKey(hass.language),
                            title: sectionName("main", locale.main),
                            emptyText: locale.emptyMain,
                            automationAreas,
                            minimizeCards: areaSettings.main_minimize_cards,
                            hiddenTypes: areaSettings.hide_types,
                            areaSettings: areaSettings,
                            grid_options: { columns: "full", rows: "auto" },
                        },
                    ]));
                }
                const addEntitySection = (key, title, entityIds) => {
                    if (!areaSettings.sections[key])
                        return;
                    if (areaSettings.hide_empty_sections &&
                        entityIds.length === 0)
                        return;
                    sections.push(createEntitySection(sectionName(key, title), entityIds, false, standardEmptyText, localeKey(hass.language)));
                };
                addEntitySection("lighting", locale.lighting, grouped.lighting);
                addEntitySection("sockets", locale.sockets, grouped.sockets);
                addEntitySection("mobile", locale.mobile, grouped.mobile);
                if (areaSettings.sections.automations) {
                    if (!areaSettings.hide_empty_sections ||
                        grouped.automations.length > 0) {
                        sections.push(createAutomationsSection(sectionName("automations", locale.automations), grouped.automations, standardEmptyText));
                    }
                }
                if (areaSettings.sections.other) {
                    if (!areaSettings.hide_empty_sections ||
                        grouped.other.length > 0) {
                        const otherGroups = groupOtherEntitiesByDomain(grouped.other);
                        sections.push({
                            cards: [
                                {
                                    type: "custom:obzor-other-section-card",
                                    title: sectionName("other", locale.other),
                                    emptyText: standardEmptyText,
                                    expandLabel: locale.expand,
                                    collapseLabel: locale.collapse,
                                    hiddenTypes: areaSettings.hide_types,
                                    groups: otherGroups.map(({ domain, entityIds }) => ({
                                        domain,
                                        cards: entityIds.map((entityId) => createTileCard(entityId, localeKey(hass.language))),
                                    })),
                                },
                            ],
                        });
                    }
                }
                if (!areaSettings.sections.main) {
                    sections.push(createAreaSettingsAccessSection(areaId, localeKey(hass.language), areaSettings));
                }
                return {
                    ...areaView,
                    type: "sections",
                    max_columns: 3,
                    sections,
                };
            })
            : [
                {
                    title: "Обзор+",
                    path: "obzor-plus",
                    cards: [],
                },
            ];
        views.push({
            title: "",
            path: "obzor-settings",
            icon: "mdi:cog",
            show_icon_and_title: true,
            type: "sections",
            max_columns: 3,
            cards: [],
            sections: [
                {
                    column_span: 12,
                    cards: [
                        {
                            type: "custom:obzor-plus-settings-card",
                            locale: localeKey(hass.language),
                        },
                    ],
                },
                {
                    column_span: 12,
                    background: { opacity: 50 },
                    cards: [
                        {
                            type: "custom:obzor-plus-unassigned-section-card",
                            locale: localeKey(hass.language),
                            title: locale.unassigned,
                            expandLabel: locale.expand,
                            collapseLabel: locale.collapse,
                        },
                    ],
                },
            ],
        });
        return { views };
    }
    static registryDependencies = ["areas", "entities", "devices"];
    static shouldRegenerate(_config, oldHass, newHass) {
        return shouldRegenerateForRegistryChanges(oldHass, newHass);
    }
    static async getConfigElement() {
        const element = document.createElement("obzor-plus-dashboard-editor");
        return element;
    }
    static getCreateSuggestions(hass) {
        return {
            title: hass.language.startsWith("ru") ? "Обзор+" : "Obzor+",
            icon: "mdi:view-dashboard",
        };
    }
}
customElements.define("ll-strategy-dashboard-obzor_plus", ObzorPlusDashboardStrategy);
