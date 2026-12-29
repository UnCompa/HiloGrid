// Desplegables de la app sobre Radix: teclado, foco y ARIA resueltos.
// Sin <Portal>: el contenido queda dentro de su <dialog>, que si no lo taparía.
import * as Dropdown from "@radix-ui/react-dropdown-menu";
import type { ReactNode } from "react";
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
};

const content = { className: "menu", sideOffset: 6, collisionPadding: 8 };

/** Menú de acciones. */
export function Menu({ trigger, items, className = "ghost small", label, disabled, align = "end" }: MenuProps) {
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
      </Dropdown.Content>
    </Dropdown.Root>
  );
}

export type Option<T extends string> = { value: T; label: string; icon?: ReactNode };

type PickerProps<T extends string> = {
  value: T;
  options: readonly Option<T>[];
  onChange: (value: T) => void;
  label: string;
  className?: string;
};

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
        <Dropdown.RadioGroup value={value} onValueChange={(v) => onChange(v as T)}>
          {options.map((o) => (
            <Dropdown.RadioItem key={o.value} value={o.value} className="menu-item">
              {o.icon}
              <span>{o.label}</span>
              <Dropdown.ItemIndicator className="menu-check">
                <IconCheck />
              </Dropdown.ItemIndicator>
            </Dropdown.RadioItem>
          ))}
        </Dropdown.RadioGroup>
      </Dropdown.Content>
    </Dropdown.Root>
  );
}
