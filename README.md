# HiloGrid

Gestor de proyectos minimalista basado en **Contexto + Estructura**: la claridad visual de un tablero (**Grid**) junto al seguimiento cronológico de cada tarea (**Hilo**).

Todo corre en un solo proceso, **en Bun o en Node** (tú eliges): una API con **Hono**, la interfaz en **React** (empaquetada con **Vite**) y **SQLite** para los datos (o **PostgreSQL**, opcional). Por defecto no necesita ningún servicio externo.

## Características

- **Dos vistas:** tablero Kanban (`Por hacer`, `En progreso`, `En revisión`, `Completado`) y tabla densa ordenable. Se puede arrastrar entre columnas.
- **Panel lateral del hilo:** al abrir una tarea se despliega un panel a la derecha, sin tapar el Grid. Muestra una línea de tiempo con los cambios (estado, prioridad, responsable y dependencias, registrados automáticamente) y las notas del equipo.
- **Anti-ruido:** cada nota puede marcarse como **Decisión**, **Bloqueo** o **Siguiente paso**. El hilo se filtra por esos tags y las tarjetas indican si hay un bloqueo activo o una decisión registrada.
- **Dependencias:** al pasar el ratón sobre una tarea (o abrirla) se resaltan las vinculadas y se atenúa el resto.
- **Teclado:** `j`/`k` o flechas para moverse, `Enter` abre el hilo, `n` crea una tarea y `Esc` cierra el panel. No interfieren al escribir en un campo.
- **Interfaz oscura** por defecto, con un único color de acento reservado para el hilo activo, los estados en curso y los elementos interactivos. Responsive: en móvil el panel ocupa todo el ancho.

## Instalación

