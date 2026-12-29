import { useCallback, useEffect, useState } from "react";
import { api } from "../../shared/api";
import { Modal } from "../../shared/Modal";
import { animateList } from "../../shared/motion";
import { attempt, notify } from "../../shared/toast";
import { type ApiToken, LIMITS } from "../../shared/types";

/** Contraseña propia y tokens para conectar agentes por MCP. */
export function AccountModal({ onClose }: { onClose: () => void }) {
  const [tokens, setTokens] = useState<ApiToken[]>([]);
  const [created, setCreated] = useState<string | null>(null);

  const load = useCallback(() => attempt("No se cargaron los tokens", async () => setTokens(await api.tokens())), []);
  useEffect(() => {
    load();
  }, [load]);

  return (
    <Modal title="Tu cuenta" onClose={onClose}>
      <form
        className="stack"
        onSubmit={async (e) => {
          e.preventDefault();
          const form = e.currentTarget;
          const data = new FormData(form);
          if (await attempt("No se cambió la contraseña", () => api.changePassword(String(data.get("current")), String(data.get("password"))))) {
            form.reset();
            notify("Contraseña cambiada");
          }
        }}
      >
        <h4>Cambiar contraseña</h4>
        <input name="current" type="password" required placeholder="Contraseña actual" aria-label="Contraseña actual" autoComplete="current-password" />
        <input name="password" type="password" required minLength={LIMITS.passwordMin} maxLength={LIMITS.password} placeholder="Contraseña nueva" aria-label="Contraseña nueva" autoComplete="new-password" />
        <button type="submit" className="ghost">Cambiar</button>
      </form>

      <section className="stack">
        <h4>Agentes (MCP)</h4>
        <p className="muted">Un token da a un agente tus mismos permisos. Endpoint: <code>{location.origin}/mcp</code></p>
        {created && (
          <div className="secret">
            <p>Cópialo ahora, no se volverá a mostrar:</p>
            <code>{created}</code>
          </div>
        )}
        <ul className="rows" ref={animateList}>
          {tokens.map((t) => (
            <li key={t.id}>
              <span>{t.name}</span>
              <button
                type="button"
                className="ghost small"
                onClick={async () => {
                  await attempt("No se revocó el token", () => api.deleteToken(t.id));
                  load();
                }}
              >
                Revocar
              </button>
            </li>
          ))}
        </ul>
        <form
          className="inline"
          onSubmit={async (e) => {
            e.preventDefault();
            const form = e.currentTarget;
            const name = String(new FormData(form).get("name")).trim();
            if (!name) return;
            await attempt("No se creó el token", async () => {
              setCreated((await api.createToken(name)).token);
              form.reset();
            });
            load();
          }}
        >
          <input name="name" required maxLength={LIMITS.person} placeholder="Nombre (p. ej. Claude Code)" aria-label="Nombre del token" />
          <button type="submit" className="primary">Crear token</button>
        </form>
      </section>
    </Modal>
  );
}
