import { createAreaViews } from "./areas.js";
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
        return {
            views: areaViews.length > 0
                ? areaViews
                : [
                    {
                        title: "Обзор+",
                        path: "obzor-plus",
                        cards: [
                            {
                                type: "markdown",
                                content: "",
                            },
                        ],
                    },
                ],
        };
    }
    static registryDependencies = ["areas"];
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
