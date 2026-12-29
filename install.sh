#!/bin/sh
# Instalador de HiloGrid: descarga el código, instala dependencias y compila el frontend.
# Compatible con sh/ash (Alpine, Debian, Ubuntu, Fedora, macOS…).
#
#   curl -fsSL https://raw.githubusercontent.com/UnCompa/HiloGrid/main/install.sh | sh
#   sh install.sh --dir /opt/hilogrid --runtime node
#
# Opciones (o variables de entorno equivalentes):
#   --dir DIR        Dónde instalar            (INSTALL_DIR, por defecto ~/hilogrid)
#   --runtime RT     auto | node | bun         (RUNTIME, por defecto auto: Node si es válido, si no Bun)
#   --branch RAMA    Rama a instalar           (BRANCH, por defecto main)
#   --repo URL       Repositorio               (REPO_URL)
#   -h, --help       Muestra esta ayuda
set -eu

REPO_URL="${REPO_URL:-https://github.com/UnCompa/HiloGrid.git}"
INSTALL_DIR="${INSTALL_DIR:-$HOME/hilogrid}"
BRANCH="${BRANCH:-main}"
RUNTIME="${RUNTIME:-auto}"

say() { printf '\n==> %s\n' "$*"; }
die() { printf 'Error: %s\n' "$*" >&2; exit 1; }

while [ $# -gt 0 ]; do
  case "$1" in
    --dir)     [ $# -ge 2 ] || die "--dir necesita un valor"; INSTALL_DIR="$2"; shift 2 ;;
    --runtime) [ $# -ge 2 ] || die "--runtime necesita un valor"; RUNTIME="$2"; shift 2 ;;
    --branch)  [ $# -ge 2 ] || die "--branch necesita un valor"; BRANCH="$2"; shift 2 ;;
    --repo)    [ $# -ge 2 ] || die "--repo necesita un valor"; REPO_URL="$2"; shift 2 ;;
    -h|--help) if [ -f "$0" ]; then sed -n '2,15p' "$0" | sed 's/^# \{0,1\}//'; else echo "Descarga el script y ejecútalo con: sh install.sh --help"; fi; exit 0 ;;
    *) die "opción desconocida: $1 (usa --help)" ;;
  esac
done

command -v git >/dev/null 2>&1 || die "falta git. Instálalo (p. ej. 'apk add git' o 'apt install git') y vuelve a ejecutar."

node_ok() {
  command -v node >/dev/null 2>&1 &&
    node -e 'const [a,b]=process.versions.node.split(".").map(Number); process.exit(a>22||(a===22&&b>=16)?0:1)' 2>/dev/null
}

case "$RUNTIME" in
  auto) if node_ok; then RUNTIME=node; elif command -v bun >/dev/null 2>&1; then RUNTIME=bun
        else die "no hay un runtime válido. Instala Node.js 22.16+ (https://nodejs.org) o Bun (https://bun.sh)."; fi ;;
  node) node_ok || die "se pidió Node pero no está instalado o es anterior a 22.16 (versión actual: $(node -v 2>/dev/null || echo ninguna))." ;;
  bun)  command -v bun >/dev/null 2>&1 || die "se pidió Bun pero no está instalado." ;;
  *)    die "runtime desconocido: $RUNTIME (usa auto, node o bun)" ;;
esac
say "Runtime: $RUNTIME"

if [ -d "$INSTALL_DIR/.git" ]; then
  say "Actualizando $INSTALL_DIR"
  # Versiones antiguas del instalador dejaban un package-lock.json sin versionar que bloquea el pull.
  git -C "$INSTALL_DIR" ls-files --error-unmatch package-lock.json >/dev/null 2>&1 ||
    rm -f "$INSTALL_DIR/package-lock.json"
  git -C "$INSTALL_DIR" pull --ff-only origin "$BRANCH" ||
    die "no se pudo actualizar (¿hay cambios locales en $INSTALL_DIR?)."
elif [ -e "$INSTALL_DIR" ] && [ -n "$(ls -A "$INSTALL_DIR" 2>/dev/null)" ]; then
  die "$INSTALL_DIR existe y no está vacío. Elige otro directorio con --dir."
else
  say "Descargando HiloGrid en $INSTALL_DIR"
  git clone --depth 1 --branch "$BRANCH" "$REPO_URL" "$INSTALL_DIR"
fi

cd "$INSTALL_DIR"
if [ "$RUNTIME" = bun ]; then
  say "Instalando dependencias"; bun install --frozen-lockfile
  say "Compilando el frontend"; bun run build
  START="bun run start:bun"
else
  say "Instalando dependencias"; npm ci
  say "Compilando el frontend"; npm run build
  START="npm run start:node"
fi

cat <<MSG

HiloGrid está instalado en: $INSTALL_DIR

Para arrancarlo:
  cd "$INSTALL_DIR" && $START
Luego abre http://localhost:3000 y crea el administrador con el código
que aparece en la consola.

Opciones: PORT (puerto), HOST (interfaz, p. ej. 127.0.0.1) y DB_PATH (archivo de datos).
Para dejarlo como servicio permanente y más opciones: docs/despliegue.md
Para actualizar, vuelve a ejecutar este instalador.
Contraseña olvidada: $( [ "$RUNTIME" = bun ] && echo "bun server/reset-password.ts" || echo "npm run reset-password" ) <usuario>
MSG
