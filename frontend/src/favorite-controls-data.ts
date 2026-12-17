import type { ObzorGroupingHass } from "./device-sections.js";
import { getObzorLocale } from "./localization.js";

export type LightControlMode = "brightness" | "color_temp" | "hue" | "saturation";

export interface LightModeGroups {
  white: LightControlMode[];
  rgb: LightControlMode[];
}

export interface LightControlTarget {
  mode: LightControlMode;
  value: number;
  hue: number;
  saturation: number;
}

const COLOR_TEMP_WARM_RGB = [255, 154, 60] as const;
const COLOR_TEMP_NEUTRAL_RGB = [255, 240, 220] as const;
const COLOR_TEMP_COLD_RGB = [97, 181, 240] as const;
const LIGHT_HUE_BY_ENTITY = new Map<string, number>();

export function rememberLightHue(entityId: string, hue: number): void {
  if (Number.isFinite(hue)) {
    LIGHT_HUE_BY_ENTITY.set(entityId, ((hue % 360) + 360) % 360);
  }
}

export function currentLightHsColor(
  entityId: string,
  attributes: Record<string, unknown>
): [number, number] {
  const hs = attributes.hs_color;
  if (Array.isArray(hs) && hs.length >= 2) {
    const hue = Number(hs[0]);
    const saturation = Number(hs[1]);
    const knownHue = LIGHT_HUE_BY_ENTITY.get(entityId);
    if (Number.isFinite(hue) && Number.isFinite(saturation)) {
      if (saturation > 0 || knownHue === undefined) rememberLightHue(entityId, hue);
      return [saturation === 0 && knownHue !== undefined ? knownHue : hue, saturation];
    }
  }

  const rgb = Array.isArray(attributes.rgb_color)
    ? attributes.rgb_color
    : Array.isArray(attributes.rgbw_color)
      ? attributes.rgbw_color
      : Array.isArray(attributes.rgbww_color)
        ? attributes.rgbww_color
        : undefined;
  if (!rgb || rgb.length < 3) return [LIGHT_HUE_BY_ENTITY.get(entityId) ?? 0, 100];
  const [red, green, blue] = rgb.slice(0, 3).map(Number);
  const [hue, saturation] = rgbToHs(red, green, blue);
  if (saturation > 0) rememberLightHue(entityId, hue);
  return [saturation === 0 ? LIGHT_HUE_BY_ENTITY.get(entityId) ?? hue : hue, saturation];
}

export function lightAccentColor(
  hass: ObzorGroupingHass,
  entityId: string
): string | undefined {
  const stateObj = hass.states[entityId];
  if (!stateObj) return undefined;
  const attributes = stateObj.attributes;
  const colorMode = String(attributes.color_mode ?? "");

  if (colorMode === "color_temp") {
    const kelvin = Number(attributes.color_temp_kelvin);
    if (Number.isFinite(kelvin)) {
      return colorTemperatureAccent(kelvin, attributes);
    }
  }

  const hs = attributes.hs_color;
  if (Array.isArray(hs) && hs.length >= 2) {
    const saturation = Number(hs[1]);
    if (Number.isFinite(saturation)) {
      return rgbToHex(hsToRgb(Number(hs[0]), saturation));
    }
  }

  const rgb =
    colorMode === "rgbw" && Array.isArray(attributes.rgbw_color)
      ? attributes.rgbw_color
      : colorMode === "rgbww" && Array.isArray(attributes.rgbww_color)
        ? attributes.rgbww_color
        : attributes.rgb_color ?? attributes.rgbw_color ?? attributes.rgbww_color;
  if (
    Array.isArray(rgb) &&
    rgb.length >= 3 &&
    rgb.slice(0, 3).every((value) => Number.isFinite(Number(value)))
  ) {
    return rgbToHex(rgb.slice(0, 3).map((value) => Number(value)));
  }

  return undefined;
}

