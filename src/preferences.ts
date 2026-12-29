import { useSyncExternalStore } from "react";

export const accents = {
  Mint: "#00dec7",
  Sky: "#47baff",
  Sakura: "#ff83ac",
  Lavender: "#ae94ff",
};
export const speeds = { Slow: 46, Normal: 24, Fast: 14, Still: 0, Off: -1 };
export const strengths = { Subtle: 0.48, Normal: 1, Bold: 1.55 };
export const spacing = { Compact: 1, Relaxed: 0.965, Airy: 0.91 };
export const labels = [
  "Library",
  "Store",
  "Friends",
  "Downloads",
  "Settings",
  "Power",
] as const;
export type Label = (typeof labels)[number];
export const defaults = {
  enabled: true,
  snow: false,
  shortcuts: true,
  reduced: false,
  above: true,
  accent: "Mint",
  speed: "Normal",
  intensity: "Normal",
  spacing: "Relaxed",
  order: [...labels] as Label[],
  hidden: [] as Label[],
};
type Prefs = typeof defaults;
const key = "deckytide.preferences.v1";
export function normalize(raw: Partial<Prefs>): Prefs {
  const clean = { ...defaults };
  for (const k of ["enabled", "snow", "shortcuts", "reduced", "above"] as const)
    if (typeof raw[k] === "boolean") clean[k] = raw[k];
  for (const [k, options] of Object.entries({
    accent: accents,
    speed: speeds,
    intensity: strengths,
    spacing,
  })) {
    const name = k as "accent" | "speed" | "intensity" | "spacing";
    const value = raw[name];
    if (typeof value === "string" && Object.hasOwn(options, value))
      clean[name] = value;
  }
  for (const k of ["hidden", "order"] as const) {
    const items = raw[k];
    if (Array.isArray(items))
      clean[k] = [...new Set(items.filter((item) => labels.includes(item)))];
  }
  clean.order = [...new Set([...clean.order, ...labels])];
  return clean;
}
let current = defaults;
try {
  current = normalize(JSON.parse(localStorage.getItem(key) || "{}"));
} catch {
  /* Invalid storage uses defaults. */
}
const listeners = new Set<() => void>();
export function subscribe(fn: () => void) {
  listeners.add(fn);
  return () => {
    listeners.delete(fn);
  };
}
export function usePrefs() {
  return useSyncExternalStore(subscribe, () => current);
}
export function save(patch: Partial<Prefs>) {
  current = normalize({ ...current, ...patch });
  try {
    localStorage.setItem(key, JSON.stringify(current));
  } catch {
    console.warn("[DeckyTide] Session-only settings");
  }
  listeners.forEach((fn) => fn());
}
export function variables(p: Prefs) {
  const time = speeds[p.speed as keyof typeof speeds];
  return `:root {
    --dtide-bg:${p.snow ? "#f5fbfd" : "#000"};
    --dtide-fg:${p.snow ? "#17213a" : "#f6fcff"};
    --dtide-disc:${p.snow ? "#fff" : "#19283d"};
    --dtide-glyph:${p.snow ? "invert(1)" : "none"};
    --dtide-accent:${accents[p.accent as keyof typeof accents]};
    --dtide-size:${spacing[p.spacing as keyof typeof spacing]};
    --dtide-strength:${strengths[p.intensity as keyof typeof strengths]};
    --dtide-time:${time > 0 ? time : 24}s;
    --dtide-state:${p.reduced || time <= 0 ? "paused" : "running"};
    --dtide-layers:${time < 0 ? "none" : "block"};
    ${p.reduced ? "--dtide-transition:0s;--dtide-pulse:none;--dtide-lift:1;" : ""}
  }`;
}
export const getPrefs = () => current;
