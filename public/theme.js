// Tema antes del primer pintado. Script clásico y en archivo aparte: bloquea el render y no exige
// 'unsafe-inline' si algún día se sirve una CSP. Es la única fuente de la resolución claro/oscuro.
(() => {
  const os = matchMedia("(prefers-color-scheme: dark)");
  const pref = () => localStorage.getItem("hg.theme") || "system";
  const isDark = (value) => value === "dark" || (value !== "light" && os.matches);
  const apply = () => {
    const dark = isDark(pref());
    document.documentElement.classList.toggle("dark", dark);
    document.querySelector('meta[name="color-scheme"]').content = dark ? "dark" : "light";
    // Los mismos valores que --bg-0 en src/styles/tokens.css
    document.querySelector('meta[name="theme-color"]').content = dark ? "#111113" : "#f9f9fb";
    dispatchEvent(new Event("hg:theme"));
  };
  window.hgTheme = { pref, isDark, apply };
  os.addEventListener("change", apply);
  addEventListener("storage", apply); // otra pestaña cambió la preferencia
  apply();
})();
