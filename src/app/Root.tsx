import { useCallback, useEffect, useState } from "react";
import { AuthScreen } from "../features/auth/AuthScreen";
import { api, UNAUTHORIZED } from "../shared/api";
import { attempt, Toasts } from "../shared/toast";
import type { User } from "../shared/types";
import { App } from "./App";
import { t, useLang } from "../shared/i18n";

type Session = { setup: boolean; user: User | null } | "loading" | "offline";

/** Decide entre la pantalla de acceso y el tablero. */
export function Root() {
  useLang(); // repinta toda la app al cambiar de idioma
  const [session, setSession] = useState<Session>("loading");

  const load = useCallback(async () => {
    if (!(await attempt(t.auth.sessionFailed, async () => setSession(await api.status())))) setSession("offline");
  }, []);

  useEffect(() => {
    load();
    window.addEventListener(UNAUTHORIZED, load);
    return () => window.removeEventListener(UNAUTHORIZED, load);
  }, [load]);

  return (
    <>
      {session === "loading" ? (
        <div className="empty">{t.common.loading}</div>
      ) : session === "offline" ? (
        <div className="empty">
          <p>{t.common.offline}</p>
          <button type="button" className="primary" onClick={load}>{t.common.retry}</button>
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
