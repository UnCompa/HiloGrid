/** Cierra la base al recibir Ctrl+C o `docker stop`, para que SQLite vuelque el WAL. */
export function onShutdown(close: () => void) {
  for (const signal of ["SIGINT", "SIGTERM"] as const)
    process.once(signal, () => {
      close();
      process.exit(0);
    });
}