| Opción | Cuándo usarla | Guía |
| --- | --- | --- |
| **Docker / Compose** | Lo más simple y aislado | [Docker](docs/despliegue.md#docker) |
| **Instalador** (`install.sh`) | Un comando en un servidor o equipo | [Instalador](docs/despliegue.md#instalador) |
| **Manual** | Desarrollo o control total | [Manual](docs/despliegue.md#instalación-manual) |

> La primera vez, la consola del servidor muestra un **código de instalación** para crear el administrador. Para exponerlo en internet ponlo detrás de HTTPS (ver la [guía de despliegue](docs/despliegue.md#proxy-inverso-y-seguridad)).

### Docker

```bash
git clone https://github.com/UnCompa/HiloGrid.git
cd HiloGrid
docker compose up -d --build
```

### Instalador

```bash
curl -fsSL https://raw.githubusercontent.com/UnCompa/HiloGrid/main/install.sh | sh
```

### Manual

Requisitos: [Node.js](https://nodejs.org) 22.16 o superior (usa el SQLite integrado `node:sqlite`: no hay módulos nativos que compilar) **o** [Bun](https://bun.sh) 1.2 o superior.

```bash
git clone https://github.com/UnCompa/HiloGrid.git
cd HiloGrid
npm ci && npm run dev:node          # o: bun install && bun run dev:bun
```

Abre <http://localhost:3000>. La primera vez se crean dos proyectos de ejemplo en español, con hilos que incluyen decisiones, bloqueos, siguientes pasos y tareas dependientes.

Producción: `npm run build && npm run start:node` (o `bun run build && bun run start:bun`).

Más detalle (servicio systemd/OpenRC, proxy inverso, copias de seguridad, ARM y dispositivos con pocos recursos, solución de problemas): **[docs/despliegue.md](docs/despliegue.md)**.

### Dependencias

Se gestionan con Bun, pero hay dos lockfiles versionados: `bun.lock` y `package-lock.json` (Docker, el instalador y el CI con Node usan `npm ci`, porque Bun no existe en ARM de 32 bits). Tras cambiar dependencias, o al resolver un conflicto de fusión en los lockfiles, regenera ambos y súbelos juntos:

```bash
npx -y npm@10 install --package-lock-only --ignore-scripts && rm bun.lock && bun pm migrate
```

`bun.lock` se deriva de `package-lock.json`, así que las versiones coinciden. Se usa npm 10, el de la imagen `node:22-alpine`.

### Scripts

| Script                            | Qué hace                                                        |
| --------------------------------- | --------------------------------------------------------------- |
| `dev:bun` / `dev:node`            | Desarrollo con recarga en caliente (`dev` equivale a `dev:bun`) |
| `build`                           | Genera el frontend en `dist/` con Vite                          |
| `start:bun` / `start:node`        | Sirve la API y `dist/` (`start` equivale a `start:bun`)         |
| `test` · `test:bun` · `test:node` | Prueba de humo de la API; `test` la corre en ambos runtimes     |
| `typecheck`                       | Comprueba los tipos con TypeScript                              |
| `reset-password <usuario>`        | Restablece una contraseña desde la consola del servidor         |
| `lint`                            | Revisa el código con Biome                                      |

### Variables de entorno

| Variable  | Por defecto          | Para qué sirve                                              |
| --------- | -------------------- | ----------------------------------------------------------- |
| `PORT`    | `3000`               | Puerto HTTP                                                 |
| `HOST`    | todas las interfaces | Interfaz en la que escucha (`127.0.0.1` detrás de un proxy) |
| `DB_PATH` | `tablero.db`         | Archivo de la base de datos SQLite                          |
| `DATABASE_URL` | sin definir     | `postgres://…` usa PostgreSQL ([guía](docs/despliegue.md#postgresql)) |

## Usuarios y permisos

El administrador crea las cuentas (botón **Usuarios**) y ve todos los proyectos. En cada proyecto, **Miembros** asigna un rol:

| Rol | Puede |
| --- | --- |
| Lector | Ver tareas e hilos |
| Editor | Además, crear y modificar tareas y notas, y eliminar, restaurar y purgar tareas |
| Propietario | Además, gestionar miembros, renombrar y eliminar (restaurar, purgar) el proyecto |

Eliminar manda a la **Papelera** (menú de usuario): desde ahí se restaura, con sus hilos, miembros y dependencias, o se elimina definitivamente. No se vacía sola.

Quien crea un proyecto es su propietario. Los cambios de otras personas aparecen solos, sin recargar.

### Contraseñas

Cada persona cambia la suya en **Cuenta** y el administrador puede restablecer las de los demás en **Usuarios**. En ambos casos se cierran las demás sesiones de ese usuario y se revocan sus tokens.

Si el administrador olvida la suya, se restablece desde el servidor. La contraseña se pide sin mostrarla (vacía, se genera una):

```bash
npm run reset-password admin                                  # Node
bun server/reset-password.ts admin                            # Bun
docker compose exec hilogrid npm run reset-password admin     # Docker Compose
```

Más detalle en la [guía de despliegue](docs/despliegue.md#recuperar-una-contraseña).

## Agentes (MCP)

HiloGrid expone un servidor [MCP](https://modelcontextprotocol.io) en `/mcp`. Crea un token en **Cuenta** (caduca a los 30, 90 o 365 días; 90 por defecto) y conéctalo, por ejemplo con Claude Code:

```bash
claude mcp add --transport http hilogrid http://localhost:3000/mcp --header "Authorization: Bearer TU_TOKEN"
```

El agente puede listar proyectos y tareas, leer hilos, crear y editar tareas, añadir notas y resolver bloqueos, con **tus** permisos. No puede borrar. Lo que escribe aparece firmado como «Tu nombre (agente)».

## Menciones y notificaciones

Escribe `@usuario` en una nota del hilo (la lista de sugerencias aparece al teclear) para avisar a un miembro del proyecto o a un administrador. **Notificaciones** reúne menciones y asignaciones, también las hechas por agentes; se guardan las 100 más recientes por usuario y todo queda dentro de la app, sin correo.

## GitHub

Los commits y pull requests que mencionan una tarea como `HG-12` (el número que muestra su hilo; `#12` chocaría con los issues de GitHub) aparecen solos en ese hilo. No hacen falta tokens de GitHub ni conexiones salientes: es un webhook entrante.

El propietario del proyecto lo configura en **menú del proyecto → Enlazar GitHub**: genera el secreto (se ve una sola vez; se puede rotar y revocar) y en el repositorio, **Settings → Webhooks → Add webhook**, pone la URL que se muestra, `application/json`, el secreto y los eventos **Pushes** y **Pull requests**. GitHub tiene que [alcanzar el servidor por HTTPS](docs/despliegue.md#webhook-de-github).

Cada entrega se verifica con `X-Hub-Signature-256`, un secreto solo escribe en las tareas de su proyecto (nunca en la papelera) y las reentregas no duplican. Quien pueda abrir un PR en el repositorio (en uno público, cualquiera) puede poner su título en un hilo: trátalo como texto de terceros, también si lo lee un agente.

## Datos

Los datos viven en `tablero.db` (SQLite), que se crea al arrancar y está en `.gitignore`. Para empezar de cero, detén el servidor y borra `tablero.db*`. Los datos de ejemplo se cargan solo cuando la base de datos es nueva. Las bases de datos de versiones anteriores se migran solas.

Con `DATABASE_URL=postgres://…` los datos van a PostgreSQL. No hay migración automática de SQLite a PostgreSQL; la copia de seguridad está en la [guía de despliegue](docs/despliegue.md#postgresql-1).

## Arquitectura: un núcleo, dos runtimes

La lógica vive en código que no sabe en qué runtime corre. Las consultas usan [Drizzle ORM](https://orm.drizzle.team) (versión 1.0 RC, la primera con driver para `node:sqlite`). Solo dos piezas dependen del runtime:

- **La conexión** (`server/db/index.ts`): `bun:sqlite` en Bun, `node:sqlite` en Node o `postgres` si hay `DATABASE_URL`.
- **El punto de entrada** (`server/entry-bun.ts`, `server/entry-node.ts`): arrancan el servidor HTTP de cada runtime con el mismo `app.fetch` de Hono.

En desarrollo, `server/dev.ts` monta Vite como middleware junto a la API en un solo proceso.

## Idiomas

La interfaz está en español (referencia) e inglés. Al entrar sigue a `navigator.languages` (`es*` → español, resto → inglés); se cambia desde el menú de usuario o la pantalla de acceso y se recuerda en `localStorage` (`hg.lang`).

Para añadir un idioma:

1. Copia `src/shared/i18n/en.ts` (por ejemplo a `fr.ts`) y tradúcelo. Va tipado como `Dict`, así que `bun run typecheck` falla si falta o sobra una clave. Los plurales usan `pluralFor("fr")`.
2. Regístralo en `DICTS` y `LANGUAGES` de `src/shared/i18n/index.ts`.
3. Si su regla de plural necesita más formas que `one`/`other`, amplía `plural.ts`.

Los errores de la API llevan `code` y `params` además de `error` (en español); su lista está en `shared/errors.ts`. Las entradas automáticas del hilo se guardan en español y se traducen al mostrarlas (`shared/history.ts`). No se traducen el contenido escrito por personas o agentes, los datos de ejemplo, MCP ni la consola.

## Estructura

```
shared/                Tipos y límites (domain.ts), errores (errors.ts) y textos del hilo (history.ts)
server/
  app.ts               Monta los módulos y el manejo de errores
  http.ts              Validación de entrada
  modules/             auth/, projects/, tasks/, thread/, events/, mcp/
  access.ts            Permisos por proyecto
  db/                  Conexión, tablas de Drizzle, migración y datos de ejemplo
  entry-bun.ts, entry-node.ts, dev.ts
  smoke.ts             Prueba de humo de la API
src/
  app/                 App, estado del tablero y atajos de teclado
  features/            auth/, projects/, board/, thread/
  shared/              Cliente de la API, idiomas (i18n/), diálogos, avisos e iconos
  styles/              Tokens y estilos por zona
docs/despliegue.md     Guía de despliegue
DESIGN.md              Sistema de diseño
```

Toda consulta pasa por `store.tx()`, que las pone en serie en ambos motores. `server/db/schema.sqlite.ts` y `schema.pg.ts` (consultas) y `migrate.ts` y `migrate.pg.ts` (DDL) describen las mismas tablas: cambia los cuatro a la vez. Las consultas deben valer en los dos motores.

Para probar contra Postgres: `DATABASE_URL=postgres://… bun run test` (crea y borra una base temporal; el usuario necesita permiso `CREATEDB`).

## API

Las rutas requieren sesión (salvo `/api/auth/status`, `setup` y `login`) y devuelven JSON, excepto `/api/events` (SSE). Los errores son `{ "error", "code", "params"? }`. `POST` y `PATCH` exigen `Content-Type: application/json` (si no, `415`); el cuerpo está limitado a 64 KB. Editar o borrar algo que no existe devuelve `404`.

| Método y ruta                    | Descripción                                              |
| -------------------------------- | -------------------------------------------------------- |
| `/api/auth/*`                    | Sesión, contraseña y tokens de agente                    |
| `/api/users`                     | Gestión de usuarios (solo administrador)                 |
| `GET/PUT/DELETE /api/projects/:id/members` | Miembros y roles de un proyecto                |
| `GET/POST /api/projects`         | Listar (con progreso) o crear proyectos                  |
| `PATCH/DELETE /api/projects/:id` | Renombrar o enviar a la papelera un proyecto             |
| `GET/POST /api/projects/:id/tasks` | Listar o crear tareas de un proyecto                   |
| `PATCH/DELETE /api/tasks/:id`    | Editar (título, estado, prioridad, responsable, `deps`) o enviar a la papelera |
| `GET /api/trash` · `POST /api/trash/{projects,tasks}/:id/restore` · `DELETE /api/trash/{projects,tasks}/:id` | Papelera: listar, restaurar o eliminar definitivamente |
| `GET/POST /api/tasks/:id/thread` | Leer o añadir una nota al hilo (`tag`: `decision`, `blocker`, `next`) |
| `GET /api/notifications` · `POST /api/notifications/read` · `POST /api/notifications/:id/read` | Tus notificaciones; marcar todas o una como leídas |
| `PATCH /api/entries/:id`         | Marcar un bloqueo como resuelto (`{ "resolved": true }`) |
| `GET/POST/DELETE /api/projects/:id/webhook` | Webhook de GitHub: estado, generar o rotar el secreto, revocar (propietario) |
| `POST /api/webhooks/github/:id`  | Entrada de GitHub: sin sesión, autenticada por firma HMAC, máximo 1 MB |

## Contribuir

Las contribuciones son bienvenidas.

1. Haz un fork y crea una rama: `git checkout -b mi-cambio`.
2. Antes de enviar, ejecuta `bun run lint`, `bun run typecheck` y `bun run test`: la API debe pasar en Bun **y** en Node.
3. Abre un Pull Request describiendo qué cambia y por qué.

Para errores o ideas, abre un issue.

## Licencia

[MIT](LICENSE) © 2026 UnCompa
