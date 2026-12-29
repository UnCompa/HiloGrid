import { initials } from "./lib";

const SHOWN = 5;

/** Avatares apilados que se abren al pasar el cursor o recibir el foco, con los nombres debajo. */
export function AvatarFan({ names, label }: { names: string[]; label: string }) {
  if (!names.length) return null;
  const hidden = names.length - SHOWN;
  return (
    // biome-ignore lint/a11y/noNoninteractiveTabindex: el foco es la vía de teclado para desplegarlos
    // biome-ignore lint/a11y/useSemanticElements: un fieldset es para controles de formulario
    <span className="fan" tabIndex={0} role="group" aria-label={`${label}: ${names.join(", ")}`}>
      {names.slice(0, SHOWN).map((name, i) => (
        // biome-ignore lint/suspicious/noArrayIndexKey: dos personas pueden llamarse igual
        <span className="avatar" key={i} aria-hidden>
          {initials(name)}
        </span>
      ))}
      {hidden > 0 && (
        <span className="avatar" aria-hidden>
          +{hidden}
        </span>
      )}
      <span className="fan-names" aria-hidden>
        {names.join(", ")}
      </span>
    </span>
  );
}
