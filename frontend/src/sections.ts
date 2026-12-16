export interface ObzorTileCard {
  [key: string]: unknown;
  type: "tile";
  entity: string;
  features?: Array<{ type: string; [key: string]: unknown }>;
  features_position?: "bottom" | "inline";
  hide_state?: boolean;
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

export function createFavoriteCardConfig(entityId: string): Record<string, unknown> {
  if (entityId.startsWith("light.")) {
    return {
      type: "custom:obzor-plus-light-card",
      entity: entityId,
      grid_options: { columns: 7, rows: "auto", min_columns: 7 },
    };
  }
  if (entityId.startsWith("switch.")) {
    return {
      type: "custom:obzor-plus-outlet-card",
      entity: entityId,
      grid_options: { columns: 7, rows: "auto", min_columns: 7 },
    };
  }
  const card: ObzorTileCard = {
    type: "tile",
    entity: entityId,
    grid_options: { columns: 7, rows: "auto" },
  };
  if (entityId.startsWith("vacuum.")) {
    card.features = [
      { type: "vacuum-commands", commands: ["start_pause", "stop", "return_home"] },
    ];
    card.features_position = "bottom";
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
