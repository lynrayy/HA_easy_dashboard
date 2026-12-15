export function createTileCard(entityId, includeBrightness = false) {
    const card = {
        type: "tile",
        entity: entityId,
        grid_options: { columns: 6, rows: 2 },
    };
    if (includeBrightness && entityId.startsWith("light.")) {
        card.features = [{ type: "light-brightness" }];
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
export function createEntitySection(title, entityIds, includeBrightness = false, emptyText) {
    return {
        cards: [
            createHeadingCard(title),
            ...entityIds.map((entityId) => createTileCard(entityId, includeBrightness)),
            ...(entityIds.length === 0 && emptyText
                ? [{ type: "markdown", content: emptyText }]
                : []),
        ],
    };
}
export function createAutomationsSection(title, entityIds, emptyText) {
    return {
        column_span: 12,
        background: true,
        cards: [
            createHeadingCard(title),
            ...entityIds.map((entityId) => createTileCard(entityId)),
            ...(entityIds.length === 0
                ? [{ type: "markdown", content: emptyText }]
                : []),
        ],
    };
}
