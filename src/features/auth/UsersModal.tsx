import { useCallback, useEffect, useState } from "react";
import { api } from "../../shared/api";
import { Dialog } from "../../shared/Dialog";
import { Modal } from "../../shared/Modal";
import { animateList, collapse } from "../../shared/motion";
import { attempt, notify } from "../../shared/toast";
import { LIMITS, type User } from "../../shared/types";
import { t } from "../../shared/i18n";

export function UsersModal({ me, onClose }: { me: User; onClose: () => void }) {
  const [users, setUsers] = useState<User[]>([]);
  const [removing, setRemoving] = useState<User | null>(null);
  const [resetting, setResetting] = useState<User | null>(null);

  const load = useCallback(() => attempt(t.users.loadFailed, async () => setUsers(await api.users())), []);
  useEffect(() => {
    load();
  }, [load]);

  return (
    <Modal title={t.users.title} onClose={onClose}>
      <ul className="rows" ref={animateList}>
        {users.map((u) => (
          <li key={u.id} data-row={`user-${u.id}`}>
            <span>
              {u.name} <span className="muted">@{u.username}{u.is_admin && ` · ${t.users.admin}`}</span>
            </span>
            {u.id !== me.id && (
              <span className="inline">
                <button type="button" className="ghost small" onClick={() => setResetting(u)}>{t.users.password}</button>
                <button type="button" className="ghost small" onClick={() => setRemoving(u)}>{t.common.delete}</button>
              </span>
            )}
          </li>
        ))}
      </ul>

      <form
        className="stack"
        onSubmit={async (e) => {
          e.preventDefault();
          const form = e.currentTarget;
          const data = new FormData(form);
          const account = {
            username: String(data.get("username")),
            name: String(data.get("name")),
            password: String(data.get("password")),
            is_admin: data.get("is_admin") === "on",
          };
          if (await attempt(t.users.createFailed, () => api.createUser(account))) form.reset();
          load();
        }}
      >
        <h4>{t.users.newUser}</h4>
        <input name="name" required maxLength={LIMITS.person} placeholder={t.users.name} aria-label={t.users.name} />
        <input name="username" required maxLength={LIMITS.username} placeholder={t.users.username} aria-label={t.users.username} autoComplete="off" />
        <input name="password" type="password" required minLength={LIMITS.passwordMin} maxLength={LIMITS.password} placeholder={t.users.initialPassword} aria-label={t.users.initialPassword} autoComplete="new-password" />
        <label className="check">
          <input name="is_admin" type="checkbox" /> {t.users.administrator}
        </label>
        <button type="submit" className="primary">{t.users.createUser}</button>
      </form>

      {removing && (
        <Dialog
          title={t.users.deleteTitle(removing.name)}
          confirmLabel={t.common.delete}
          danger
          onClose={() => setRemoving(null)}
          onConfirm={() =>
            collapse(`[data-row="user-${removing.id}"]`, async () => {
              const ok = await attempt(t.users.deleteFailed, () => api.deleteUser(removing.id));
              await load();
              return ok;
            })
          }
        />
      )}
      {resetting && (
        <Dialog
          title={t.users.resetTitle(resetting.name)}
          confirmLabel={t.common.save}
          input={{ label: t.account.newPassword, initial: "", maxLength: LIMITS.password, type: "password" }}
          onClose={() => setResetting(null)}
          onConfirm={async (password) => {
            if (await attempt(t.account.passwordFailed, () => api.resetPassword(resetting.id, password))) notify(t.users.reset);
          }}
        />
      )}
    </Modal>
  );
}
