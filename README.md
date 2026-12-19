# HiloGrid

Gestor de proyectos minimalista basado en **Contexto + Estructura**: la claridad visual de un tablero (**Grid**) junto al seguimiento cronológico de cada tarea (**Hilo**).

Todo corre en un solo proceso: **Bun** sirve la API y la interfaz, **React** es la vista y **SQLite** guarda los datos. No necesita Vite, webpack ni ningún servicio externo.

## Características

- **Dos vistas:** tablero Kanban (`Por hacer`, `En progreso`, `En revisión`, `Completado`) y tabla densa ordenable. Se puede arrastrar entre columnas.
- **Panel lateral del hilo:** al abrir una tarea se despliega un panel a la derecha, sin tapar el Grid. Muestra una línea de tiempo con los cambios (estado, prioridad, responsable y dependencias, registrados automáticamente) y las notas del equipo.
- **Anti-ruido:** cada nota puede marcarse como **Decisión**, **Bloqueo** o **Siguiente paso**. El hilo se filtra por esos tags y las tarjetas indican si hay un bloqueo activo o una decisión registrada.
- **Dependencias:** al pasar el ratón sobre una tarea (o abrirla) se resaltan las vinculadas y se atenúa el resto.
- **Teclado:** `j`/`k` o flechas para moverse, `Enter` abre el hilo, `n` crea una tarea y `Esc` cierra el panel. No interfieren al escribir en un campo.
- **Interfaz oscura** por defecto, con un único color de acento reservado para el hilo activo, los estados en curso y los elementos interactivos. Responsive: en móvil el panel ocupa todo el ancho.

## Requisitos

- [Bun](https://bun.sh) 1.2 o superior (desarrollado con 1.5).

## Inicio rápido

```bash
git clone https://github.com/UnCompa/HiloGrid.git
cd HiloGrid
bun install
bun run dev
```

Abre <http://localhost:3000>. La primera vez se crean dos proyectos de ejemplo en español, con hilos que incluyen decisiones, bloqueos, siguientes pasos y tareas dependientes.

| Comando         | Qué hace                                       |
| --------------- | ---------------------------------------------- |
| `bun run dev`   | Servidor con recarga en caliente               |
| `bun run start` | Modo producción (`NODE_ENV=production`)        |

Variables de entorno: `PORT` cambia el puerto (por defecto `3000`).

## Datos

Los datos viven en `tablero.db` (SQLite), que se crea al arrancar y está en `.gitignore`. Para empezar de cero, detén el servidor y borra `tablero.db*`. Los datos de ejemplo se cargan solo cuando la base de datos es nueva.

## Estructura

```
server.ts          Servidor Bun: API REST + esquema SQLite + migración
seed.ts            Datos de ejemplo
index.html         Entrada; Bun empaqueta el frontend desde aquí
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
2. Verifica los tipos con `bunx tsc` antes de enviar.
3. Abre un Pull Request describiendo qué cambia y por qué.

Para errores o ideas, abre un issue.

## Licencia

[MIT](LICENSE) © 2026 UnCompa
