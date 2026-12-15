export interface ObzorArea {
  area_id: string;
  name: string;
  icon?: string | null;
}

export interface ObzorAreaView extends Record<string, unknown> {
  title: string;
  path: string;
  icon?: string;
  show_icon_and_title: true;
  cards: never[];
}

export function createAreaViews(areas: readonly ObzorArea[]): ObzorAreaView[] {
  return [...areas]
    .sort((left, right) => left.name.localeCompare(right.name))
    .map((area) => ({
      title: area.name,
      path: area.area_id,
      icon: area.icon ?? undefined,
      show_icon_and_title: true,
      cards: [],
    }));
}
