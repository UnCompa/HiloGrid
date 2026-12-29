import { useState } from "react";
import { LIMITS } from "../../shared/types";
import { t } from "../../shared/i18n";

type Props = { onCreate: (name: string) => Promise<boolean>; placeholder: string; withButton?: boolean };

export function NewProjectForm({ onCreate, placeholder, withButton }: Props) {
  const [name, setName] = useState("");
  return (
    <form
      className={withButton ? "empty-form" : undefined}
      onSubmit={async (e) => {
        e.preventDefault();
        if (name.trim() && (await onCreate(name.trim()))) setName("");
      }}
    >
      <input value={name} onChange={(e) => setName(e.target.value)} placeholder={placeholder} aria-label={t.project.newProject} maxLength={LIMITS.name} />
      {withButton && <button type="submit" className="primary">{t.common.create}</button>}
    </form>
  );
}
