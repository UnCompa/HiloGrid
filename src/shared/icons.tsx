// Iconsax, con los nombres de la app. Decorativos: el texto accesible lo pone quien los usa.
import {
  Add, InfoCircle, More, TickCircle, ArrowDown2, ArrowRight, Edit2, Element3, Forbidden2, type Icon, Judge, Link21, Logout, MessageText1, People, RowVertical,
  Category2, TaskSquare, Monitor, Moon, Notification, SearchNormal1, Setting2, Sun1, Trash,
} from "iconsax-reactjs";
import type { ComponentProps } from "react";

export type IconProps = ComponentProps<Icon>;
const icon = (Source: Icon) => (p: IconProps) => <Source size={14} color="currentColor" aria-hidden="true" {...p} />;

export const IconThread = icon(MessageText1);
export const IconDecision = icon(Judge);
export const IconBlock = icon(Forbidden2);
export const IconNext = icon(ArrowRight);
export const IconLink = icon(Link21);
export const IconSearch = icon(SearchNormal1);
export const IconGrid = icon(Element3);
export const IconTable = icon(RowVertical);
export const IconPlus = icon(Add);
export const IconArrow = icon(ArrowDown2);
export const IconMembers = icon(People);
export const IconEdit = icon(Edit2);
export const IconTrash = icon(Trash);
export const IconAccount = icon(Setting2);
export const IconLogout = icon(Logout);
export const IconMore = icon(More);
export const IconCheck = icon(TickCircle);
export const IconHelp = icon(InfoCircle);
export const IconLight = icon(Sun1);
export const IconDark = icon(Moon);
export const IconSystem = icon(Monitor);
export const IconOverview = icon(Category2);
export const IconMine = icon(TaskSquare);
// Iconsax no trae un aspa suelta: es su "más" girado.
const Plus = icon(Add);
export const IconClose = (p: IconProps) => <Plus {...p} style={{ rotate: "45deg", ...p.style }} />;
export const IconInbox = icon(Notification);
