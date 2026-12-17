import { createAreaViews } from "./areas.js";
import "./favorite-cards.js";
import "./other-section-card.js";
import "./favorites.js";
import "./settings-card.js";
import "./settings-editor.js";
import "./entity-type-picker.js";
import "./unassigned-section-card.js";
import {
  groupEntitiesByArea,
  groupOtherEntitiesByDomain,
  shouldRegenerateForRegistryChanges,
} from "./device-sections.js";
import { getObzorLocale } from "./localization.js";
import {
  normalizeAreaSettings,
  normalizeGlobalSettings,
  refreshDashboard,
  resolveAreaSettings,
  type ObzorSectionKey,
} from "./settings.js";
import {
  createAreaSettingsAccessSection,
  createMainSection,
  createTileCard,
  createEntitySection,
  createAutomationsSection,
} from "./sections.js";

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
  localize: (key: string) => string;
  callWS: (message: Record<string, unknown>) => Promise<Record<string, unknown>>;
  connection: {
    subscribeMessage<T>(
      callback: (message: T) => void,
      message: Record<string, unknown>
    ): Promise<() => Promise<void>>;
  };
  areas?: Record<string, { area_id: string; name: string; icon?: string | null }>;
  states: Record<string, { entity_id: string; state: string; attributes: Record<string, unknown> }>;
  entities?: Record<string, any>;
  devices?: Record<string, any>;
}

interface LovelaceDashboardConfig {
  views: Array<Record<string, unknown>>;
}

const obzorWindow = window as ObzorWindow;

function localeKey(language: string): string {
  return language.slice(0, 2);
}

interface LiveSettingsWatcher {
  signature: string;
  dashboardPaths: Set<string | null>;
}

const liveSettingsWatchers = new WeakMap<object, LiveSettingsWatcher>();

function watchGlobalSettings(
  hass: LovelaceHass,
  dashboardPath: string | null,
  settings: ReturnType<typeof normalizeGlobalSettings>
): void {
  const connection = hass.connection;
  const existing = liveSettingsWatchers.get(connection);
  if (existing) {
    existing.dashboardPaths.add(dashboardPath);
    existing.signature = JSON.stringify(settings);
    return;
  }

  const watcher: LiveSettingsWatcher = {
    signature: JSON.stringify(settings),
    dashboardPaths: new Set([dashboardPath]),
  };
  liveSettingsWatchers.set(connection, watcher);
  void connection.subscribeMessage<Record<string, unknown>>(
    (message) => {
      const next = normalizeGlobalSettings(message);
      const signature = JSON.stringify(next);
      if (signature === watcher.signature) return;
      watcher.signature = signature;
      for (const path of watcher.dashboardPaths) {
        void refreshDashboard(
          (message) => hass.callWS(message),
          path
        ).catch((error: unknown) => {
          console.error("Unable to apply Obzor+ settings live", error);
        });
      }
    },
    { type: "obzor_plus/subscribe_settings" }
  ).catch((error: unknown) => {
    liveSettingsWatchers.delete(connection);
    console.error("Unable to subscribe to Obzor+ live settings", error);
  });
}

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
    config: Record<string, unknown>,
    hass: LovelaceHass
  ): Promise<LovelaceDashboardConfig> {
    const areas = Object.values(hass.areas ?? {});
    let globalSettings = normalizeGlobalSettings();
    try {
      globalSettings = normalizeGlobalSettings(
        await hass.callWS({ type: "obzor_plus/settings" })
      );
    } catch (error) {
      console.error("Unable to load Obzor+ settings", error);
    }
    watchGlobalSettings(
      hass,
      window.location.pathname.split("/").filter(Boolean)[0] === "lovelace"
        ? null
        : window.location.pathname.split("/").filter(Boolean)[0] ?? null,
      globalSettings
    );
    const visibleAreas = areas.filter(
      (area) => !globalSettings.hidden_tabs.includes(area.area_id)
    );
    const areaViews = createAreaViews(visibleAreas);
    const locale = getObzorLocale(hass.language);
    const automationAreas = await hass.callWS({
      type: "obzor_plus/automation_areas",
    }) as Record<string, string[]>;
    const standardEmptyText =
      hass.localize("ui.panel.lovelace.strategy.entities.no_entities") ||
      locale.emptySection;

    const views =
      areaViews.length > 0
        ? areaViews.map((areaView) => {
            const areaId = areaView.path;
            const areaOptions =
              config.area_options && typeof config.area_options === "object"
                ? (config.area_options as Record<string, Record<string, unknown>>)[areaId]
                : undefined;
            const areaSettings = resolveAreaSettings(
              globalSettings,
              normalizeAreaSettings(areaOptions)
            );
            const grouped = groupEntitiesByArea(
              hass,
              areaId,
              automationAreas,
              areaSettings.hide_types
            );

            const sections: Array<Record<string, unknown>> = [];
            const sectionName = (key: ObzorSectionKey, fallback: string) =>
              areaSettings.section_names[key]?.trim() || fallback;

            if (areaSettings.sections.main) {
              sections.push(
                createMainSection([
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
                ])
              );
            }

            const addEntitySection = (
              key: ObzorSectionKey,
              title: string,
              entityIds: string[]
            ) => {
              if (!areaSettings.sections[key]) return;
              if (
                areaSettings.hide_empty_sections &&
                entityIds.length === 0
              ) return;
              sections.push(
                createEntitySection(
                  sectionName(key, title),
                  entityIds,
                  false,
                  standardEmptyText,
                  localeKey(hass.language)
                )
              );
            };

            addEntitySection("lighting", locale.lighting, grouped.lighting);
            addEntitySection("sockets", locale.sockets, grouped.sockets);
            addEntitySection("mobile", locale.mobile, grouped.mobile);

            if (areaSettings.sections.automations) {
              if (
                !areaSettings.hide_empty_sections ||
                grouped.automations.length > 0
              ) {
                sections.push(
                  createAutomationsSection(
                    sectionName("automations", locale.automations),
                    grouped.automations,
                    standardEmptyText
                  )
                );
              }
            }

            if (areaSettings.sections.other) {
              if (
                !areaSettings.hide_empty_sections ||
                grouped.other.length > 0
              ) {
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
                        cards: entityIds.map((entityId) =>
                          createTileCard(entityId, localeKey(hass.language))
                        ),
                      })),
                    },
                  ],
                });
              }
            }

            if (!areaSettings.sections.main) {
              sections.push(
                createAreaSettingsAccessSection(
                  areaId,
                  localeKey(hass.language),
                  areaSettings
                )
              );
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
  static shouldRegenerate(
    _config: Record<string, unknown>,
    oldHass: LovelaceHass,
    newHass: LovelaceHass
  ): boolean {
    return shouldRegenerateForRegistryChanges(oldHass, newHass);
  }

  static async getConfigElement(): Promise<HTMLElement> {
    const element = document.createElement("obzor-plus-dashboard-editor");
    return element;
  }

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
