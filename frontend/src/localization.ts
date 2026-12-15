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
  },
};

export function getObzorLocale(language: string): ObzorLocale {
  return translations[language.slice(0, 2)] ?? translations.en;
}
