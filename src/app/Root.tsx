import { useCallback, useEffect, useState } from "react";
import { AuthScreen } from "../features/auth/AuthScreen";
import { api, UNAUTHORIZED } from "../shared/api";
import { attempt, Toasts } from "../shared/toast";
import type { User } from "../shared/types";
import { App } from "./App";

type Session = { setup: boolean; user: User | null } | "loading" | "offline";

/** Decide entre la pantalla de acceso y el tablero. */
export function Root() {
  const [session, setSession] = useState<Session>("loading");

  const load = useCallback(async () => {
    if (!(await attempt("No se pudo comprobar la sesión", async () => setSession(await api.status())))) setSession("offline");
  }, []);

  useEffect(() => {
    load();
    window.addEventListener(UNAUTHORIZED, load);
    return () => window.removeEventListener(UNAUTHORIZED, load);
  }, [load]);

  return (
    <>
      {session === "loading" ? (
        <div className="empty">Cargando…</div>
      ) : session === "offline" ? (
        <div className="empty">
          <p>No se pudo conectar con el servidor.</p>
          <button type="button" className="primary" onClick={load}>Reintentar</button>
        </div>
      ) : session.user ? (
        <App key={session.user.id} user={session.user} />
      ) : (
        <AuthScreen setup={session.setup} onDone={load} />
      )}
      <Toasts />
    </>
  );
}