export function lightControlPreviewAccent(
  target: LightControlTarget,
  attributes: Record<string, unknown>
): string | undefined {
  if (target.mode === "brightness") return undefined;
  if (target.mode === "color_temp") {
    return colorTemperatureAccent(target.value, attributes);
  }
  const hue = target.mode === "hue" ? target.value : target.hue;
  const saturation =
    target.mode === "saturation" ? target.value : target.saturation;
  return rgbToHex(hsToRgb(hue, saturation));
}

export function lightControlTargetMatchesState(
  entityId: string,
  target: LightControlTarget,
  attributes: Record<string, unknown>
): boolean {
  if (target.mode === "brightness") {
    const brightness = Number(attributes.brightness);
    return Number.isFinite(brightness) &&
      Math.abs((brightness * 100) / 255 - target.value) <= 2;
  }
  if (target.mode === "color_temp") {
    const kelvin = Number(attributes.color_temp_kelvin);
    return Number.isFinite(kelvin) &&
      Math.abs(kelvin - target.value) <= Math.max(75, target.value * 0.02);
  }

  const [hue, saturation] = currentLightHsColor(entityId, attributes);
  const targetHue = target.mode === "hue" ? target.value : target.hue;
  const targetSaturation =
    target.mode === "saturation" ? target.value : target.saturation;
  return Math.abs(saturation - targetSaturation) <= 5 &&
    (targetSaturation <= 5 || hueDistance(hue, targetHue) <= 5);
}

function colorTemperatureAccent(
  kelvin: number,
  attributes: Record<string, unknown>
): string {
  const minKelvin = Number(attributes.min_color_temp_kelvin) || 2000;
  const maxKelvin = Number(attributes.max_color_temp_kelvin) || 6500;
  const ratio = maxKelvin === minKelvin
    ? 0
    : Math.min(1, Math.max(0, (kelvin - minKelvin) / (maxKelvin - minKelvin)));
  const neutralPoint = 0.35;
  const start = ratio < neutralPoint ? COLOR_TEMP_WARM_RGB : COLOR_TEMP_NEUTRAL_RGB;
  const end = ratio < neutralPoint ? COLOR_TEMP_NEUTRAL_RGB : COLOR_TEMP_COLD_RGB;
  const segmentRatio = ratio < neutralPoint
    ? ratio / neutralPoint
    : (ratio - neutralPoint) / (1 - neutralPoint);
  return rgbToHex(
    start.map((channel, index) =>
      Math.round(channel + (end[index] - channel) * segmentRatio)
    )
  );
}

function hsToRgb(hue: number, saturation: number): number[] {
  const chroma = saturation / 100;
  const x = chroma * (1 - Math.abs(((hue / 60) % 2) - 1));
  const section = Math.floor(hue / 60) % 6;
  const channels =
    section === 0 ? [chroma, x, 0] :
    section === 1 ? [x, chroma, 0] :
    section === 2 ? [0, chroma, x] :
    section === 3 ? [0, x, chroma] :
    section === 4 ? [x, 0, chroma] : [chroma, 0, x];
  const offset = 1 - chroma;
  return channels.map((channel) => Math.round((channel + offset) * 255));
}

function rgbToHex(rgb: number[]): string {
  return `#${rgb
    .map((channel) => Math.max(0, Math.min(255, Math.round(channel))).toString(16).padStart(2, "0"))
    .join("")}`;
}

function rgbToHs(red: number, green: number, blue: number): [number, number] {
  const r = red / 255;
  const g = green / 255;
  const b = blue / 255;
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const delta = max - min;
  let hue = 0;
  if (delta !== 0) {
    if (max === r) hue = 60 * (((g - b) / delta) % 6);
    else if (max === g) hue = 60 * ((b - r) / delta + 2);
    else hue = 60 * ((r - g) / delta + 4);
  }
  if (hue < 0) hue += 360;
  return [hue, max === 0 ? 0 : (delta / max) * 100];
}

function hueDistance(first: number, second: number): number {
  const distance = Math.abs(first - second) % 360;
  return Math.min(distance, 360 - distance);
}

