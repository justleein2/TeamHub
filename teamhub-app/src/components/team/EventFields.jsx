import Icon from "../ui/Icon";
import { inputClass } from "../ui/Field";
import { cx } from "../../lib/format";

const pad = (n) => String(n).padStart(2, "0");

export const emptyEvent = (id) => ({
  ...(id && { id }),
  title: "", date: "", startTime: "", endTime: "", location: "", allDay: false, visibility: "team",
});

// Firestore event { start ISO, end ISO } -> form event
export function toFormEvent({ start, end, ...rest }) {
  const base = {
    ...rest,
    location: rest.location ?? "",
    allDay: Boolean(rest.allDay),
    visibility: rest.visibility ?? "public", // older events have no visibility and are public
  };
  // All-day events are stored in UTC
  if (base.allDay) return { ...base, date: start.slice(0, 10), startTime: "", endTime: "" };
  const s = new Date(start);
  const e = end ? new Date(end) : null;
  return {
    ...base,
    date: `${s.getFullYear()}-${pad(s.getMonth() + 1)}-${pad(s.getDate())}`,
    startTime: `${pad(s.getHours())}:${pad(s.getMinutes())}`,
    endTime: e ? `${pad(e.getHours())}:${pad(e.getMinutes())}` : "",
  };
}

// form event -> Firestore event. teamId / teamName are display-only fields the Schedule tab adds; they're not saved.
export function toDbEvent({ id, teamId, teamName, date, startTime, endTime, ...rest }) {
  const start = rest.allDay ? new Date(`${date}T00:00:00.000Z`) : new Date(`${date}T${startTime}`);
  const end = rest.allDay
    ? new Date(`${date}T23:59:59.999Z`)
    : endTime ? new Date(`${date}T${endTime}`) : null;
  return {
    ...rest,
    title: rest.title.trim(),
    location: rest.location.trim(),
    start: start.toISOString(),
    end: end ? end.toISOString() : null,
  };
}

// "" if the event is OK, otherwise the message to show
export function validateEvent(ev) {
  if (!ev.title.trim()) return "Add a title.";
  if (!ev.date) return "Pick a date.";
  if (!ev.allDay && !ev.startTime) return "Add a start time, or mark it all day.";
  if (!ev.allDay && ev.endTime && ev.endTime <= ev.startTime) return "End time must be after the start time.";
  return "";
}

export default function EventFields({ event: ev, onChange, onRemove, error }) {
  return (
    <div className={cx("rounded-xl border bg-surface p-4", error ? "border-danger/50" : "border-line")}>
      <div className="grid gap-3 sm:grid-cols-6">
        <input
          aria-label="Event title"
          placeholder="Event title, e.g. vs. Drexel"
          value={ev.title}
          onChange={(e) => onChange({ title: e.target.value })}
          className={cx(inputClass(), "sm:col-span-4")}
        />
        <input
          type="date"
          aria-label="Date"
          value={ev.date}
          onChange={(e) => onChange({ date: e.target.value })}
          className={cx(inputClass(), "sm:col-span-2")}
        />
        <input
          aria-label="Location"
          placeholder="Location"
          value={ev.location}
          onChange={(e) => onChange({ location: e.target.value })}
          className={cx(inputClass(), "sm:col-span-2")}
        />
        <input
          type="time"
          aria-label="Start time"
          value={ev.startTime}
          disabled={ev.allDay}
          onChange={(e) => onChange({ startTime: e.target.value })}
          className={cx(inputClass(), "disabled:opacity-40 sm:col-span-2")}
        />
        <input
          type="time"
          aria-label="End time"
          value={ev.endTime}
          disabled={ev.allDay}
          onChange={(e) => onChange({ endTime: e.target.value })}
          className={cx(inputClass(), "disabled:opacity-40 sm:col-span-2")}
        />
      </div>
      <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-5">
          <label className="flex items-center gap-2 text-sm">
            <input
              type="checkbox"
              checked={ev.allDay}
              onChange={(e) => onChange({ allDay: e.target.checked, ...(e.target.checked && { startTime: "", endTime: "" }) })}
              className="size-4 accent-[var(--crimson)]"
            />
            All day
          </label>
          <label className="flex items-center gap-2 text-sm">
            <input
              type="checkbox"
              checked={ev.visibility === "team"}
              onChange={(e) => onChange({ visibility: e.target.checked ? "team" : "public" })}
              className="size-4 accent-[var(--crimson)]"
            />
            Team only
          </label>
        </div>
        {onRemove && (
          <button
            type="button"
            onClick={onRemove}
            className="inline-flex items-center gap-1.5 rounded-lg px-2 py-1.5 text-sm font-medium text-muted hover:bg-danger/10 hover:text-danger"
          >
            <Icon name="trash" size={16} /> Remove
          </button>
        )}
      </div>
      {error && <p className="mt-2 text-[13px] font-medium text-danger">{error}</p>}
    </div>
  );
}