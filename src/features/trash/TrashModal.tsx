import { useCallback, useEffect, useState } from "react";
import { api } from "../../shared/api";
import { Dialog } from "../../shared/Dialog";
import { timeAgo } from "../../shared/lib";
import { Modal } from "../../shared/Modal";
import { animateList } from "../../shared/motion";
import { attempt } from "../../shared/toast";
import type { Trash } from "../../shared/types";

type Item = { kind: "projects" | "tasks"; id: number; name: string; detail: string; deleted_at: string };

export function TrashModal({ onClose }: { onClose: () => void }) {
  const [items, setItems] = useState<Item[] | null>(null);
  const [purging, setPurging] = useState<Item | null>(null);

  const load = useCallback(
    () =>
      attempt("No se cargó la papelera", async () => {
        const { projects, tasks }: Trash = await api.trash();
        setItems([
          ...projects.map((p) => ({ ...p, kind: "projects" as const, detail: "Proyecto" })),
          ...tasks.map((t) => ({ ...t, kind: "tasks" as const, name: t.title, detail: `Tarea de ${t.project_name}` })),
        ]);
      }),
    [],
  );
  useEffect(() => {
    load();
  }, [load]);

  // El tablero se entera por SSE; aquí solo se recarga la lista.
  async function run(what: string, action: () => Promise<unknown>) {
    await attempt(what, action);
    load();
  }

  return (
    <Modal title="Papelera" onClose={onClose}>
      <p className="muted">Lo eliminado se guarda aquí, con sus hilos, hasta que lo elimines definitivamente.</p>
      <ul className="rows" ref={animateList}>
        {items?.map((item) => (
          <li key={`${item.kind}-${item.id}`}>
            <span>
              {item.name} <span className="muted">· {item.detail} · {timeAgo(item.deleted_at)}</span>
            </span>
            <span className="inline">
              <button type="button" className="ghost small" aria-label={`Restaurar ${item.name}`} onClick={() => run("No se pudo restaurar", () => api.restore(item.kind, item.id))}>Restaurar</button>
              <button type="button" className="ghost small" aria-label={`Eliminar definitivamente ${item.name}`} onClick={() => setPurging(item)}>Eliminar definitivamente</button>
            </span>
          </li>
        ))}
      </ul>
      {items?.length === 0 && <p className="muted">La papelera está vacía.</p>}

      {purging && (
        <Dialog
          title={`¿Eliminar definitivamente "${purging.name}"${purging.kind === "projects" ? " y todas sus tareas" : ""}? No se puede deshacer.`}
          confirmLabel="Eliminar definitivamente"
          danger
          onClose={() => setPurging(null)}
          onConfirm={() => run("No se pudo eliminar", () => api.purge(purging.kind, purging.id))}
        />
      )}
    </Modal>
  );
}
