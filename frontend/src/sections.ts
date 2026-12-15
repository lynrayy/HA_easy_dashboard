export interface ObzorTileCard {
  type: "tile";
  entity: string;
  features?: Array<{ type: "light-brightness" }>;
  features_position?: "bottom";
  grid_options?: {
    columns: number | "full";
    rows: number | "auto";
    min_columns?: number;
    min_rows?: number;
  };
}

export interface ObzorHeadingCard {
  type: "heading";
  heading: string;
  icon?: string;
  heading_style: "title";
}

export interface ObzorMarkdownCard {
  type: "markdown";
  content: string;
}

export type ObzorCard =
  | ObzorTileCard
  | ObzorHeadingCard
  | ObzorMarkdownCard
  | Record<string, unknown>;

export function createTileCard(
  entityId: string,
  _locale?: string
): ObzorTileCard | Record<string, unknown> {
  return {
    type: "tile",
    entity: entityId,
    grid_options: { columns: 6, rows: 1, min_columns: 6, min_rows: 1 },
  };
}

export function createFavoriteTileCard(entityId: string): ObzorTileCard {
  const card: ObzorTileCard = {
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

export function createHeadingCard(
  heading: string,
  icon?: string
): ObzorHeadingCard {
  return {
    type: "heading",
    heading,
    ...(icon ? { icon } : {}),
    heading_style: "title",
  };
}

export function createMainSection(cards: ObzorCard[]): Record<string, unknown> {
  return {
    column_span: 12,
    background: {
      color: "green",
      opacity: 25,
    },
    cards,
  };
}

export function createEntitySection(
  title: string,
  entityIds: string[],
  _includeBrightness = false,
  emptyText?: string,
  locale?: string
): Record<string, unknown> {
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

export function createAutomationsSection(
  title: string,
  entityIds: string[],
  emptyText: string,
  locale?: string
): Record<string, unknown> {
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
