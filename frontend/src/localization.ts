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
  enabled: string;
  disabled: string;
  unavailable: string;
  unknown: string;
  brightness: string;
  colorTemperature: string;
  color: string;
  saturation: string;
  whiteLightMode: string;
  rgbLightMode: string;
  lightCardName: string;
  lightCardDescription: string;
  outletCardName: string;
  outletCardDescription: string;
  lightCardEntity: string;
  outletCardEntity: string;
  selectEntity: string;
  turnOutletOn: string;
  turnOutletOff: string;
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
    enabled: "Включено",
    disabled: "Выключено",
    unavailable: "Недоступно",
    unknown: "Неизвестно",
    brightness: "Яркость",
    colorTemperature: "Цветовая температура",
    color: "Цвет",
    saturation: "Насыщенность",
    whiteLightMode: "Режим белого света",
    rgbLightMode: "Режим RGB",
    lightCardName: "Обзор+ — свет",
    lightCardDescription: "Карточка света с управлением яркостью и цветом",
    outletCardName: "Обзор+ — розетка",
    outletCardDescription: "Карточка розетки с переключателем и показаниями датчиков",
    lightCardEntity: "Свет",
    outletCardEntity: "Розетка",
    selectEntity: "Выберите устройство",
    turnOutletOn: "Включить розетку",
    turnOutletOff: "Выключить розетку",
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
    enabled: "On",
    disabled: "Off",
    unavailable: "Unavailable",
    unknown: "Unknown",
    brightness: "Brightness",
    colorTemperature: "Color temperature",
    color: "Color",
    saturation: "Saturation",
    whiteLightMode: "White light mode",
    rgbLightMode: "RGB mode",
    lightCardName: "Obzor+ Light",
    lightCardDescription: "Light card with brightness and color controls",
    outletCardName: "Obzor+ Outlet",
    outletCardDescription: "Outlet card with switch and sensor readings",
    lightCardEntity: "Light",
    outletCardEntity: "Outlet",
    selectEntity: "Select an entity",
    turnOutletOn: "Turn outlet on",
    turnOutletOff: "Turn outlet off",
  },
};

export function getObzorLocale(language: string): ObzorLocale {
  return translations[language.slice(0, 2)] ?? translations.en;
}
