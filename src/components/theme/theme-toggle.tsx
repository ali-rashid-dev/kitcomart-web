"use client";

import { Monitor, Moon, Sun } from "lucide-react";
import { useThemePreference, type ThemeMode } from "./theme-provider";

const modes: ThemeMode[] = ["system", "light", "dark"];
const iconByMode = {
  system: Monitor,
  light: Sun,
  dark: Moon,
} satisfies Record<ThemeMode, typeof Monitor>;
const labelByMode = {
  system: "System",
  light: "Light",
  dark: "Dark",
} satisfies Record<ThemeMode, string>;

export function ThemeToggle() {
  const { mode, setMode } = useThemePreference();
  const nextMode = modes[(modes.indexOf(mode) + 1) % modes.length];
  const Icon = iconByMode[mode];

  return (
    <button
      type="button"
      aria-label={`Theme: ${labelByMode[mode]}. Switch to ${labelByMode[nextMode]}.`}
      title={`Theme: ${labelByMode[mode]}`}
      onClick={() => setMode(nextMode)}
      className="inline-flex size-10 items-center justify-center rounded-xl border border-border bg-surface text-text-secondary transition-colors hover:bg-accent hover:text-text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
    >
      <Icon aria-hidden="true" className="size-4" />
    </button>
  );
}
