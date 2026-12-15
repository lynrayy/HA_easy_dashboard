import { createAreaViews } from "./areas.js";
import "./other-section-card.js";
import { groupEntitiesByArea } from "./device-sections.js";
import { getObzorLocale } from "./localization.js";
import { createHeadingCard, createMainSection, createTileCard, createEntitySection, createAutomationsSection, } from "./sections.js";
const obzorWindow = window;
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
                        createHeadingCard(locale.main),
                        createHeadingCard(locale.emptyMain, "mdi:emoticon-sad"),
                    ]),
                ];
                sections.push(createEntitySection(locale.lighting, grouped.lighting, false, standardEmptyText), createEntitySection(locale.sockets, grouped.sockets, false, standardEmptyText), createEntitySection(locale.mobile, grouped.mobile, false, standardEmptyText));
                sections.push(createAutomationsSection(locale.automations, grouped.automations, standardEmptyText));
                sections.push({
                    cards: [
                        {
                            type: "custom:obzor-other-section-card",
                            title: locale.other,
                            emptyText: standardEmptyText,
                            expandLabel: locale.expand,
                            collapseLabel: locale.collapse,
                            cards: grouped.other.map((entityId) => createTileCard(entityId)),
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
