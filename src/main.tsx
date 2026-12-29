// Fuentes servidas por la propia app: Vite las copia a dist/, sin pedir nada a terceros.
import "@fontsource-variable/geist";
import "@fontsource-variable/geist-mono";
import { createRoot } from "react-dom/client";
import { Root } from "./app/Root";

createRoot(document.getElementById("root")!).render(<Root />);
