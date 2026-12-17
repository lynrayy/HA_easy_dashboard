export interface ObzorEntityType {
  key: string;
  domain: string;
  deviceClass?: string;
}

export function getEntityTypeName(
  type: ObzorEntityType,
  localize: (key: string) => string,
  translations: Record<string, string> = {}
): string {
  const key = type.deviceClass
    ? `component.${type.domain}.entity_component.${type.deviceClass}.name`
    : `component.${type.domain}.title`;
  const translated = translations[key];
  if (translated) return translated;

  const localized = localize(key);
  return localized && localized !== key
    ? localized
    : type.deviceClass ?? type.domain;
}

export function getAvailableEntityTypes(
  states: Record<
    string,
    { entity_id: string; attributes: Record<string, unknown> }
  >
): ObzorEntityType[] {
  const domains = new Set<string>();
  const classes = new Map<string, Set<string>>();
  for (const state of Object.values(states)) {
    const [domain] = state.entity_id.split(".", 1);
    if (!domain) continue;
    domains.add(domain);
    const deviceClass = state.attributes.device_class;
    if (typeof deviceClass === "string" && deviceClass) {
      const domainClasses = classes.get(domain) ?? new Set<string>();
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
