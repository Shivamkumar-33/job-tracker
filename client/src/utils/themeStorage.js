export const THEME_STORAGE_KEY = "roleward-theme";
const LEGACY_THEME_STORAGE_KEY = "shortlist-theme";

export function readSavedTheme() {
  return (
    window.localStorage.getItem(THEME_STORAGE_KEY) ??
    window.localStorage.getItem(LEGACY_THEME_STORAGE_KEY)
  );
}
