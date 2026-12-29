import { type ReactNode, useState } from "react";
import { Decode } from "../../shared/Decode";
import { Dialog } from "../../shared/Dialog";
import { IconEdit, IconLink, IconMembers, IconMore, IconTrash } from "../../shared/icons";
import { Logo } from "../../shared/Logo";
import { Menu, Picker } from "../../shared/Menu";
import { LIMITS, type Project } from "../../shared/types";
import { GithubDialog } from "./GithubDialog";
import { MembersDialog } from "./MembersDialog";
import { t } from "../../shared/i18n";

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
  const [dialog, setDialog] = useState<"rename" | "delete" | "members" | "github" | null>(null);
  const close = () => setDialog(null);

  return (
    <div className="project-header">
      <div className="title-row">
        <div className="mobile-only"><Logo /></div>
        <div className="mobile-only project-select">
          <Picker label={t.project.project} value={String(project.id)} onChange={(id) => onSelect(Number(id))} options={projects.map((p) => ({ value: String(p.id), label: p.name }))} />
        </div>
        <h2 className="desktop-only"><Decode key={project.id} text={project.name} /></h2>
        <span className="progress-text">{t.project.completed(project.done, project.total)}</span>
        <span className="spacer" />
        <Menu
          label={t.project.actions}
          trigger={<IconMore />}
          items={[
            { label: t.project.members, icon: <IconMembers />, onSelect: () => setDialog("members") },
            ...(project.role === "owner"
              ? [
                  { label: t.project.rename, icon: <IconEdit />, onSelect: () => setDialog("rename") },
                  { label: t.project.github, icon: <IconLink />, onSelect: () => setDialog("github") },
                  { label: t.project.delete, icon: <IconTrash />, danger: true, onSelect: () => setDialog("delete") },
                ]
              : []),
          ]}
        />
        <div className="mobile-only">{menu}</div>
      </div>
      <progress className="project-progress" value={project.done} max={project.total || 1} aria-label={t.project.progress} />

      {dialog === "members" && <MembersDialog project={project} onClose={close} />}
      {dialog === "github" && <GithubDialog project={project} onClose={close} />}
      {dialog === "rename" && (
        <Dialog
          title={t.project.renameTitle}
          confirmLabel={t.common.save}
          input={{ label: t.project.name, initial: project.name, maxLength: LIMITS.name }}
          onClose={close}
          onConfirm={(name) => name !== project.name && onRename(project.id, name)}
        />
      )}
      {dialog === "delete" && (
        <Dialog title={t.project.trashTitle(project.name)} confirmLabel={t.project.toTrash} danger onClose={close} onConfirm={() => onDelete(project.id)} />
      )}
    </div>
  );
}
