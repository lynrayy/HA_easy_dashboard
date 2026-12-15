import { createAreaViews } from "./areas.js";

interface CustomStrategyEntry {
  type: string;
  name: string;
  description: string;
  strategyType: "dashboard";
}

interface ObzorWindow extends Window {
  customStrategies?: CustomStrategyEntry[];
}

interface LovelaceHass {
  language: string;
  areas?: Record<string, { area_id: string; name: string; icon?: string | null }>;
}

interface LovelaceDashboardConfig {
  views: Array<Record<string, unknown>>;
}

const obzorWindow = window as ObzorWindow;

obzorWindow.customStrategies ??= [];

if (
  !obzorWindow.customStrategies.some(
    (entry) => entry.type === "obzor_plus" && entry.strategyType === "dashboard"
  )
) {
  obzorWindow.customStrategies.push({
    type: "obzor_plus",
    name: "Обзор+",
    description: "Автоматические вкладки по комнатам",
    strategyType: "dashboard",
  });
}

class ObzorPlusDashboardStrategy extends HTMLElement {
  static async generate(
    _config: Record<string, unknown>,
    hass: LovelaceHass
  ): Promise<LovelaceDashboardConfig> {
    const areas = Object.values(hass.areas ?? {});
    const areaViews = createAreaViews(areas);

    return {
      views:
        areaViews.length > 0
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
  static shouldRegenerate(
    _config: Record<string, unknown>,
    oldHass: LovelaceHass,
    newHass: LovelaceHass
  ): boolean {
    return JSON.stringify(oldHass.areas ?? {}) !== JSON.stringify(newHass.areas ?? {});
  }

  static noEditor = true;

  static getCreateSuggestions(hass: LovelaceHass) {
    return {
      title: hass.language.startsWith("ru") ? "Обзор+" : "Obzor+",
      icon: "mdi:view-dashboard",
    };
  }
}

customElements.define(
  "ll-strategy-dashboard-obzor_plus",
  ObzorPlusDashboardStrategy
);
