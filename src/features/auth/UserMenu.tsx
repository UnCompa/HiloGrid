import { useState } from "react";
import { api, UNAUTHORIZED } from "../../shared/api";
import { IconAccount, IconHelp, IconLogout, IconMembers, IconMore, IconTrash } from "../../shared/icons";
import { Menu } from "../../shared/Menu";
import { Assignee } from "../../shared/parts";
import { useThemeChoice } from "../../shared/themeOptions";
import { attempt } from "../../shared/toast";
import type { User } from "../../shared/types";
import { TrashModal } from "../trash/TrashModal";
import { AccountModal } from "./AccountModal";
import { UsersModal } from "./UsersModal";
import { t, useLangChoice } from "../../shared/i18n";

export function UserMenu({ user, onTour }: { user: User; onTour: () => void }) {
  const [open, setOpen] = useState<"account" | "users" | "trash" | null>(null);
  const close = () => setOpen(null);
  const theme = useThemeChoice();
  const language = useLangChoice();

  async function logout() {
    // El mismo evento que una sesión caducada: Root vuelve a la pantalla de acceso.
    if (await attempt(t.auth.logoutFailed, api.logout)) window.dispatchEvent(new Event(UNAUTHORIZED));
  }

  return (
    <div className="user-menu" data-tour="user">
      <Menu
        className="user-trigger"
        align="start"
        label={t.userMenu.label}
        choices={[theme, language]}
        trigger={
          <>
            <Assignee name={user.name} showName />
            <IconMore />
          </>
        }
        items={[
          { label: t.userMenu.account, icon: <IconAccount />, onSelect: () => setOpen("account") },
          ...(user.is_admin ? [{ label: t.userMenu.users, icon: <IconMembers />, onSelect: () => setOpen("users") }] : []),
          { label: t.userMenu.trash, icon: <IconTrash />, onSelect: () => setOpen("trash") },
          { label: t.userMenu.tour, icon: <IconHelp />, onSelect: onTour },
          { label: t.userMenu.logout, icon: <IconLogout />, onSelect: logout },
        ]}
      />
      {open === "account" && <AccountModal onClose={close} />}
      {open === "users" && <UsersModal me={user} onClose={close} />}
      {open === "trash" && <TrashModal onClose={close} />}
    </div>
  );
}
