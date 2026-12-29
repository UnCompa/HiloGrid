import { useCallback, useEffect, useState } from "react";
import { api } from "../../shared/api";
import { Dialog } from "../../shared/Dialog";
import { Modal } from "../../shared/Modal";
import { animateList } from "../../shared/motion";
import { attempt, notify } from "../../shared/toast";
import { LIMITS, type User } from "../../shared/types";

export function UsersModal({ me, onClose }: { me: User; onClose: () => void }) {
  const [users, setUsers] = useState<User[]>([]);
  const [removing, setRemoving] = useState<User | null>(null);
  const [resetting, setResetting] = useState<User | null>(null);

  const load = useCallback(() => attempt("No se cargaron los usuarios", async () => setUsers(await api.users())), []);
  useEffect(() => {
    load();
  }, [load]);

  return (
    <Modal title="Usuarios" onClose={onClose}>
      <ul className="rows" ref={animateList}>
        {users.map((u) => (
          <li key={u.id}>
            <span>
              {u.name} <span className="muted">@{u.username}{u.is_admin && " · admin"}</span>
            </span>
            {u.id !== me.id && (
              <span className="inline">
                <button type="button" className="ghost small" onClick={() => setResetting(u)}>Contraseña</button>
                <button type="button" className="ghost small" onClick={() => setRemoving(u)}>Eliminar</button>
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
          if (await attempt("No se creó el usuario", () => api.createUser(account))) form.reset();
          load();
        }}
      >
        <h4>Nuevo usuario</h4>
        <input name="name" required maxLength={LIMITS.person} placeholder="Nombre" aria-label="Nombre" />
        <input name="username" required maxLength={LIMITS.username} placeholder="Usuario" aria-label="Usuario" autoComplete="off" />
        <input name="password" type="password" required minLength={LIMITS.passwordMin} maxLength={LIMITS.password} placeholder="Contraseña inicial" aria-label="Contraseña inicial" autoComplete="new-password" />
        <label className="check">
          <input name="is_admin" type="checkbox" /> Administrador
        </label>
        <button type="submit" className="primary">Crear usuario</button>
      </form>

      {removing && (
        <Dialog
          title={`¿Eliminar a ${removing.name}?`}
          confirmLabel="Eliminar"
          danger
          onClose={() => setRemoving(null)}
          onConfirm={async () => {
            await attempt("No se eliminó el usuario", () => api.deleteUser(removing.id));
            load();
          }}
        />
      )}
      {resetting && (
        <Dialog
          title={`Nueva contraseña para ${resetting.name}`}
          confirmLabel="Guardar"
          input={{ label: "Contraseña nueva", initial: "", maxLength: LIMITS.password, type: "password" }}
          onClose={() => setResetting(null)}
          onConfirm={async (password) => {
            if (await attempt("No se cambió la contraseña", () => api.resetPassword(resetting.id, password))) notify("Contraseña cambiada: sus sesiones y tokens quedan revocados");
          }}
        />
      )}
    </Modal>
  );
}
