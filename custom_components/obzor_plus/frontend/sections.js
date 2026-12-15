export function createTileCard(entityId, _locale) {
    return {
        type: "tile",
        entity: entityId,
        grid_options: { columns: 6, rows: 1, min_columns: 6, min_rows: 1 },
    };
}
export function createFavoriteTileCard(entityId) {
    const card = {
        type: "tile",
        entity: entityId,
        grid_options: { columns: 6, rows: 1, min_columns: 6, min_rows: 1 },
    };
    card.grid_options = { columns: 6, rows: 2 };
    card.features_position = "bottom";
    if (entityId.startsWith("light.")) {
        card.features = [{ type: "light-brightness" }];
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
