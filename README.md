# HiloGrid

Gestor de proyectos minimalista basado en **Contexto + Estructura**: la claridad visual de un tablero (**Grid**) junto al seguimiento cronológico de cada tarea (**Hilo**).

Todo corre en un solo proceso, **en Bun o en Node** (tú eliges): una API con **Hono**, la interfaz en **React** (empaquetada con **Vite**) y **SQLite** para los datos. No necesita ningún servicio externo.

## Características

- **Dos vistas:** tablero Kanban (`Por hacer`, `En progreso`, `En revisión`, `Completado`) y tabla densa ordenable. Se puede arrastrar entre columnas.
- **Panel lateral del hilo:** al abrir una tarea se despliega un panel a la derecha, sin tapar el Grid. Muestra una línea de tiempo con los cambios (estado, prioridad, responsable y dependencias, registrados automáticamente) y las notas del equipo.
- **Anti-ruido:** cada nota puede marcarse como **Decisión**, **Bloqueo** o **Siguiente paso**. El hilo se filtra por esos tags y las tarjetas indican si hay un bloqueo activo o una decisión registrada.
- **Dependencias:** al pasar el ratón sobre una tarea (o abrirla) se resaltan las vinculadas y se atenúa el resto.
- **Teclado:** `j`/`k` o flechas para moverse, `Enter` abre el hilo, `n` crea una tarea y `Esc` cierra el panel. No interfieren al escribir en un campo.
- **Interfaz oscura** por defecto, con un único color de acento reservado para el hilo activo, los estados en curso y los elementos interactivos. Responsive: en móvil el panel ocupa todo el ancho.

## Requisitos

Uno de los dos runtimes:

- [Bun](https://bun.sh) 1.2 o superior (desarrollado con 1.5), **o**
- [Node.js](https://nodejs.org) 22.13 o superior (usa el SQLite integrado `node:sqlite`: no hay módulos nativos que compilar).

## Inicio rápido

```bash
git clone https://github.com/UnCompa/HiloGrid.git
cd HiloGrid
```

**Con Bun**

```bash
bun install
bun run dev:bun
```

**Con Node**

```bash
npm install
npm run dev:node
```

Abre <http://localhost:3000>. La primera vez se crean dos proyectos de ejemplo en español, con hilos que incluyen decisiones, bloqueos, siguientes pasos y tareas dependientes.

### Producción

```bash
bun run build && bun run start:bun      # con Bun
npm run build && npm run start:node     # con Node
```

### Scripts

| Script                         | Qué hace                                                              |
| ------------------------------ | --------------------------------------------------------------------- |
| `dev:bun` / `dev:node`         | Desarrollo con recarga en caliente (`dev` equivale a `dev:bun`)       |
| `build`                        | Genera el frontend en `dist/` con Vite                                |
| `start:bun` / `start:node`     | Sirve la API y `dist/` (`start` equivale a `start:bun`)               |
| `test` · `test:bun` · `test:node` | Prueba de humo de la API; `test` la corre en ambos runtimes        |
| `typecheck`                    | Comprueba los tipos con TypeScript                                    |

Variables de entorno: `PORT` cambia el puerto (por defecto `3000`) y `DB_PATH` la ruta de la base de datos (por defecto `tablero.db`).

## Despliegue en HomeDroid / ARM de 32 bits

En teléfonos con CPU ARM de 32 bits (`armv8l`) y Alpine (musl) **Bun no está disponible**, así que se usa Node. El proyecto evita las dependencias con binario nativo que no existen para esa plataforma: el SQLite es el integrado en Node y el frontend se compila con Vite 7 (Rollup), no con Vite 8 (Rolldown).

- Build: `npm run build` (se ejecuta en el propio dispositivo).
- Arranque: `npm run start:node` (el puerto se elige con `PORT`).
- Si el build se queda sin memoria: `NODE_OPTIONS=--max-old-space-size=512 npm run build`.

## Datos

Los datos viven en `tablero.db` (SQLite), que se crea al arrancar y está en `.gitignore`. Para empezar de cero, detén el servidor y borra `tablero.db*`. Los datos de ejemplo se cargan solo cuando la base de datos es nueva. Las bases de datos de versiones anteriores se migran solas.

## Arquitectura: un núcleo, dos runtimes

La lógica vive en código que no sabe en qué runtime corre. Solo dos piezas dependen del runtime:

- **El driver de SQLite** (`server/db/`): una interfaz mínima `Db` con dos adaptadores, `bun:sqlite` en Bun y `node:sqlite` en Node. Se elige al arrancar según el runtime.
- **El punto de entrada** (`server/entry-bun.ts`, `server/entry-node.ts`): arrancan el servidor HTTP nativo de cada runtime con el mismo `app.fetch` de Hono.

El resto (rutas, validación, esquema, frontend) es idéntico. En desarrollo, `server/dev.ts` monta Vite como middleware junto a la API en un solo proceso.

## Estructura

```
server/
  app.ts               API REST con Hono (agnóstica del runtime)
  schema.ts            Tablas, migración y carga inicial
  seed.ts              Datos de ejemplo
  db/                  Interfaz Db + adaptadores bun:sqlite y node:sqlite
  static.ts            Servidor de archivos estáticos (dist/)
  entry-bun.ts         Producción en Bun
  entry-node.ts        Producción en Node
  dev.ts               Desarrollo (Bun o Node) con Vite
  smoke.ts             Prueba de humo de la API
index.html             Entrada del frontend
vite.config.ts
src/
  App.tsx              Layout, filtros, atajos de teclado, resaltado de dependencias
  GridView.tsx         Vista Kanban
  TableView.tsx        Vista de tabla
  TaskCard.tsx         Tarjeta compacta
  TaskThreadDrawer.tsx Panel lateral con el hilo
  parts.tsx, icons.tsx Piezas visuales compartidas
  store.ts, api.ts     Estado y acceso a datos
  lib.ts, types.ts     Utilidades y tipos
  tokens.css           Tokens del sistema de diseño
  app.css              Estilos
  Logo.tsx, logo.svg   Marca
```

## API

Todas las rutas devuelven JSON.

| Método y ruta                    | Descripción                                              |
| -------------------------------- | -------------------------------------------------------- |
| `GET/POST /api/projects`         | Listar (con progreso) o crear proyectos                  |
| `PATCH/DELETE /api/projects/:id` | Renombrar o eliminar un proyecto                         |
| `GET/POST /api/projects/:id/tasks` | Listar o crear tareas de un proyecto                   |
| `PATCH/DELETE /api/tasks/:id`    | Editar (título, estado, prioridad, responsable, `deps`) o eliminar |
| `GET/POST /api/tasks/:id/thread` | Leer o añadir una nota al hilo (`tag`: `decision`, `blocker`, `next`) |
| `PATCH /api/entries/:id`         | Marcar un bloqueo como resuelto (`{ "resolved": true }`) |

## Contribuir

Las contribuciones son bienvenidas.

1. Haz un fork y crea una rama: `git checkout -b mi-cambio`.
2. Antes de enviar, ejecuta `typecheck` y `test`: la API debe pasar en Bun **y** en Node.
3. Abre un Pull Request describiendo qué cambia y por qué.

Para errores o ideas, abre un issue.

## Licencia

[MIT](LICENSE) © 2026 UnCompa
