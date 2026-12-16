import { createAreaViews } from "./areas.js?v=a46af252f478db68";
import "./favorite-cards.js?v=a46af252f478db68";
import "./other-section-card.js?v=a46af252f478db68";
import "./favorites.js?v=a46af252f478db68";
import { groupEntitiesByArea, groupOtherEntitiesByDomain, shouldRegenerateForRegistryChanges, } from "./device-sections.js?v=a46af252f478db68";
import { getObzorLocale } from "./localization.js?v=a46af252f478db68";
import { createMainSection, createTileCard, createEntitySection, createAutomationsSection, } from "./sections.js?v=a46af252f478db68";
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
                const otherGroups = groupOtherEntitiesByDomain(grouped.other);
                sections.push({
                    cards: [
                        {
                            type: "custom:obzor-other-section-card",
                            title: locale.other,
                            emptyText: standardEmptyText,
                            expandLabel: locale.expand,
                            collapseLabel: locale.collapse,
                            groups: otherGroups.map(({ domain, entityIds }) => ({
                                domain,
                                cards: entityIds.map((entityId) => createTileCard(entityId, localeKey(hass.language))),
                            })),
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
        return shouldRegenerateForRegistryChanges(oldHass, newHass);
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
