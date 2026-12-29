# Guía de despliegue

HiloGrid es un único proceso (API + interfaz) con SQLite o, si lo prefieres, PostgreSQL. Esta guía cubre las formas habituales de ponerlo en marcha, de la más simple a la más manual.

- [Elegir una opción](#elegir-una-opción)
- [Variables de entorno](#variables-de-entorno)
- [PostgreSQL](#postgresql)
- [Docker](#docker)
- [Instalador](#instalador)
- [Instalación manual](#instalación-manual)
- [Dejarlo como servicio](#dejarlo-como-servicio)
- [Proxy inverso y seguridad](#proxy-inverso-y-seguridad)
- [Webhook de GitHub](#webhook-de-github)
- [Copias de seguridad y actualización](#copias-de-seguridad-y-actualización)
- [Recuperar una contraseña](#recuperar-una-contraseña)
- [Dispositivos ARM y con pocos recursos](#dispositivos-arm-y-con-pocos-recursos)
- [Solución de problemas](#solución-de-problemas)

## Elegir una opción

| Si… | Usa | Necesitas |
| --- | --- | --- |
| Quieres lo más aislado y repetible | [Docker / Compose](#docker) | Docker |
| Quieres un solo comando en un servidor o equipo | [Instalador](#instalador) | `git` + Node 22.16+ (o Bun) |
| Vas a desarrollar o quieres control total | [Manual](#instalación-manual) | `git` + Node 22.16+ (o Bun) |
| Quieres que arranque solo y se reinicie | [Servicio](#dejarlo-como-servicio) | systemd u OpenRC |

> **Primer arranque:** la consola muestra un código de instalación (con Docker, `docker compose logs hilogrid`). Úsalo en la web para crear el administrador.

## Variables de entorno

| Variable | Por defecto | Para qué sirve |
| --- | --- | --- |
| `PORT` | `3000` | Puerto HTTP |
| `HOST` | todas las interfaces | Interfaz en la que escucha. Usa `127.0.0.1` si hay un proxy delante |
| `DB_PATH` | `tablero.db` | Archivo de la base de datos SQLite |
| `DATABASE_URL` | sin definir | `postgres://usuario:contraseña@host:5432/base` usa PostgreSQL en vez de SQLite (`DB_PATH` se ignora) |

## PostgreSQL

SQLite es la opción por defecto y basta para un equipo pequeño. Para usar PostgreSQL define `DATABASE_URL` con una base que ya exista; las tablas y los datos de ejemplo se crean solos en el primer arranque.

```bash
DATABASE_URL=postgres://hilogrid:secreto@localhost:5432/hilogrid npm run start:node
```

Si la contraseña lleva `@ : / ? #`, codifícala en la URL (`@` → `%40`). Para TLS añade `?sslmode=require`.

Con Docker Compose, el perfil `postgres` levanta también el servidor. Guarda las dos variables en un archivo `.env` junto a `docker-compose.yml` (usa una contraseña alfanumérica):

```bash
# .env
COMPOSE_PROFILES=postgres
POSTGRES_PASSWORD=cambia_esto
DATABASE_URL=postgres://hilogrid:cambia_esto@postgres:5432/hilogrid
```

```bash
docker compose up -d --build
```

**No hay migración automática de datos de SQLite a PostgreSQL:** al cambiar de motor empiezas con una base vacía (vuelve a crear el administrador). El archivo SQLite no se toca, así que quitando `DATABASE_URL` vuelves a él.

## Docker

La imagen (`Dockerfile`) compila el frontend en una etapa y deja una imagen final solo con las dependencias de producción. Corre como usuario no root, guarda los datos en `/data` y trae un `HEALTHCHECK`.

### Con Docker Compose (recomendado)

```bash
git clone https://github.com/UnCompa/HiloGrid.git
cd HiloGrid
docker compose up -d --build
```

Abre <http://localhost:3000>. Para otro puerto: `HILOGRID_PORT=8080 docker compose up -d`.

Los datos viven en el volumen `hilogrid-data` y sobreviven a `docker compose down` y a las actualizaciones. (`docker compose down -v` **sí los borra**.)

### Con `docker run`

```bash
docker build -t hilogrid .
docker run -d --name hilogrid --restart unless-stopped \
  -p 3000:3000 -v hilogrid-data:/data hilogrid
```

Si montas una carpeta del host en lugar de un volumen con nombre (`-v /ruta:/data`), debe poder escribirla el usuario `node` del contenedor (UID 1000): `sudo chown 1000:1000 /ruta`.

### Otras arquitecturas (ARM)

La imagen base `node:22-alpine` publica `amd64`, `arm64`, `arm/v7` y `arm/v6`, así que `docker build` funciona directamente en una Raspberry Pi u otra placa ARM. Para construir para otra arquitectura desde tu PC:

```bash
docker buildx build --platform linux/arm64,linux/arm/v7 -t usuario/hilogrid --push .
```

## Instalador

`install.sh` descarga el código, instala las dependencias y compila el frontend. Detecta el runtime solo (Node 22.16+ si lo hay; si no, Bun). Funciona con `sh`/`ash`, así que sirve también en Alpine.

```bash
curl -fsSL https://raw.githubusercontent.com/UnCompa/HiloGrid/main/install.sh | sh
```

O descargándolo antes, si prefieres revisarlo:

```bash
curl -fsSLO https://raw.githubusercontent.com/UnCompa/HiloGrid/main/install.sh
sh install.sh --dir /opt/hilogrid --runtime node
```

| Opción | Variable | Por defecto |
| --- | --- | --- |
| `--dir DIR` | `INSTALL_DIR` | `~/hilogrid` |
| `--runtime auto\|node\|bun` | `RUNTIME` | `auto` |
| `--branch RAMA` | `BRANCH` | `main` |
| `--repo URL` | `REPO_URL` | el repositorio oficial |

Con `curl | sh`, pasa las opciones así: `curl -fsSL …/install.sh | sh -s -- --dir /opt/hilogrid`.

Al terminar muestra el comando de arranque (`npm run start:node` o `bun run start:bun`). **Para actualizar, vuelve a ejecutar el instalador**: hace `git pull` y recompila. Se niega a tocar un directorio con archivos que no sean de HiloGrid o con cambios locales.

## Instalación manual

Requisitos: **Node.js 22.16+** o **Bun 1.2+**, y `git`.

```bash
git clone https://github.com/UnCompa/HiloGrid.git
cd HiloGrid

# Node
npm ci && npm run build && npm run start:node
# Bun
bun install --frozen-lockfile && bun run build && bun run start:bun
```

Con Node no hay módulos nativos que compilar: usa el SQLite integrado (`node:sqlite`).

## Dejarlo como servicio

Para que arranque con el equipo y se reinicie si falla. Los siguientes archivos son **plantillas**: ajusta rutas y usuario a tu instalación.

### systemd (servicio de usuario)

Es la opción más simple si instalaste con el instalador en `~/hilogrid`. `~/.config/systemd/user/hilogrid.service`:

```ini
[Unit]
Description=HiloGrid
After=network.target

[Service]
WorkingDirectory=%h/hilogrid
Environment=PORT=3000
ExecStart=%h/hilogrid/node_modules/.bin/tsx server/entry-node.ts
Restart=on-failure

[Install]
WantedBy=default.target
```

```bash
systemctl --user daemon-reload
systemctl --user enable --now hilogrid
loginctl enable-linger "$USER"      # para que arranque sin sesión abierta
journalctl --user -u hilogrid -f    # logs
```

Si `node` no está en el `PATH` del servicio (por ejemplo, instalado con nvm), añade `Environment=PATH=/ruta/a/node/bin:/usr/bin:/bin`. Con Bun, cambia `ExecStart` por `%h/.bun/bin/bun server/entry-bun.ts`.

### OpenRC (Alpine)

`/etc/init.d/hilogrid` (con `chmod +x`):

```sh
#!/sbin/openrc-run
name="HiloGrid"
directory="/opt/hilogrid"
command="/opt/hilogrid/node_modules/.bin/tsx"
command_args="server/entry-node.ts"
command_user="hilogrid:hilogrid"
supervisor="supervise-daemon"
output_log="/var/log/hilogrid.log"
error_log="/var/log/hilogrid.log"
export PORT=3000 DB_PATH=/var/lib/hilogrid/tablero.db

depend() { need net; }
```

```bash
rc-update add hilogrid default
rc-service hilogrid start
```

Crea antes el usuario y la carpeta de datos: `adduser -S hilogrid && mkdir -p /var/lib/hilogrid && chown hilogrid /var/lib/hilogrid`.

### Docker

`restart: unless-stopped` (ya incluido en el `docker-compose.yml`) hace que Docker lo levante al iniciar el equipo.

## Proxy inverso y seguridad

HiloGrid tiene usuarios propios, pero no cifra el tráfico: fuera de tu red ponlo detrás de un proxy con HTTPS, escuchando solo en local (`HOST=127.0.0.1`). El proxy debe enviar `X-Forwarded-Proto` para que la cookie se marque como `Secure`. El `basic_auth` de los ejemplos ya no es necesario y **bloquea a los agentes MCP**, que usan la cabecera `Authorization`: quítalo si vas a usarlos.

**Caddy** (HTTPS automático):

```
hilogrid.ejemplo.com {
    reverse_proxy 127.0.0.1:3000
}
```

**nginx** (añade el certificado TLS con certbot o similar):

```nginx
server {
    listen 80;
    server_name hilogrid.ejemplo.com;

    location / {
        proxy_pass http://127.0.0.1:3000;
        proxy_set_header Host $host;
        proxy_set_header X-Forwarded-Proto $scheme;
        proxy_buffering off; # actualización en vivo
        proxy_set_header X-Forwarded-For $remote_addr;
    }
}
```

Sin dominio público, una VPN (WireGuard, Tailscale…) es una alternativa más simple que exponer el puerto.

## Webhook de GitHub

Para que los commits y pull requests aparezcan en los hilos (ver el [README](../README.md#github)), GitHub tiene que poder hacer `POST` a `https://tu-dominio/api/webhooks/github/<id>` desde internet, con un certificado válido (deja activada «Enable SSL verification»). Con `localhost`, una IP privada o solo VPN no llegan las entregas.

- Abre HiloGrid por ese mismo dominio al configurarlo: la URL que muestra sale de la barra de direcciones.
- El proxy debe pasar el cuerpo sin modificar (la firma se calcula sobre los bytes) y las cabeceras `X-Hub-Signature-256` y `X-GitHub-Event`. Si no quieres exponer el resto, publica solo `/api/webhooks/`.
- El tamaño máximo es 1 MB; los envíos mayores (pushes enormes) reciben `413` y no se anotan.
- En **Settings → Webhooks → Recent Deliveries** se ve cada respuesta: `401` es secreto incorrecto, revocado o proyecto en la papelera.
- El secreto se guarda en la base de datos (hace falta para verificar la firma): protege también sus copias de seguridad.

## Copias de seguridad y actualización

### SQLite

Todo el estado está en un archivo (`tablero.db`; ver `DB_PATH`). Como usa modo WAL, **no copies el archivo suelto con la app en marcha**: usa una copia consistente.

```bash
# Instalación normal (con el SQLite de Node, sin instalar nada más)
node -e "const {DatabaseSync}=require('node:sqlite');new DatabaseSync('tablero.db').exec(\"VACUUM INTO 'copia.db'\")"
# o, si tienes la herramienta sqlite3:
sqlite3 tablero.db "VACUUM INTO 'copia.db'"

# Docker (la copia queda en el volumen, dentro de /data)
docker exec hilogrid node -e "const {DatabaseSync}=require('node:sqlite');new DatabaseSync('/data/tablero.db').exec(\"VACUUM INTO '/data/copia.db'\")"
docker cp hilogrid:/data/copia.db ./copia.db
```

`VACUUM INTO` falla si `copia.db` ya existe: bórrala o cambia el nombre. Para **restaurar**, detén la app, sustituye `tablero.db` por la copia y borra `tablero.db-wal` y `tablero.db-shm`.

### PostgreSQL

`pg_dump` hace una copia consistente con la app en marcha:

```bash
pg_dump -Fc -d "$DATABASE_URL" -f hilogrid.dump
# Docker Compose
docker compose exec -T postgres pg_dump -Fc -U hilogrid hilogrid > hilogrid.dump
```

Para **restaurar**, detén la app y carga la copia (reemplaza lo que haya en la base):

```bash
pg_restore --clean --if-exists -d "$DATABASE_URL" hilogrid.dump
# Docker Compose
docker compose stop hilogrid
docker compose exec -T postgres pg_restore --clean --if-exists -U hilogrid -d hilogrid < hilogrid.dump
docker compose start hilogrid
```

### Actualizar

| Instalación | Comando |
| --- | --- |
| Instalador | volver a ejecutar `install.sh` y reiniciar |
| Docker Compose | `git pull && docker compose up -d --build` |
| Manual | `git pull`, `npm ci`, `npm run build` y reiniciar |

Los cambios de esquema de SQLite se migran solos al arrancar.

## Recuperar una contraseña

Si el administrador olvida su contraseña (o quieres restablecer cualquier otra sin entrar en la web), ejecuta en el servidor, desde la carpeta de HiloGrid:

| Instalación | Comando |
| --- | --- |
| Instalador o manual con Node | `npm run reset-password admin` |
| Instalador o manual con Bun | `bun server/reset-password.ts admin` |
| Docker Compose | `docker compose exec hilogrid npm run reset-password admin` |
| `docker run` | `docker exec -it hilogrid npm run reset-password admin` |

Cambia `admin` por el usuario (si no existe, el comando lista los que hay). Pide la contraseña dos veces sin mostrarla; si la dejas vacía, genera una y la imprime. No se admite como argumento, para que no quede en el historial del shell ni en la lista de procesos. Sin terminal, la lee de la entrada estándar (`npm run reset-password admin < archivo`; con Docker, `exec -T` o `-i`); si llega vacía, la genera. No hace falta parar la app. Al terminar se cierran las sesiones del usuario y se revocan sus tokens de agente.

El comando debe usar la misma base que la app. Si el servicio define `DB_PATH` o `DATABASE_URL`, pásalas igual (la primera línea que imprime dice qué base está usando) y, con SQLite, ejecútalo con el mismo usuario del servicio. Por ejemplo, con el servicio OpenRC de arriba:

```bash
cd /opt/hilogrid
su -s /bin/sh hilogrid -c 'DB_PATH=/var/lib/hilogrid/tablero.db node_modules/.bin/tsx server/reset-password.ts admin'
```

## Dispositivos ARM y con pocos recursos

Sirve para placas (Raspberry Pi…) y para entornos Linux sobre teléfonos Android o contenedores ligeros basados en Alpine (musl).

- **Bun no publica binario para ARM de 32 bits** (`armv7`/`armv8l`): usa Node. Es la razón por la que el proyecto soporta ambos runtimes.
- El proyecto evita a propósito dependencias con binario nativo que no existen para esas plataformas: el SQLite es el integrado en Node y el frontend se compila con Vite 7 (Rollup), no con Vite 8 (Rolldown, sin binario para ARM de 32 bits con musl). Si cambias estas versiones, comprueba que sigan teniendo binarios para tu plataforma.
- Con poca memoria RAM, limita la memoria del build: `NODE_OPTIONS=--max-old-space-size=512 npm run build`.
- Si compilar en el dispositivo es demasiado lento, compila en otra máquina (`npm run build`) y copia la carpeta `dist/` junto con el resto del proyecto: para arrancar solo hacen falta `dist/`, `server/`, `shared/`, `package.json` y las dependencias de producción (`npm ci --omit=dev`).
- El comando de arranque a configurar en tu plataforma de despliegue es `npm run start:node` (o directamente `node_modules/.bin/tsx server/entry-node.ts`).

## Solución de problemas

| Síntoma | Causa y solución |
| --- | --- |
| `No such built-in module: node:sqlite` | Node anterior a 22.16. Actualiza Node (`node -v`). |
| `Cannot find native binding … rolldown` | Tienes Vite 8 en una plataforma sin binario (p. ej. ARM de 32 bits con musl). Usa el `package.json` actual, que fija Vite 7. |
| He olvidado la contraseña | Ver [Recuperar una contraseña](#recuperar-una-contraseña). |
| `EADDRINUSE` | El puerto está ocupado. Cambia `PORT`. |
| No abre desde otro dispositivo | Revisa que `HOST` no sea `127.0.0.1` y que el firewall permita el puerto. |
| Docker: `unable to open database file` | La carpeta montada en `/data` no es escribible por el UID 1000. `chown 1000:1000` o usa un volumen con nombre. |
| El build termina con `Killed` o se queda sin memoria | Ver [Dispositivos ARM y con pocos recursos](#dispositivos-arm-y-con-pocos-recursos). |
| Aviso `ExperimentalWarning: SQLite` | Es solo informativo en Node 22/23; no afecta al funcionamiento. |
