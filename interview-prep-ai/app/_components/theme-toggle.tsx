"use client";

export default function ThemeToggle() {
  function toggleTheme() {
    const root = document.documentElement;
    const theme = root.dataset.theme === "light" ? "dark" : "light";
    root.dataset.theme = theme;
    try {
      localStorage.setItem("kinetix-theme", theme);
    } catch {
      // The current page can still switch themes when storage is unavailable.
    }
  }

  return (
    <button type="button" onClick={toggleTheme} className="theme-toggle grid size-10 place-items-center rounded border border-border bg-surface hover:bg-surface-hover">
      <span className="to-light"><span aria-hidden="true">☀</span><span className="sr-only">Switch to Chalk theme</span></span>
      <span className="to-dark"><span aria-hidden="true">☾</span><span className="sr-only">Switch to Carbon theme</span></span>
    </button>
  );
}
