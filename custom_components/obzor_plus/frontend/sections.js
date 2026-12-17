export function createTileCard(entityId, _locale) {
    return {
        type: "tile",
        entity: entityId,
        grid_options: { columns: 6, rows: 1, min_columns: 6, min_rows: 1 },
    };
}
export function createFavoriteCardConfig(entityId, minimize = false) {
    if (minimize) {
        const card = {
            type: "tile",
            entity: entityId,
            grid_options: { columns: 6, rows: 1, min_columns: 6, min_rows: 1 },
        };
        if (entityId.startsWith("light.") || entityId.startsWith("switch.")) {
            card.icon_tap_action = { action: "toggle" };
        }
        return card;
    }
    if (entityId.startsWith("light.")) {
        return {
            type: "custom:obzor-plus-light-card",
            entity: entityId,
            grid_options: { columns: 6, rows: "auto", min_columns: 6 },
        };
    }
    if (entityId.startsWith("switch.")) {
        return {
            type: "custom:obzor-plus-outlet-card",
            entity: entityId,
            grid_options: { columns: 6, rows: "auto", min_columns: 6 },
        };
    }
    const domain = entityId.split(".", 1)[0];
    const card = {
        type: "tile",
        entity: entityId,
        grid_options: { columns: 6, rows: "auto", min_columns: 6 },
    };
    const featureByDomain = {
        cover: "cover-open-close",
        climate: "target-temperature",
        water_heater: "target-temperature",
        fan: "fan-speed",
        alarm_control_panel: "alarm-modes",
        lock: "lock-commands",
    };
    const feature = featureByDomain[domain];
    if (feature)
        card.features = [{ type: feature }];
    if (entityId.startsWith("vacuum.")) {
        card.grid_options = { columns: 7, rows: "auto" };
        card.features = [
            { type: "vacuum-commands", commands: ["start_pause", "stop", "return_home"] },
        ];
        card.features_position = "bottom";
    }
    return card;
}
export function createHeadingCard(heading, icon) {
    return {
        type: "heading",
        heading,
        ...(icon ? { icon } : {}),
        heading_style: "title",
    };
}
export function createMainSection(cards) {
    return {
        column_span: 12,
        background: {
            color: "green",
            opacity: 25,
        },
        cards,
    };
}
export function createAreaSettingsAccessSection(areaId, locale, areaSettings) {
    return {
        type: "grid",
        cards: [
            {
                type: "custom:obzor-plus-main-section",
                areaId,
                locale,
                title: "",
                emptyText: "",
                settingsOnly: true,
                areaSettings,
                grid_options: { columns: "full", rows: "auto" },
            },
        ],
    };
}
export function createEntitySection(title, entityIds, _includeBrightness = false, emptyText, locale) {
    return {
        type: "grid",
        cards: [
            createHeadingCard(title),
            ...entityIds.map((entityId) => createTileCard(entityId, locale)),
            ...(entityIds.length === 0 && emptyText
                ? [{ type: "markdown", content: emptyText }]
                : []),
        ],
    };
}
export function createAutomationsSection(title, entityIds, emptyText, locale) {
    return {
        column_span: 12,
        background: true,
        cards: [
            createHeadingCard(title),
            ...entityIds.map((entityId) => createTileCard(entityId, locale)),
            ...(entityIds.length === 0
                ? [{ type: "markdown", content: emptyText }]
                : []),
        ],
    };
}
