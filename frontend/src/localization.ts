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
  turnEntityOn: string;
  turnEntityOff: string;
  turnOutletOn: string;
  turnOutletOff: string;
  settings: string;
  hideEmptySections: string;
  sectionsTitle: string;
  hideTabs: string;
  hideDeviceTypes: string;
  unassigned: string;
  individualSettings: string;
  applyIndividualSettings: string;
  name: string;
  minimizeCards: string;
  configureView: string;
  hideIfEmpty: string;
  hideTypes: string;
  settingsSaveFailed: string;
  typePickerAdd: string;
  typePickerSearch: string;
  typePickerRemove: string;
  typePickerNoTypes: string;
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
    turnEntityOn: "Включить",
    turnEntityOff: "Выключить",
    turnOutletOn: "Включить розетку",
    turnOutletOff: "Выключить розетку",
    settings: "Настройки",
    hideEmptySections: "Скрывать секции, если нет устройств",
    sectionsTitle: "Секции:",
    hideTabs: "Скрыть вкладки:",
    hideDeviceTypes: "Скрывать типы устройств:",
    unassigned: "Неназначенные",
    individualSettings: "Индивидуальные настройки вкладки",
    applyIndividualSettings: "Применять индивидуальные настройки",
    name: "Название",
    minimizeCards: "Минимизировать карточки",
    configureView: "Настроить вид",
    hideIfEmpty: "Скрывать секции без устройств",
    hideTypes: "Скрывать типы:",
    settingsSaveFailed: "Не удалось сохранить настройки.",
    typePickerAdd: "Добавить",
    typePickerSearch: "Поиск",
    typePickerRemove: "Удалить",
    typePickerNoTypes: "Типы не найдены",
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
    turnEntityOn: "Turn on",
    turnEntityOff: "Turn off",
    turnOutletOn: "Turn outlet on",
    turnOutletOff: "Turn outlet off",
    settings: "Settings",
    hideEmptySections: "Hide sections when no devices",
    sectionsTitle: "Sections:",
    hideTabs: "Hide tabs:",
    hideDeviceTypes: "Hide device types:",
    unassigned: "Unassigned",
    individualSettings: "Individual tab settings",
    applyIndividualSettings: "Apply individual settings",
    name: "Name",
    minimizeCards: "Minimize cards",
    configureView: "Configure view",
    hideIfEmpty: "Hide sections without devices",
    hideTypes: "Hide types:",
    settingsSaveFailed: "Unable to save settings.",
    typePickerAdd: "Add",
    typePickerSearch: "Search",
    typePickerRemove: "Remove",
    typePickerNoTypes: "No types found",
  },
};

export function getObzorLocale(language: string): ObzorLocale {
  return translations[language.slice(0, 2)] ?? translations.en;
}
