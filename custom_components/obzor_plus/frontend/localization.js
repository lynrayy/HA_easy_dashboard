const translations = {
    ru: {
        main: "Главное",
        emptyMain: "Карточки не добавлены",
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
        lighting: "Lighting",
        sockets: "Outlets",
        mobile: "Mobile",
        automations: "Automations",
        other: "Other",
        expand: "Expand",
        collapse: "Collapse",
    },
};
export function getObzorLocale(language) {
    return translations[language.slice(0, 2)] ?? translations.en;
}
