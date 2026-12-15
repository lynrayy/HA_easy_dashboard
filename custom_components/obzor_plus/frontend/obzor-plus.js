import { createAreaViews } from "./areas.js";
import "./other-section-card.js";
import "./favorites.js";
import { groupEntitiesByArea } from "./device-sections.js";
import { getObzorLocale } from "./localization.js";
import { createMainSection, createTileCard, createEntitySection, createAutomationsSection, } from "./sections.js";
const obzorWindow = window;
function localeKey(language) {
    return language.slice(0, 2);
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
    static async generate(_config, hass) {
        const areas = Object.values(hass.areas ?? {});
        const areaViews = createAreaViews(areas);
        const locale = getObzorLocale(hass.language);
        const automationAreas = await hass.callWS({ type: "obzor_plus/automation_areas" });
        const standardEmptyText = hass.localize("ui.panel.lovelace.strategy.entities.no_entities") ||
            locale.emptySection;
        const views = areaViews.length > 0
            ? areaViews.map((areaView) => {
                const areaId = areaView.path;
                const grouped = groupEntitiesByArea(hass, areaId, automationAreas);
                const sections = [
                    createMainSection([
                        {
                            type: "custom:obzor-plus-main-section",
                            areaId,
                            locale: localeKey(hass.language),
                            title: locale.main,
                            emptyText: locale.emptyMain,
                            automationAreas,
                            grid_options: { columns: "full", rows: "auto" },
                        },
                    ]),
                ];
                sections.push(createEntitySection(locale.lighting, grouped.lighting, false, standardEmptyText, localeKey(hass.language)), createEntitySection(locale.sockets, grouped.sockets, false, standardEmptyText, localeKey(hass.language)), createEntitySection(locale.mobile, grouped.mobile, false, standardEmptyText, localeKey(hass.language)));
                sections.push(createAutomationsSection(locale.automations, grouped.automations, standardEmptyText));
                sections.push({
                    cards: [
                        {
                            type: "custom:obzor-other-section-card",
                            title: locale.other,
                            emptyText: standardEmptyText,
                            expandLabel: locale.expand,
                            collapseLabel: locale.collapse,
                            cards: grouped.other.map((entityId) => createTileCard(entityId, localeKey(hass.language))),
                        },
                    ],
                });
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
        return { views };
    }
    static registryDependencies = ["areas", "entities", "devices"];
    static shouldRegenerate(_config, oldHass, newHass) {
        return JSON.stringify(oldHass.areas ?? {}) !== JSON.stringify(newHass.areas ?? {});
    }
    static noEditor = true;
    static getCreateSuggestions(hass) {
        return {
            title: hass.language.startsWith("ru") ? "Обзор+" : "Obzor+",
            icon: "mdi:view-dashboard",
        };
    }
}
customElements.define("ll-strategy-dashboard-obzor_plus", ObzorPlusDashboardStrategy);
