import { t } from "./i18n/messages";

const themeKey = "times-tables:theme";
const root = document.documentElement;
const systemTheme = matchMedia("(prefers-color-scheme: dark)");
const toggle = document.querySelector<HTMLButtonElement>("#theme-toggle")!;

function isDark(): boolean {
  return root.dataset.theme ? root.dataset.theme === "dark" : systemTheme.matches;
}

function updateToggle(): void {
  const dark = isDark();
  toggle.setAttribute("aria-pressed", String(dark));
  toggle.setAttribute("aria-label", t("Dark mode"));
  toggle.title = t(dark ? "Dark mode" : "Light mode");
}

try {
  const saved = localStorage.getItem(themeKey);
  if (saved === "light" || saved === "dark") root.dataset.theme = saved;
} catch {
  // The system preference still works when storage is unavailable.
}

toggle.addEventListener("click", () => {
  const theme = isDark() ? "light" : "dark";
  root.dataset.theme = theme;
  updateToggle();
  try {
    localStorage.setItem(themeKey, theme);
  } catch {
    // Keep the selection for this page when storage is unavailable.
  }
});

systemTheme.addEventListener("change", updateToggle);
new MutationObserver(updateToggle).observe(root, {
  attributeFilter: ["lang"],
});
updateToggle();
