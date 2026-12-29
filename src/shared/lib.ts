export const cx = (...a: (string | false | null | undefined)[]) => a.filter(Boolean).join(" ");

/** SQLite antiguo guardaba "YYYY-MM-DD HH:MM:SS" (UTC); el nuevo, ISO. */
export const parseDate = (s: string) => new Date(s.includes("T") ? s : `${s.replace(" ", "T")}Z`);

const rtf = new Intl.RelativeTimeFormat("es", { numeric: "auto" });
export function timeAgo(s: string) {
  const sec = (parseDate(s).getTime() - Date.now()) / 1000;
  const abs = Math.abs(sec);
  if (abs < 60) return "ahora";
  if (abs < 3600) return rtf.format(Math.round(sec / 60), "minute");
  if (abs < 86400) return rtf.format(Math.round(sec / 3600), "hour");
  if (abs < 7 * 86400) return rtf.format(Math.round(sec / 86400), "day");
  return parseDate(s).toLocaleDateString("es", { day: "numeric", month: "short" });
}

export const initials = (name: string) =>
  name.trim().split(/\s+/).slice(0, 2).map((w) => w[0]?.toUpperCase() ?? "").join("");
