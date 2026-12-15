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
    _hass: LovelaceHass
  ): Promise<LovelaceDashboardConfig> {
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
