import { type FormEvent, useState } from "react";
import { api } from "../../shared/api";
import { Logo } from "../../shared/Logo";
import { Picker } from "../../shared/Menu";
import { useThemeChoice } from "../../shared/themeOptions";
import { attempt } from "../../shared/toast";
import { LIMITS } from "../../shared/types";

/** Inicio de sesión y, la primera vez, alta del administrador. */
export function AuthScreen({ setup, onDone }: { setup: boolean; onDone: () => void }) {
  const [busy, setBusy] = useState(false);
  const theme = useThemeChoice();

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const data = Object.fromEntries(new FormData(e.currentTarget)) as Record<string, string>;
    setBusy(true);
    const ok = await attempt(setup ? "No se creó la cuenta" : "No se pudo entrar", () =>
      setup ? api.setup(data as Parameters<typeof api.setup>[0]) : api.login(data.username, data.password),
    );
    setBusy(false);
    if (ok) onDone();
  }

  return (
    <main className="auth">
      <Picker {...theme} className="auth-theme" />
      <form className="auth-card" onSubmit={submit}>
        <Logo />
        <h1>{setup ? "Crea el administrador" : "Inicia sesión"}</h1>
        {setup && (
          <label>
            Código de instalación
            <input name="code" required autoComplete="off" />
            <small>Aparece en la consola del servidor al arrancar.</small>
          </label>
        )}
        {setup && (
          <label>
            Tu nombre
            <input name="name" required maxLength={LIMITS.person} autoComplete="name" />
          </label>
        )}
        <label>
          Usuario
          <input name="username" required maxLength={LIMITS.username} autoComplete="username" />
        </label>
        <label>
          Contraseña
          <input name="password" type="password" required minLength={setup ? LIMITS.passwordMin : 1} maxLength={LIMITS.password} autoComplete={setup ? "new-password" : "current-password"} />
        </label>
        <button type="submit" className="primary" disabled={busy}>{setup ? "Crear cuenta" : "Entrar"}</button>
      </form>
    </main>
  );
}
