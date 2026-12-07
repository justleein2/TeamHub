// Small display helpers shared across pages.
// Firestore Timestamps, Dates and ISO strings all become a Date (or null).
export function toDate(value) {
  if (value === null || value === undefined) return null;

  let date;
  if (value instanceof Date) {
    date = value;
  } else if (typeof value === "string" || typeof value === "number") {
    date = new Date(value);
  } else if (typeof value === "object") {
    try {
      if (typeof value.toDate !== "function") return null;
      date = value.toDate();
    } catch {
      return null;
    }
  } else {
    return null;
  }

  return date instanceof Date && !Number.isNaN(date.getTime()) ? date : null;
}

// Return Users Full Name
export function fullName(p) {
  if (!p) return "";
  return [p.firstName, p.lastName].filter(Boolean).join(" ");
}

// Return User Initials
export function initials(name) {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (!parts.length) return "?";
  return ((parts[0][0] ?? "") + (parts.length > 1 ? parts[parts.length - 1][0] : "")).toUpperCase();
}


export function relativeTime(date, now = new Date()) {
  if (!date) return "";
  const diff = (now.getTime() - date.getTime()) / 1000;
  if (diff < 60) return "Just now";
  if (diff < 3600) return `${Math.floor(diff / 60)}m ago`;
  if (diff < 86400) return `${Math.floor(diff / 3600)}h ago`;
  if (diff < 86400 * 7) return `${Math.floor(diff / 86400)}d ago`;
  return date.toLocaleDateString(undefined, { month: "short", day: "numeric" });
}

// Returns Event Date data 
export function eventDay(iso, allDay) {
  const d = new Date(iso);
  const opts = allDay ? { timeZone: "UTC" } : {};
  return {
    weekday: d.toLocaleDateString(undefined, { weekday: "short", ...opts }),
    month: d.toLocaleDateString(undefined, { month: "short", ...opts }),
    day: d.toLocaleDateString(undefined, { day: "numeric", ...opts }),
  };
}

// Returns Event Time
export function eventTime(iso, end, allDay) {
  if (allDay) return "All day";
  const fmt = (s) =>
    new Date(s).toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" });
  return end ? `${fmt(iso)} – ${fmt(end)}` : fmt(iso);
}

// Returns Class Name for UI
export function cx(...classes) {
  return classes.filter(Boolean).join(" ");
}

// Full date for the event page
export function eventFullDate(start, end, allDay) {
  const opts = { weekday: "long", month: "long", day: "numeric", year: "numeric", ...(allDay ? { timeZone: "UTC" } : {}) };
  const s = new Date(start).toLocaleDateString(undefined, opts);
  if (!end) return s;
  const e = new Date(end).toLocaleDateString(undefined, opts);
  return e === s ? s : `${s} – ${e}`;
}

// Opens Apple Maps or Google Maps 
export function mapsUrl(location) {
  const q = encodeURIComponent(location);
  const isApple = /iPad|iPhone|iPod/.test(navigator.userAgent);
  return isApple
    ? `https://maps.apple.com/?q=${q}`
    : `https://www.google.com/maps/search/?api=1&query=${q}`;
}

// Team-only events are gray, public events are crimson
export const eventColor = (event) =>
  event.visibility === "team" ? "var(--silver)" : "var(--crimson)";