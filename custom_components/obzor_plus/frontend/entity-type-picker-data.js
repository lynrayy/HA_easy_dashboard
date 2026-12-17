export function getEntityTypeName(type, localize, translations = {}) {
    const key = type.deviceClass
        ? `component.${type.domain}.entity_component.${type.deviceClass}.name`
        : `component.${type.domain}.title`;
    const translated = translations[key];
    if (translated)
        return translated;
    const localized = localize(key);
    return localized && localized !== key
        ? localized
        : type.deviceClass ?? type.domain;
}
export function getAvailableEntityTypes(states) {
    const domains = new Set();
    const classes = new Map();
    for (const state of Object.values(states)) {
        const [domain] = state.entity_id.split(".", 1);
        if (!domain)
            continue;
        domains.add(domain);
        const deviceClass = state.attributes.device_class;
        if (typeof deviceClass === "string" && deviceClass) {
            const domainClasses = classes.get(domain) ?? new Set();
            domainClasses.add(deviceClass);
            classes.set(domain, domainClasses);
        }
    }
    return [...domains]
        .sort((left, right) => left.localeCompare(right))
        .flatMap((domain) => [
        { key: domain, domain },
        ...[...(classes.get(domain) ?? [])]
            .sort((left, right) => left.localeCompare(right))
            .map((deviceClass) => ({
            key: `${domain}/${deviceClass}`,
            domain,
            deviceClass,
        })),
    ]);
}
