function parseDate(value: string): Date {
  const dateOnly = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (dateOnly) return new Date(Number(dateOnly[1]), Number(dateOnly[2]) - 1, Number(dateOnly[3]));
  return new Date(value);
}

export function formatDate(value: string | null | undefined): string {
  if (!value) return "—";
  const date = parseDate(value);
  if (Number.isNaN(date.getTime())) return "—";
  return date.toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

export function formatShortDate(value: string | null | undefined): string {
  if (!value) return "—";
  const date = parseDate(value);
  if (Number.isNaN(date.getTime())) return "—";
  return date.toLocaleDateString(undefined, { month: "short", day: "numeric" });
}

export function formatTime(value: string | null | undefined): string {
  if (!value) return "—";
  const date = parseDate(value);
  if (Number.isNaN(date.getTime())) return "—";
  return date.toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" });
}

export function formatDateTime(value: string | null | undefined): string {
  if (!value) return "—";
  return `${formatDate(value)} · ${formatTime(value)}`;
}

export function relativeTime(value: string | null | undefined): string {
  if (!value) return "—";
  const date = parseDate(value);
  if (Number.isNaN(date.getTime())) return "—";
  const diff = Date.now() - date.getTime();
  const future = diff < 0;
  const absolute = Math.abs(diff);
  const minute = 60_000;
  const hour = 3_600_000;
  const day = 86_400_000;
  if (absolute < minute) return "Just now";
  if (absolute < hour) {
    const minutes = Math.floor(absolute / minute);
    return future ? `In ${minutes} min` : `${minutes} min ago`;
  }
  if (absolute < day) {
    const hours = Math.floor(absolute / hour);
    return future ? `In ${hours} hr` : `${hours} hr ago`;
  }
  if (absolute < day * 7) {
    const days = Math.floor(absolute / day);
    return future ? `In ${days} day${days === 1 ? "" : "s"}` : `${days} day${days === 1 ? "" : "s"} ago`;
  }
  return formatDate(value);
}

export function groupDate(value: string): "Today" | "Yesterday" | "This week" | "Earlier" {
  const date = parseDate(value);
  const now = new Date();
  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const time = date.getTime();
  if (time >= startOfToday) return "Today";
  if (time >= startOfToday - 86_400_000) return "Yesterday";
  if (time >= startOfToday - 6 * 86_400_000) return "This week";
  return "Earlier";
}

export function initials(name: string): string {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join("");
}

export function firstName(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  const honorific = /^(dr|mr|mrs|ms|prof|sir|madam)\.?$/i;
  return parts.find((part) => !honorific.test(part)) || parts[0] || name;
}

export function titleCase(value: string): string {
  return value
    .replace(/_/g, " ")
    .replace(/\b\w/g, (letter) => letter.toUpperCase());
}

export function round(value: number, digits = 0): number {
  const factor = 10 ** digits;
  return Math.round(value * factor) / factor;
}

export function speciesShortName(species: string): string {
  if (species.includes("pennsylvanica")) return "Green ash";
  if (species.includes("americana")) return "White ash";
  if (species.includes("nigra")) return "Black ash";
  if (species.includes("quadrangulata")) return "Blue ash";
  return "Ash tree";
}

export function countdown(value: string): string {
  const diff = new Date(value).getTime() - Date.now();
  if (diff <= 0) return "Ended";
  const days = Math.floor(diff / 86_400_000);
  if (days > 0) return `${days} day${days === 1 ? "" : "s"} left`;
  const hours = Math.max(1, Math.floor(diff / 3_600_000));
  return `${hours} hr${hours === 1 ? "" : "s"} left`;
}

export function weekendDate(value: string): string {
  return new Date(value).toLocaleDateString(undefined, {
    weekday: "short",
    month: "short",
    day: "numeric",
  });
}

export function eventTime(value: string, durationMinutes: number): string {
  const start = new Date(value);
  const end = new Date(start.getTime() + durationMinutes * 60_000);
  return `${start.toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" })} – ${end.toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" })}`;
}

export function cx(...values: Array<string | false | null | undefined>): string {
  return values.filter(Boolean).join(" ");
}

export function formatDistance(km: number): string {
  if (!Number.isFinite(km)) return "—";
  if (km < 0.1) return `${Math.round(km * 1000)} m away`;
  if (km < 10) return `${km.toFixed(1)} km away`;
  return `${Math.round(km)} km away`;
}
