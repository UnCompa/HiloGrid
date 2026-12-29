import { useCallback, useEffect, useState } from "react";
import { api } from "../../shared/api";
import { parseDate } from "../../shared/lib";
import { Picker } from "../../shared/Menu";
import { Modal } from "../../shared/Modal";
import { animateList, collapse } from "../../shared/motion";
import { attempt, notify } from "../../shared/toast";
import { type ApiToken, DEFAULT_TOKEN_DAYS, LIMITS, TOKEN_DAYS } from "../../shared/types";
import { lang, t } from "../../shared/i18n";

const formatDate = (s: string) => parseDate(s).toLocaleDateString(lang, { day: "numeric", month: "short", year: "numeric" });

/** Contraseña propia y tokens para conectar agentes por MCP. */
export function AccountModal({ onClose }: { onClose: () => void }) {
  const dayOptions = TOKEN_DAYS.map((d) => ({ value: String(d), label: t.account.days(d) }));
  const [tokens, setTokens] = useState<ApiToken[]>([]);
  const [created, setCreated] = useState<string | null>(null);
  const [days, setDays] = useState(String(DEFAULT_TOKEN_DAYS));

  const load = useCallback(() => attempt(t.account.tokensFailed, async () => setTokens(await api.tokens())), []);
  useEffect(() => {
    load();
  }, [load]);

  return (
    <Modal title={t.account.title} onClose={onClose}>
      <form
        className="stack"
        onSubmit={async (e) => {
          e.preventDefault();
          const form = e.currentTarget;
          const data = new FormData(form);
          if (await attempt(t.account.passwordFailed, () => api.changePassword(String(data.get("current")), String(data.get("password"))))) {
            form.reset();
            notify(t.account.passwordChanged);
            setCreated(null);
            load();
          }
        }}
      >
        <h4>{t.account.changePassword}</h4>
        <p className="muted">{t.account.changeWarning}</p>
        <input name="current" type="password" required placeholder={t.account.currentPassword} aria-label={t.account.currentPassword} autoComplete="current-password" />
        <input name="password" type="password" required minLength={LIMITS.passwordMin} maxLength={LIMITS.password} placeholder={t.account.newPassword} aria-label={t.account.newPassword} autoComplete="new-password" />
        <button type="submit" className="ghost">{t.account.change}</button>
      </form>

      <section className="stack">
        <h4>{t.account.agents}</h4>
        <p className="muted">{t.account.agentsHint} <code>{location.origin}/mcp</code></p>
        {created && (
          <div className="secret">
            <p>{t.account.copyNow}</p>
            <code>{created}</code>
          </div>
        )}
        <ul className="rows" ref={animateList}>
          {tokens.map((token) => (
            <li key={token.id} data-row={`token-${token.id}`}>
              <span>
                {token.name}{" "}
                <span className="muted">
                  · {(parseDate(token.expires_at) > new Date() ? t.account.expires : t.account.expired)(formatDate(token.expires_at))}
                </span>
              </span>
              <button
                type="button"
                className="ghost small"
                onClick={() =>
                  collapse(`[data-row="token-${token.id}"]`, async () => {
                    const ok = await attempt(t.account.revokeFailed, () => api.deleteToken(token.id));
                    await load();
                    return ok;
                  })
                }
              >
                {t.account.revoke}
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
            await attempt(t.account.createTokenFailed, async () => {
              setCreated((await api.createToken(name, Number(days))).token);
              form.reset();
            });
            load();
          }}
        >
          <input name="name" required maxLength={LIMITS.person} placeholder={t.account.tokenNamePlaceholder} aria-label={t.account.tokenName} />
          <Picker label={t.account.expiry} value={days} options={dayOptions} onChange={setDays} />
          <button type="submit" className="primary">{t.account.createToken}</button>
        </form>
      </section>
    </Modal>
  );
}
