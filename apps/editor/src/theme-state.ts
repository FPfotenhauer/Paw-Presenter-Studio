import { ref, type Ref } from "vue";
import { THEME_STORAGE_KEY, nextPreference, parsePreference, resolveTheme, type ThemePreference } from "./theme";

const query = "(prefers-color-scheme: dark)";
const preference: Ref<ThemePreference> = ref("system");

function readStored(): ThemePreference {
  try {
    return parsePreference(localStorage.getItem(THEME_STORAGE_KEY));
  } catch {
    return "system"; // Speicher gesperrt: Systemvorgabe verwenden
  }
}

function apply(): void {
  const dark = typeof matchMedia === "function" && matchMedia(query).matches;
  document.documentElement.dataset.theme = resolveTheme(preference.value, dark);
}

/** Vor dem Mounten aufrufen, damit kein Aufblitzen im falschen Schema entsteht. */
export function initTheme(): void {
  preference.value = readStored();
  apply();
  if (typeof matchMedia === "function") matchMedia(query).addEventListener("change", apply);
}

export function useTheme(): { preference: Ref<ThemePreference>; cycle: () => void } {
  function cycle(): void {
    preference.value = nextPreference(preference.value);
    try {
      localStorage.setItem(THEME_STORAGE_KEY, preference.value);
    } catch {
      /* Präferenz gilt nur für diese Sitzung */
    }
    apply();
  }
  return { preference, cycle };
}
