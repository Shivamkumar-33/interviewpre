try {
  if (localStorage.getItem("kinetix-theme") === "light") {
    document.documentElement.dataset.theme = "light";
  }
} catch {
  // Carbon is the default when browser storage is unavailable.
}
