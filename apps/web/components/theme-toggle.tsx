"use client";
import { Icon } from "./icons";
import { setTheme } from "@/app/app/actions";

/** Flips light/dark at once on the page, then saves the choice in the theme cookie. */
export function ThemeToggle() {
  const flip = () => {
    const html = document.documentElement;
    const dark = html.dataset.theme ? html.dataset.theme === "dark" : matchMedia("(prefers-color-scheme: dark)").matches;
    const next = dark ? "light" : "dark";
    html.dataset.theme = next;
    const fd = new FormData();
    fd.set("theme", next);
    void setTheme(fd);
  };
  return (
    <button type="button" className="pill icon" onClick={flip} aria-label="Switch light or dark">
      <Icon name="moon" className="theme-moon" />
      <Icon name="sun" className="theme-sun" />
    </button>
  );
}
