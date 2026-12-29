import { type FormEvent, useState } from "react";
import { api } from "../../shared/api";
import { Logo } from "../../shared/Logo";
import { Picker } from "../../shared/Menu";
import { useThemeChoice } from "../../shared/themeOptions";
import { attempt } from "../../shared/toast";
import { LIMITS } from "../../shared/types";
import { t, useLangChoice } from "../../shared/i18n";

/** Inicio de sesión y, la primera vez, alta del administrador. */
export function AuthScreen({ setup, onDone }: { setup: boolean; onDone: () => void }) {
  const [busy, setBusy] = useState(false);
  const theme = useThemeChoice();
  const language = useLangChoice();

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const data = Object.fromEntries(new FormData(e.currentTarget)) as Record<string, string>;
    setBusy(true);
    const ok = await attempt(setup ? t.auth.createFailed : t.auth.signInFailed, () =>
      setup ? api.setup(data as Parameters<typeof api.setup>[0]) : api.login(data.username, data.password),
    );
    setBusy(false);
    if (ok) onDone();
  }

  return (
    <main className="auth">
      <div className="auth-prefs">
        <Picker {...language} />
        <Picker {...theme} />
      </div>
      <form className="auth-card" onSubmit={submit}>
        <Logo />
        <h1>{setup ? t.auth.createAdmin : t.auth.signIn}</h1>
        {setup && (
          <label>
            {t.auth.setupCode}
            <input name="code" required autoComplete="off" />
            <small>{t.auth.setupHint}</small>
          </label>
        )}
        {setup && (
          <label>
            {t.auth.yourName}
            <input name="name" required maxLength={LIMITS.person} autoComplete="name" />
          </label>
        )}
        <label>
          {t.auth.username}
          <input name="username" required maxLength={LIMITS.username} autoComplete="username" />
        </label>
        <label>
          {t.auth.password}
          <input name="password" type="password" required minLength={setup ? LIMITS.passwordMin : 1} maxLength={LIMITS.password} autoComplete={setup ? "new-password" : "current-password"} />
        </label>
        <button type="submit" className="primary" disabled={busy}>{setup ? t.auth.createAccount : t.auth.enter}</button>
      </form>
    </main>
  );
}
