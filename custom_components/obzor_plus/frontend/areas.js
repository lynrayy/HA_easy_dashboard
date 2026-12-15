export function createAreaViews(areas) {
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
