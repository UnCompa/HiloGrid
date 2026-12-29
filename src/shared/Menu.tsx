// Desplegables de la app sobre Radix: teclado, foco y ARIA resueltos.
// Sin <Portal>: el contenido queda dentro de su <dialog>, que si no lo taparía.
import * as Dropdown from "@radix-ui/react-dropdown-menu";
import { Fragment, type ReactNode } from "react";
import { IconArrow, IconCheck } from "./icons";
import { cx } from "./lib";

export type MenuItem = { label: ReactNode; icon?: ReactNode; danger?: boolean; onSelect: () => void };

type MenuProps = {
  trigger: ReactNode;
  items: MenuItem[];
  className?: string;
  label?: string;
  disabled?: boolean;
  align?: "start" | "end";
  /** Secciones finales de elegir un valor. */
  choices?: ChoiceProps<any>[];
};

const content = { className: "menu", sideOffset: 6, collisionPadding: 8 };

/** Menú de acciones. */
export function Menu({ trigger, items, className = "ghost small", label, disabled, align = "end", choices }: MenuProps) {
  return (
    <Dropdown.Root modal={false}>
      <Dropdown.Trigger className={className} aria-label={label} title={label} disabled={disabled}>
        {trigger}
      </Dropdown.Trigger>
      <Dropdown.Content {...content} align={align}>
        {items.map((item, i) => (
          // biome-ignore lint/suspicious/noArrayIndexKey: la lista no se reordena mientras el menú está abierto
          <Dropdown.Item key={i} className={cx("menu-item", item.danger && "danger")} onSelect={item.onSelect}>
            {item.icon}
            <span>{item.label}</span>
          </Dropdown.Item>
        ))}
        {choices?.map((choice) => (
          <Fragment key={choice.label}>
            <Dropdown.Label className="menu-label">{choice.label}</Dropdown.Label>
            <Choice {...choice} />
          </Fragment>
        ))}
      </Dropdown.Content>
    </Dropdown.Root>
  );
}

export type Option<T extends string> = { value: T; label: string; icon?: ReactNode };

type ChoiceProps<T extends string> = {
  label: string;
  value: T;
  options: readonly Option<T>[];
  /** `origin` es la opción pulsada. */
  onChange: (value: T, origin: Element) => void;
};

function Choice<T extends string>({ label, value, options, onChange }: ChoiceProps<T>) {
  return (
    <Dropdown.RadioGroup value={value} aria-label={label}>
      {options.map((o) => (
        <Dropdown.RadioItem key={o.value} value={o.value} className="menu-item" onSelect={(e) => onChange(o.value, e.currentTarget as Element)}>
          {o.icon}
          <span>{o.label}</span>
          <Dropdown.ItemIndicator className="menu-check">
            <IconCheck />
          </Dropdown.ItemIndicator>
        </Dropdown.RadioItem>
      ))}
    </Dropdown.RadioGroup>
  );
}

type PickerProps<T extends string> = ChoiceProps<T> & { className?: string };

/** Selector de un valor, en lugar de <select>. */
export function Picker<T extends string>({ value, options, onChange, label, className }: PickerProps<T>) {
  const current = options.find((o) => o.value === value);
  return (
    <Dropdown.Root modal={false}>
      <Dropdown.Trigger className={cx("picker", className)} aria-label={`${label}: ${current?.label ?? ""}`}>
        {current?.icon}
        <span>{current?.label}</span>
        <IconArrow width={12} height={12} />
      </Dropdown.Trigger>
      <Dropdown.Content {...content} align="start">
        <Choice label={label} value={value} options={options} onChange={onChange} />
      </Dropdown.Content>
    </Dropdown.Root>
  );
}
