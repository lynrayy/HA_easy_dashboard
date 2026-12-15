"use strict";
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
    static async generate(_config, _hass) {
        return {
            views: [
                {
                    title: "Обзор+",
                    path: "obzor-plus",
                    cards: [],
                },
            ],
        };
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
