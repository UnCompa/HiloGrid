import { useEffect, useState } from "react";
import { api } from "../../shared/api";
import { Picker } from "../../shared/Menu";
import { Modal } from "../../shared/Modal";
import { animateList, collapse } from "../../shared/motion";
import { attempt } from "../../shared/toast";
import { LIMITS, type Member, type Project, type Role, ROLE_KEYS } from "../../shared/types";
import { t } from "../../shared/i18n";

export function MembersDialog({ project, onClose }: { project: Project; onClose: () => void }) {
  const [members, setMembers] = useState<Member[]>([]);
  const [newRole, setNewRole] = useState<Role>("editor");
  const roleOptions = ROLE_KEYS.map((role) => ({ value: role, label: t.role[role] }));
  const manage = project.role === "owner";

  useEffect(() => {
    attempt(t.members.loadFailed, async () => setMembers(await api.members(project.id)));
  }, [project.id]);

  const change = (action: () => Promise<Member[]>) => attempt(t.members.changeFailed, async () => setMembers(await action()));

  return (
    <Modal title={t.members.title(project.name)} onClose={onClose}>
      <p className="muted">{t.members.adminsNote}</p>
      <ul className="rows" ref={animateList}>
        {members.map((m) => (
          <li key={m.user_id} data-row={`member-${m.user_id}`}>
            <span>{m.name} <span className="muted">@{m.username}</span></span>
            {manage ? (
              <span className="inline">
                <Picker label={t.members.roleOf(m.name)} value={m.role} options={roleOptions} onChange={(role) => change(() => api.setMember(project.id, m.username, role))} />
                <button type="button" className="ghost small" onClick={() => collapse(`[data-row="member-${m.user_id}"]`, () => change(() => api.removeMember(project.id, m.user_id)))}>{t.common.remove}</button>
              </span>
            ) : (
              <span className="muted">{t.role[m.role]}</span>
            )}
          </li>
        ))}
      </ul>
      {manage && (
        <form
          className="inline"
          onSubmit={async (e) => {
            e.preventDefault();
            const form = e.currentTarget;
            const data = new FormData(form);
            if (await change(() => api.setMember(project.id, String(data.get("username")).trim(), newRole))) form.reset();
          }}
        >
          <input name="username" required maxLength={LIMITS.username} placeholder={t.members.username} aria-label={t.members.addUser} />
          <Picker label={t.members.role} value={newRole} options={roleOptions} onChange={setNewRole} />
          <button type="submit" className="primary">{t.common.add}</button>
        </form>
      )}
    </Modal>
  );
}
