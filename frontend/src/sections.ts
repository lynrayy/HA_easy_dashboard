export interface ObzorTileCard {
  type: "tile";
  entity: string;
  features?: Array<{ type: "light-brightness" }>;
  features_position?: "bottom";
  grid_options?: { columns: number; rows: number };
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
  includeBrightness = false
): ObzorTileCard {
  const card: ObzorTileCard = {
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
