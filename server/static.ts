import { serveStatic } from "hono/serve-static";
import { readFile, stat } from "node:fs/promises";

/** Sirve ./dist (el build de Vite). Usa node:fs, que existe igual en Bun y en Node. */
export const staticFiles = (root = "./dist") =>
  serveStatic({
    root,
    getContent: async (path) => {
      try {
        return await readFile(path);
      } catch {
        return null;
      }
    },
    isDir: async (path) => {
      try {
        return (await stat(path)).isDirectory();
      } catch {
        return false;
      }
    },
  });
