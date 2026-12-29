import { useState } from "react";
import { api, UNAUTHORIZED } from "../../shared/api";
import { IconAccount, IconHelp, IconLogout, IconMembers, IconMore, IconTrash } from "../../shared/icons";
import { Menu } from "../../shared/Menu";
import { Assignee } from "../../shared/parts";
import { attempt } from "../../shared/toast";
import type { User } from "../../shared/types";
import { TrashModal } from "../trash/TrashModal";
import { AccountModal } from "./AccountModal";
import { UsersModal } from "./UsersModal";

export function UserMenu({ user, onTour }: { user: User; onTour: () => void }) {
  const [open, setOpen] = useState<"account" | "users" | "trash" | null>(null);
  const close = () => setOpen(null);

  async function logout() {
    // El mismo evento que una sesión caducada: Root vuelve a la pantalla de acceso.
    if (await attempt("No se cerró la sesión", api.logout)) window.dispatchEvent(new Event(UNAUTHORIZED));
  }

  return (
    <div className="user-menu" data-tour="user">
      <Menu
        className="user-trigger"
        align="start"
        label="Menú de usuario"
        trigger={
          <>
            <Assignee name={user.name} showName />
            <IconMore />
          </>
        }
        items={[
          { label: "Cuenta y agentes", icon: <IconAccount />, onSelect: () => setOpen("account") },
          ...(user.is_admin ? [{ label: "Usuarios", icon: <IconMembers />, onSelect: () => setOpen("users") }] : []),
          { label: "Papelera", icon: <IconTrash />, onSelect: () => setOpen("trash") },
          { label: "Ver tutorial", icon: <IconHelp />, onSelect: onTour },
          { label: "Salir", icon: <IconLogout />, onSelect: logout },
        ]}
      />
      {open === "account" && <AccountModal onClose={close} />}
      {open === "users" && <UsersModal me={user} onClose={close} />}
      {open === "trash" && <TrashModal onClose={close} />}
    </div>
  );
}
