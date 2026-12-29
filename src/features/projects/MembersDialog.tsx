import { useEffect, useState } from "react";
import { api } from "../../shared/api";
import { Picker } from "../../shared/Menu";
import { Modal } from "../../shared/Modal";
import { animateList } from "../../shared/motion";
import { attempt } from "../../shared/toast";
import { LIMITS, type Member, type Project, type Role, ROLES } from "../../shared/types";

const roleOptions = ROLES.map((r) => ({ value: r.key, label: r.label }));

export function MembersDialog({ project, onClose }: { project: Project; onClose: () => void }) {
  const [members, setMembers] = useState<Member[]>([]);
  const [newRole, setNewRole] = useState<Role>("editor");
  const manage = project.role === "owner";

  useEffect(() => {
    attempt("No se cargaron los miembros", async () => setMembers(await api.members(project.id)));
  }, [project.id]);

  const change = (action: () => Promise<Member[]>) => attempt("No se cambió el acceso", async () => setMembers(await action()));

  return (
    <Modal title={`Miembros de ${project.name}`} onClose={onClose}>
      <p className="muted">Los administradores tienen acceso a todos los proyectos.</p>
      <ul className="rows" ref={animateList}>
        {members.map((m) => (
          <li key={m.user_id}>
            <span>{m.name} <span className="muted">@{m.username}</span></span>
            {manage ? (
              <span className="inline">
                <Picker label={`Rol de ${m.name}`} value={m.role} options={roleOptions} onChange={(role) => change(() => api.setMember(project.id, m.username, role))} />
                <button type="button" className="ghost small" onClick={() => change(() => api.removeMember(project.id, m.user_id))}>Quitar</button>
              </span>
            ) : (
              <span className="muted">{ROLES.find((r) => r.key === m.role)?.label}</span>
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
          <input name="username" required maxLength={LIMITS.username} placeholder="Usuario" aria-label="Usuario a añadir" />
          <Picker label="Rol" value={newRole} options={roleOptions} onChange={setNewRole} />
          <button type="submit" className="primary">Añadir</button>
        </form>
      )}
    </Modal>
  );
}
