import type { SVGProps } from "react";

const base = {
  width: 14, height: 14, viewBox: "0 0 16 16", fill: "none", stroke: "currentColor",
  strokeWidth: 1.5, strokeLinecap: "round", strokeLinejoin: "round", "aria-hidden": true,
} as const;
type P = SVGProps<SVGSVGElement>;

export const IconThread = (p: P) => <svg {...base} {...p}><path d="M2.5 3h11v7.5H7L4 13v-2.5H2.5z" /></svg>;
export const IconDecision = (p: P) => <svg {...base} {...p}><path d="M8 2l5 6-5 6-5-6z" /></svg>;
export const IconBlock = (p: P) => <svg {...base} {...p}><circle cx="8" cy="8" r="5.5" /><path d="M4.2 11.8l7.6-7.6" /></svg>;
export const IconNext = (p: P) => <svg {...base} {...p}><path d="M3 8h9M8.5 4.5L12 8l-3.5 3.5" /></svg>;
export const IconLink = (p: P) => <svg {...base} {...p}><path d="M6.5 9.5l3-3M5.2 7L3.9 8.3a2.5 2.5 0 003.5 3.5L8.7 10.5M10.8 9l1.3-1.3a2.5 2.5 0 00-3.5-3.5L7.3 5.5" /></svg>;
export const IconSearch = (p: P) => <svg {...base} {...p}><circle cx="7" cy="7" r="4" /><path d="M10 10l3.5 3.5" /></svg>;
export const IconGrid = (p: P) => <svg {...base} {...p}><rect x="2.5" y="2.5" width="4.5" height="11" rx="1" /><rect x="9" y="2.5" width="4.5" height="7" rx="1" /></svg>;
export const IconTable = (p: P) => <svg {...base} {...p}><path d="M2.5 4h11M2.5 8h11M2.5 12h11" /></svg>;
export const IconClose = (p: P) => <svg {...base} {...p}><path d="M4 4l8 8M12 4l-8 8" /></svg>;
export const IconPlus = (p: P) => <svg {...base} {...p}><path d="M8 3v10M3 8h10" /></svg>;
export const IconArrow = (p: P) => <svg {...base} {...p}><path d="M4 6l4 4 4-4" /></svg>;
