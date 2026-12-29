---
version: alpha
name: HiloGrid
description: Tablero denso, claro u oscuro, donde el hilo de cada tarea es el protagonista.
colors:
  canvas: "#111113"
  surface: "#18191b"
  raised: "#212225"
  line: "#2e3135"
  line-strong: "#43484e"
  ink: "#edeef0"
  ink-muted: "#b0b4ba"
  ink-subtle: "#8b9099"
  primary: "#5b5bd6"
  on-primary: "#ffffff"
  primary-text: "#b1a9ff"
  danger: "#ff9592"
  warning: "#ffca16"
  success: "#3dd68c"
colors-light:
  canvas: "#f9f9fb"
  surface: "#fcfcfd"
  raised: "#f0f0f3"
  line: "#e0e1e6"
  line-strong: "#cdced6"
  ink: "#1c2024"
  ink-muted: "#60646c"
  ink-subtle: "#696d77"
  primary: "#5b5bd6"
  on-primary: "#ffffff"
  primary-text: "#5753c6"
  danger: "#ce2c31"
  warning: "#ab6400"
  success: "#218358"
typography:
  title:
    fontFamily: Geist Variable
    fontSize: 18px
    fontWeight: 600
    letterSpacing: -0.02em
  body:
    fontFamily: Geist Variable
    fontSize: 13.5px
    lineHeight: 1.5
  data:
    fontFamily: Geist Mono Variable
    fontSize: 11.5px
rounded:
  sm: 6px
  md: 10px
spacing:
  xs: 4px
  sm: 8px
  md: 12px
  lg: 20px
---

## Overview

Herramienta de trabajo, no escaparate: densa, tranquila y manejable con teclado. Lo que más debe destacar es el hilo y lo que está bloqueado.

Referencias: [Radix Colors](https://www.radix-ui.com/colors/docs/palette-composition/understanding-the-scale) para las escalas, la densidad y las capas de Linear (extracciones no oficiales) y el [Timeline de Primer](https://primer.style/components/timeline) para el hilo.

## Colors

Los valores salen de las escalas clara y oscura de `@radix-ui/colors` (slate, iris, red, amber, green); `src/styles/tokens.css` les da nombre. En claro, las tarjetas y los campos son blancos sobre un lienzo gris muy suave. Cada paso tiene un uso: 1–2 fondos, 3–5 superficies y estados, 6–8 bordes, 9–10 rellenos, 11–12 texto. `ink-subtle` es la única excepción: slate 10 no llega a 4,5:1 sobre las tarjetas.

El color tiene significado y no decora:

| Color | Significa |
| --- | --- |
| Iris | Interacción, selección y «En revisión» |
| Ámbar | «En progreso» |
| Verde | «Completado» |
| Rojo | Bloqueo, error o acción destructiva |

### Tema

Claro, Oscuro o Sistema (predeterminado), desde el menú de usuario y la pantalla de acceso; se recuerda en `localStorage` (`hg.theme`). `public/theme.js` pone la clase `dark`, `color-scheme` y `theme-color` antes del primer pintado, sin script inline, y en Sistema sigue al SO. Al cambiar, el tema nuevo barre la pantalla (View Transitions); sin soporte o con `prefers-reduced-motion` el cambio es instantáneo.

### Idioma

Selector en el menú de usuario y en la pantalla de acceso, junto al de tema. Ningún texto visible va suelto en un componente: sale de `src/shared/i18n`.

## Typography

Geist para la interfaz. Geist Mono para datos: contadores, identificadores y atajos.

## Layout

Espaciado en múltiplos de 4. Columnas sin caja: las tarjetas se apoyan en el lienzo. El panel del hilo mide 500 px.

## Elevation & Depth

Capas de superficie y bordes de 1 px. La única sombra es la del panel y los diálogos.

## Shapes

6 px en controles, 10 px en tarjetas y diálogos. Píldoras solo en filtros y etiquetas.

## Components

- **Tarjeta:** `surface` con borde `line`. Prioridad y señales arriba, título, y pie con responsable y contadores.
- **Responsable:** siempre un usuario (miembro o admin), elegido con `Picker`. El texto heredado sin cuenta lleva avatar discontinuo y «(sin cuenta)». **Mis tareas** agrupa por estado lo asignado a ti en todos los proyectos.
- **Estado:** punto de color junto al texto; nunca solo color.
- **Hilo:** línea vertical continua. Los cambios son una línea discreta; las notas, una tarjeta con la etiqueta.
- **Desplegables:** `Menu` para acciones y `Picker` para elegir un valor (`src/shared/Menu.tsx`). No se usa `<select>`.
- **Acciones:** una primaria visible; las secundarias y destructivas, dentro de un menú.
- **Menciones y notificaciones:** `@usuario` en las notas (lista bajo el campo, con ↑ ↓ Enter/Tab y Esc) se resalta en iris. **Notificaciones** reúne menciones y asignaciones con contador de sin leer.
- **Paleta de comandos:** `Ctrl K` / `⌘ K`, o su botón. Combobox sobre un `<dialog>`: acciones según el rol, proyectos y tareas de todos los proyectos visibles.
- **Resumen:** cifras, barra apilada por estado (siempre con su leyenda) y tres listas que llevan a la tarea. Las cifras ruedan (`Odometer`) y los miembros van apilados y se abren al pasar el cursor o enfocar (`AvatarFan`).
- **Recorrido:** `driver.js`, una vez por usuario, omitible y repetible desde el menú.
- **Iconos:** Iconsax, variante lineal, 14 px. Se importan solo desde `src/shared/icons.tsx`.

## Motion

Entre 120 y 400 ms, con salida suave. `animateList` (`@formkit/auto-animate`) para listas; `motion.css` y `effects.css` para lo demás. Diálogos y panel también animan la salida, con `leave()` (`src/shared/motion.ts`). Nada se anima solo por decorar, y todo se desactiva con `prefers-reduced-motion` (queda el movimiento directo: la copia que se arrastra sigue al puntero).

| Efecto | Cuándo | Dónde |
| --- | --- | --- |
| Barrido | Cambio de tema claro/oscuro | `theme.ts`, `motion.css` |
| Descifrado | El título, una vez al cambiar de proyecto; el texto real nunca sale del árbol de accesibilidad | `Decode.tsx` |
| Tarjeta levantada | Arrastrar entre columnas para cambiar el estado | `features/board/gesture.ts` |
| Deslizar | Táctil: a la derecha completa, a la izquierda envía a la papelera (con confirmación) | `gesture.ts` |
| Marca dibujada | Al completar una tarea en esta pestaña | `DoneCheck` |
| Pliegue | Al borrar una fila o tarjeta; si la petición falla, vuelve | `collapse()` |
| Pila de avisos | Se despliega al pasar, enfocar o tocar; mientras tanto no caducan | `toast.tsx` |

Gestos: solo para quien puede editar, y siempre con otra vía (el selector de estado y el menú «Eliminar» del panel). Con ratón se arrastra al mover más de 8 px; con el dedo, manteniendo 350 ms, deslizar de lado es la acción y en vertical manda el scroll. En táctil hasta 1280 px las columnas se apilan (dos, o una bajo 600 px) para que deslizar no compita con el scroll horizontal.

## Do's and Don'ts

- Usa las variables de `tokens.css`; no escribas colores a mano en otros archivos.
- No añadas un color sin un significado en la tabla de arriba.
- Mantén 4,5:1 en texto y el foco visible.
- Respeta `prefers-reduced-motion`.
