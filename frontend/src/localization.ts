export interface ObzorLocale {
  main: string;
  emptyMain: string;
  emptySection: string;
  lighting: string;
  sockets: string;
  mobile: string;
  automations: string;
  other: string;
  expand: string;
  collapse: string;
  addFavorite: string;
  removeFavorite: string;
  favoritesTitle: string;
  favoritesIn: string;
  devices: string;
  manageFavorites: string;
  close: string;
}

const translations: Record<string, ObzorLocale> = {
  ru: {
    main: "Главное",
    emptyMain: "Карточки не добавлены",
    emptySection: "Объектов, соответствующих этому разделу, не найдено.",
    lighting: "Освещение",
    sockets: "Розетки",
    mobile: "Мобильные",
    automations: "Автоматизации",
    other: "Остальные",
    expand: "Развернуть",
    collapse: "Свернуть",
    addFavorite: "В избранное",
    removeFavorite: "Убрать из избранного",
    favoritesTitle: "Избранное",
    favoritesIn: "В избранном:",
    devices: "Устройства:",
    manageFavorites: "Управление избранным",
    close: "Закрыть",
  },
  en: {
    main: "Main",
    emptyMain: "Cards have not been added",
    emptySection: "No objects matching this section were found.",
    lighting: "Lighting",
    sockets: "Outlets",
    mobile: "Mobile",
    automations: "Automations",
    other: "Other",
    expand: "Expand",
    collapse: "Collapse",
    addFavorite: "Add to favorites",
    removeFavorite: "Remove from favorites",
    favoritesTitle: "Favorites",
    favoritesIn: "In favorites:",
    devices: "Devices:",
    manageFavorites: "Manage favorites",
    close: "Close",
  },
};

export function getObzorLocale(language: string): ObzorLocale {
  return translations[language.slice(0, 2)] ?? translations.en;
}
