import { useEffect, useState } from "react";
import { api } from "../../shared/api";
import { Dialog } from "../../shared/Dialog";
import { lang, t } from "../../shared/i18n";
import { parseDate } from "../../shared/lib";
import { Modal } from "../../shared/Modal";
import { attempt } from "../../shared/toast";
import type { Project } from "../../shared/types";

/** Webhook de GitHub del proyecto: URL, secreto (visible una vez), rotar y revocar. */
export function GithubDialog({ project, onClose }: { project: Project; onClose: () => void }) {
  const [since, setSince] = useState<string | null>(null);
  const [secret, setSecret] = useState<string | null>(null);
  const [confirm, setConfirm] = useState<"rotate" | "revoke" | null>(null);

  useEffect(() => {
    attempt(t.github.loadFailed, async () => setSince((await api.webhook(project.id)).created_at));
  }, [project.id]);

  const generate = () =>
    attempt(t.github.changeFailed, async () => {
      setSecret((await api.createWebhook(project.id)).secret);
      setSince(new Date().toISOString());
    });
  const revoke = () =>
    attempt(t.github.changeFailed, async () => {
      await api.deleteWebhook(project.id);
      setSecret(null);
      setSince(null);
    });

  return (
    <Modal title={t.github.title(project.name)} onClose={onClose}>
      <div className="stack">
        <p className="muted">{t.github.intro}</p>
        <p>
          {t.github.url} <code>{`${location.origin}/api/webhooks/github/${project.id}`}</code>
        </p>
        <ol className="steps">
          {t.github.steps.map((step) => (
            <li key={step}>{step}</li>
          ))}
        </ol>
        {secret && (
          <div className="secret">
            <p>{t.github.copyNow}</p>
            <code>{secret}</code>
          </div>
        )}
        <p className="muted">{since ? t.github.active(parseDate(since).toLocaleDateString(lang)) : t.github.inactive}</p>
        <div className="inline">
          {since ? (
            <>
              <button type="button" className="ghost" onClick={() => setConfirm("rotate")}>{t.github.rotate}</button>
              <button type="button" className="ghost" onClick={() => setConfirm("revoke")}>{t.github.revoke}</button>
            </>
          ) : (
            <button type="button" className="primary" onClick={generate}>{t.github.generate}</button>
          )}
        </div>
      </div>
      {confirm && (
        <Dialog
          title={confirm === "rotate" ? t.github.rotateTitle : t.github.revokeTitle}
          confirmLabel={confirm === "rotate" ? t.github.rotate : t.github.revoke}
          danger
          onClose={() => setConfirm(null)}
          onConfirm={confirm === "rotate" ? generate : revoke}
        />
      )}
    </Modal>
  );
}
