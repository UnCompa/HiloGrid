import { IconDark, IconLight, IconSystem } from "./icons";
import { setTheme, useTheme } from "./theme";

const THEMES = [
  { value: "light", label: "Claro", icon: <IconLight /> },
  { value: "dark", label: "Oscuro", icon: <IconDark /> },
  { value: "system", label: "Sistema", icon: <IconSystem /> },
] as const;

/** Props del selector de tema, para <Picker> o la sección `choice` de <Menu>. */
export const useThemeChoice = () => ({ label: "Tema", value: useTheme(), options: THEMES, onChange: setTheme });