const RGB_COLOR_MODES = new Set(["hs", "xy", "rgb", "rgbw", "rgbww"]);
const BRIGHTNESS_MODES = new Set([
  "brightness",
  "color_temp",
  "hs",
  "xy",
  "rgb",
  "rgbw",
  "rgbww",
  "white",
]);
const WHITE_CHANNEL_MODES = new Set(["rgbw", "rgbww", "white"]);

export function getSupportedLightModes(
  attributes: Record<string, unknown>
): LightControlMode[] {
  const groups = getLightModeGroups(attributes);
  return [...groups.white, ...groups.rgb];
}

export function getLightModeGroups(
  attributes: Record<string, unknown>
): LightModeGroups {
  const supported = Array.isArray(attributes.supported_color_modes)
    ? attributes.supported_color_modes.map(String)
    : [];
  const supportsRgb = supported.some((mode) => RGB_COLOR_MODES.has(mode));
  const supportsBrightness = supported.some((mode) =>
    BRIGHTNESS_MODES.has(mode)
  );
  const white: LightControlMode[] = [];
  const rgb: LightControlMode[] = [];

  if (supported.includes("color_temp")) {
    if (supportsBrightness) white.push("brightness");
    white.push("color_temp");
  } else if (
    supportsBrightness &&
    (!supportsRgb || supported.some((mode) => WHITE_CHANNEL_MODES.has(mode)))
  ) {
    white.push("brightness");
  }
  if (supportsRgb) rgb.push("hue", "saturation");
  return { white, rgb };
}

export function nextLightControlMode(
  group: "white" | "rgb",
  current: LightControlMode,
  groups: LightModeGroups
): LightControlMode {
  const modes = groups[group];
  if (modes.length < 2) return modes[0] ?? current;
  const currentIndex = modes.indexOf(current);
  return modes[(currentIndex + 1) % modes.length];
}

interface OutletHass extends ObzorGroupingHass {
  language: string;
}

export function outletDetailsText(hass: OutletHass, entityId: string): string {
  const stateObj = hass.states[entityId];
  if (!stateObj) return "";
  const locale = getObzorLocale(hass.language);
  const parts = [
    stateObj.state === "on"
      ? locale.enabled
      : stateObj.state === "off"
        ? locale.disabled
        : stateObj.state === "unavailable"
          ? locale.unavailable
          : stateObj.state === "unknown"
            ? locale.unknown
            : stateObj.state,
  ];
  return [...parts, ...outletReadings(hass, entityId)].join(" · ");
}

export function outletReadingsText(hass: OutletHass, entityId: string): string {
  return outletReadings(hass, entityId).join(" · ");
}

function outletReadings(hass: OutletHass, entityId: string): string[] {
  const deviceId = hass.entities?.[entityId]?.device_id;
  if (!deviceId) return [];

  let voltage: string | undefined;
  let power: string | undefined;
  for (const [sensorId, entry] of Object.entries(hass.entities ?? {})) {
    if (entry.device_id !== deviceId || !sensorId.startsWith("sensor.")) continue;
    if (entry.hidden || entry.disabled_by) continue;
    const sensor = hass.states[sensorId];
    if (!sensor || sensor.state === "unavailable" || sensor.state === "unknown") continue;
    const details = sensor.attributes;
    const unit = String(details.unit_of_measurement ?? "").toLowerCase();
    const deviceClass = String(details.device_class ?? "").toLowerCase();
    const value = Number(sensor.state);
    if (!Number.isFinite(value)) continue;

    if (
      !voltage &&
      (deviceClass === "voltage" || ["v", "volt", "volts"].includes(unit))
    ) {
      voltage = `${formatSensorValue(value, hass.language)}v`;
    } else if (
      !power &&
      (deviceClass === "power" || ["w", "watt", "watts", "kw"].includes(unit))
    ) {
      const watts = unit === "kw" ? value * 1000 : value;
      power = `${formatSensorValue(watts, hass.language)}w`;
    }
  }
  return [voltage, power].filter((value): value is string => !!value);
}

function formatSensorValue(value: number, language: string): string {
  return new Intl.NumberFormat(language, { maximumFractionDigits: 1 }).format(value);
}
