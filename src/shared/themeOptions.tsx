import { t } from "./i18n";
import { IconDark, IconLight, IconSystem } from "./icons";
import { setTheme, useTheme } from "./theme";

/** Props del selector de tema, para <Picker> o una sección de <Menu>. */
export const useThemeChoice = () => ({
  label: t.theme.label,
  value: useTheme(),
  options: [
    { value: "light", label: t.theme.light, icon: <IconLight /> },
    { value: "dark", label: t.theme.dark, icon: <IconDark /> },
    { value: "system", label: t.theme.system, icon: <IconSystem /> },
  ] as const,
  onChange: setTheme,
});
