import { type ReactNode, useState } from "react";
import { Dialog } from "../../shared/Dialog";
import { IconEdit, IconMembers, IconMore, IconTrash } from "../../shared/icons";
import { Logo } from "../../shared/Logo";
import { Menu, Picker } from "../../shared/Menu";
import { LIMITS, type Project } from "../../shared/types";
import { MembersDialog } from "./MembersDialog";

type Props = {
  project: Project;
  /** Menú de usuario para pantallas estrechas, donde no hay barra lateral. */
  menu: ReactNode;
  projects: Project[];
  onSelect: (id: number) => void;
  onRename: (id: number, name: string) => void;
  onDelete: (id: number) => void;
};

export function ProjectHeader({ project, menu, projects, onSelect, onRename, onDelete }: Props) {
  const [dialog, setDialog] = useState<"rename" | "delete" | "members" | null>(null);
  const close = () => setDialog(null);

  return (
    <div className="project-header">
      <div className="title-row">
        <div className="mobile-only"><Logo /></div>
        <div className="mobile-only project-select">
          <Picker label="Proyecto" value={String(project.id)} onChange={(id) => onSelect(Number(id))} options={projects.map((p) => ({ value: String(p.id), label: p.name }))} />
        </div>
        <h2 className="desktop-only">{project.name}</h2>
        <span className="progress-text">{project.done}/{project.total} completadas</span>
        <span className="spacer" />
        <Menu
          label="Acciones del proyecto"
          trigger={<IconMore />}
          items={[
            { label: "Miembros", icon: <IconMembers />, onSelect: () => setDialog("members") },
            ...(project.role === "owner"
              ? [
                  { label: "Renombrar", icon: <IconEdit />, onSelect: () => setDialog("rename") },
                  { label: "Eliminar proyecto", icon: <IconTrash />, danger: true, onSelect: () => setDialog("delete") },
                ]
              : []),
          ]}
        />
        <div className="mobile-only">{menu}</div>
      </div>
      <progress className="project-progress" value={project.done} max={project.total || 1} aria-label="Progreso del proyecto" />

      {dialog === "members" && <MembersDialog project={project} onClose={close} />}
      {dialog === "rename" && (
        <Dialog
          title="Renombrar proyecto"
          confirmLabel="Guardar"
          input={{ label: "Nombre del proyecto", initial: project.name, maxLength: LIMITS.name }}
          onClose={close}
          onConfirm={(name) => name !== project.name && onRename(project.id, name)}
        />
      )}
      {dialog === "delete" && (
        <Dialog title={`¿Enviar "${project.name}" y todas sus tareas a la papelera?`} confirmLabel="Enviar a la papelera" danger onClose={close} onConfirm={() => onDelete(project.id)} />
      )}
    </div>
  );
}
