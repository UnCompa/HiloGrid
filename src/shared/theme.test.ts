import { expect, test } from "bun:test";

test("public/theme.js: por defecto sigue al sistema y la preferencia guardada manda", async () => {
  const source = await Bun.file(new URL("../../public/theme.js", import.meta.url)).text();
  let stored: string | null = null;
  let onOsChange = () => {};
  const os = { matches: true, addEventListener: (_: string, fn: () => void) => (onOsChange = fn) };
  let dark: boolean | undefined;
  const meta = { content: "" };
  const window = {} as { hgTheme: { apply: () => void } };
  new Function("window", "matchMedia", "localStorage", "document", "addEventListener", "dispatchEvent", source)(
    window,
    () => os,
    { getItem: () => stored },
    { documentElement: { classList: { toggle: (_: string, on: boolean) => (dark = on) } }, querySelector: () => meta },
    () => {},
    () => {},
  );

  expect(dark).toBe(true);
  os.matches = false;
  onOsChange();
  expect(dark).toBe(false);
  stored = "dark";
  window.hgTheme.apply();
  expect(dark).toBe(true);
  stored = "light";
  os.matches = true;
  onOsChange();
  expect(dark).toBe(false);
});
