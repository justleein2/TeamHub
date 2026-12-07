import { useEffect, useState } from "react";
import Icon from "../ui/Icon";
import { FormAlert, TextAreaField, TextField } from "../ui/Field";
import EventFields, { emptyEvent, toDbEvent, toFormEvent, validateEvent } from "./EventFields";
import { EventItem } from "./TeamBits";
import { cx, eventColor } from "../../lib/format";
import { db } from "../../firebase";
import Button from "../../components/ui/Button";
import { where, addDoc, collection, deleteDoc, deleteField, doc, onSnapshot, orderBy, query, updateDoc } from "firebase/firestore";

const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const dayKey = (d) => `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`; 
const eventDayKey = (event) => {
  const start = new Date(event.start);
  return event.allDay
    ? `${start.getUTCFullYear()}-${start.getUTCMonth()}-${start.getUTCDate()}`
    : dayKey(start);
};

const rowBtn =
  "rounded-lg border border-line px-3 py-1.5 text-sm font-medium text-muted hover:border-crimson hover:text-crimson-ink";

// One event, plus Edit and Remove buttons for admins
function EventRow({ event, onEdit, onRemove, renderEdit }) {
  if (!onEdit && !onRemove) return <EventItem event={event} teamName={event.teamName} teamId={event.teamId} color={eventColor(event)} />;
  const editForm = renderEdit?.(event);
  return (
    <li className="flex flex-wrap items-start gap-2">
      <ul className="min-w-0 flex-1 list-none">
        <EventItem event={event} teamName={event.teamName} teamId={event.teamId} color={eventColor(event)} />
      </ul>
      <div className="flex shrink-0 gap-2">
        {onEdit && (
          <button onClick={() => onEdit(event)} aria-label={`Edit ${event.title}`} className={rowBtn}>
            Edit
          </button>
        )}
        {onRemove && (
          <button onClick={() => onRemove(event)} aria-label={`Remove ${event.title}`} className={rowBtn}>
            Remove
          </button>
        )}
      </div>
      {editForm && <div className="basis-full">{editForm}</div>}
    </li>
  );
}

export function CalendarView({ events, onEdit, onRemove, renderEdit, large = false }) {
  const [month, setMonth] = useState(() => {
    const d = new Date();
    return new Date(d.getFullYear(), d.getMonth(), 1);
  });
  const [selected, setSelected] = useState(null);

  // Group events by local calendar day (by start date)
  const byDay = {};
  events.forEach((e) => {
    const k = eventDayKey(e);
    (byDay[k] ??= []).push(e);
  });

  const year = month.getFullYear();
  const m = month.getMonth();
  const daysInMonth = new Date(year, m + 1, 0).getDate();
  const cells = [
    ...Array(month.getDay()).fill(null),
    ...Array.from({ length: daysInMonth }, (_, i) => new Date(year, m, i + 1)),
  ];
  while (cells.length % 7) cells.push(null);

  const todayKey = dayKey(new Date());
  const selectedEvents = selected ? byDay[dayKey(selected)] ?? [] : [];
  const weeks = cells.length / 7;   
  const cellHeight = large ? "h-28 sm:h-32 lg:h-auto" : "h-14 sm:h-20";

  const shift = (delta) => {
    setMonth(new Date(year, m + delta, 1));
    setSelected(null);
  };
    const goToday = () => {
    const now = new Date();
    setMonth(new Date(now.getFullYear(), now.getMonth(), 1));
    setSelected(new Date(now.getFullYear(), now.getMonth(), now.getDate()));
  };

  const now = new Date();
  const onCurrentMonth = year === now.getFullYear() && m === now.getMonth();

  return (
    <div>
      <div className="mb-3 flex items-center justify-between">
        <h2 className="text-lg font-semibold">
          {month.toLocaleDateString(undefined, { month: "long", year: "numeric" })}
        </h2>
        <div className="flex gap-1">
          <button
            onClick={() => shift(-1)}
            aria-label="Previous month"
            className="flex items-center px-3 py-1.5 hover:bg-surface-sunk hover:text-crimson-ink"
          >
            <Icon name="arrowLeft" size={16} />
          </button>
          <button
            onClick={goToday}
            disabled={onCurrentMonth && selected && dayKey(selected) === todayKey}
            className="border-x border-line px-3 py-1.5 font-medium hover:bg-surface-sunk hover:text-crimson-ink disabled:text-muted disabled:hover:bg-transparent"
          >
            Today
          </button>
          <button
            onClick={() => shift(1)}
            aria-label="Next month"
            className="flex items-center px-3 py-1.5 hover:bg-surface-sunk hover:text-crimson-ink"
          >
            <Icon name="arrowRight" size={16} />
          </button>
        </div>
      </div>

        <div
          className={cx(
            "grid grid-cols-7 overflow-hidden rounded-xl border border-line bg-surface text-center",
            large && "lg:h-[calc(100dvh-12rem)] lg:min-h-[32rem]",
          )}
          style={large ? { gridTemplateRows: `auto repeat(${weeks}, minmax(0, 1fr))` } : undefined}
        >        
          {WEEKDAYS.map((w) => (
          <div key={w} className="border-b border-line py-2 text-xs font-semibold text-muted">
            {w}
          </div>
        ))}
        {cells.map((d, i) => {
          if (!d) return <div key={`blank-${i}`} className={cx("border-t border-line/50", cellHeight)} />;
          const k = dayKey(d);
          const count = byDay[k]?.length ?? 0;
          const isSelected = selected && dayKey(selected) === k;
          return (
            <button
              key={k}
              onClick={() => setSelected(isSelected ? null : d)}
              aria-pressed={isSelected}
              className={cx(
                  "flex min-w-0 flex-col items-center gap-1 overflow-hidden border-t border-line/50 pt-2 text-sm hover:bg-crimson/5",                cellHeight,
                isSelected && "bg-crimson/10",
              )}
            >
              <span
                className={cx(
                  "flex size-7 items-center justify-center rounded-full tabular-nums",
                  k === todayKey && "bg-crimson font-semibold text-white",
                )}
              >
                {d.getDate()}
              </span>
              {large
                ? byDay[k]?.slice(0, 2).map((e) => (
                    <span
                      key={e.id ?? e.start}
                      className="w-full truncate rounded-sm px-1 text-left text-[11px] text-ink"
                      style={{
                        borderLeft: `3px solid ${e.teamColor ?? "var(--crimson)"}`,
                        background: `color-mix(in srgb, ${e.teamColor ?? "var(--crimson)"} 13%, transparent)`,
                      }}
                    >
                      {e.title}{e.visibility === "team" && " - Team Event"}
                    </span>
                  ))
                : count > 0 && (
                    <span className="flex items-center gap-1 text-[11px] font-medium text-crimson-ink">
                      <span className="size-1.5 rounded-full bg-crimson" />
                      {count > 1 ? `${count} events` : "1 event"}
                    </span>
                  )}
              {large && count > 2 && <span className="text-[11px] text-muted">+{count - 2} more</span>}
            </button>
          );
        })}
      </div>

      {selected && (
        <div className="mt-4">
          <h3 className="mb-2 text-sm font-semibold text-muted">
            {selected.toLocaleDateString(undefined, { weekday: "long", month: "long", day: "numeric" })}
          </h3>
          {selectedEvents.length ? (
            <ul className="flex flex-col gap-3">
              {selectedEvents.map((e) => (
                <EventRow key={e.id ?? e.start} event={e} onEdit={onEdit} onRemove={onRemove} renderEdit={renderEdit} />
              ))}
            </ul>
          ) : (
            <p className="text-muted">No events this day.</p>
          )}
        </div>
      )}
    </div>
  );
}

// Add or edit one event
function EventForm({ initial, onSave, onCancel }) {
  const [ev, setEv] = useState(() => (initial ? toFormEvent(initial) : emptyEvent()));
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    const problem = validateEvent(ev);
    if (problem) return setError(problem);

    setBusy(true);
    setError("");
    try {
      const { end, ...data } = toDbEvent(ev);
      await onSave({
        ...(!initial && { recurring: false, description: "" }), // new events only
        ...data,
        ...(end && { end }),
      });
      onCancel(); // close the form
    } catch (err) {
      console.error(err);
      setError("Couldn't save the event. Please try again.");
      setBusy(false);
    }
  };

  return (
    <form onSubmit={submit} className="mb-6 flex flex-col gap-3">
      <h3 className="text-base font-semibold">{initial ? "Edit event" : "New event"}</h3>
      <EventFields
        event={ev}
        onChange={(p) => { setEv({ ...ev, ...p }); setError(""); }}
        error={error}
      />
      <div className="flex justify-end gap-2">
        <Button variant="ghost" onClick={onCancel}>Cancel</Button>
        <Button type="submit" loading={busy}>{initial ? "Save changes" : "Add event"}</Button>
      </div>
    </form>
  );
}

const PAGE_SIZE = 5;

export default function Schedule({ teamId, canManage = false, isMember = false }) {
  const [events, setEvents] = useState(null); // null = still loading
  const [showPast, setShowPast] = useState(false);
  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE);
  const [view, setView] = useState("list"); // "list" | "calendar"
  const [form, setForm] = useState(null); // null | { event?: existing event } (no event = adding)
  const [actionError, setActionError] = useState("");

  useEffect(() => {
    if (!teamId) return;
    // "teams" must match the top-level collection that getTeam() reads from (see src/firestore/Teams.js).
    const q = query(
      collection(db, "teams", teamId, "events"),
      ...(isMember || canManage ? [] : [where("visibility", "==", "public")]),
      orderBy("start"),
    );
    const unsub = onSnapshot(
      q,
      (snap) => setEvents(snap.docs.map((d) => ({ id: d.id, teamId, ...d.data() }))),
      (err) => {
        console.error("events listener failed:", err);
        setEvents([]);
      }
    );
    return unsub;
  }, [teamId, isMember, canManage]);

  // The onSnapshot listener above picks up adds and removes automatically.
  const addEvent = (data) => addDoc(collection(db, "teams", teamId, "events"), data);

  const updateEvent = (id, data) => {
    const { end, ...rest } = data;
    // deleteField() clears the end time if the admin removed it
    return updateDoc(doc(db, "teams", teamId, "events", id), { ...rest, end: end ?? deleteField() });
  };

  const removeEvent = async (ev) => {
    if (!window.confirm(`Remove "${ev.title}" from the schedule?`)) return;
    setActionError("");
    try {
      await deleteDoc(doc(db, "teams", teamId, "events", ev.id));
    } catch (err) {
      console.error(err);
      setActionError("Couldn't remove the event. Please try again.");
    }
  };
  const onRemove = canManage ? removeEvent : undefined;
  const onEdit = canManage ? (ev) => setForm({ event: ev }) : undefined;


  // Add and edit form
  const renderForm = () => (
    <EventForm
      key={form.event?.id ?? "new"}
      initial={form.event}
      onSave={form.event ? (data) => updateEvent(form.event.id, data) : addEvent}
      onCancel={() => setForm(null)}
    />
  );
  const renderEdit = (ev) => (form?.event && form.event.id === ev.id ? renderForm() : null);

  if (events === null) return <p className="text-muted">Loading schedule…</p>;
  
  const visibleEvents = isMember || canManage ? events : events.filter((e) => e.visibility !== "team");
  const current = Date.now();
  const upcoming = events.filter((e) => new Date(e.end ?? e.start).getTime() >= current);
  const past = events.filter((e) => new Date(e.end ?? e.start).getTime() < current).reverse();

  const visibleUpcoming = upcoming.slice(0, visibleCount);
  const remaining = upcoming.length - visibleUpcoming.length;

  return (
    <div>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex rounded-lg border border-line p-0.5" role="group" aria-label="Schedule view">
          {["list", "calendar"].map((v) => (
            <button
              key={v}
              onClick={() => setView(v)}
              aria-pressed={view === v}
              className={cx(
                "rounded-md px-3 py-1.5 text-sm font-medium capitalize",
                view === v ? "bg-crimson text-white" : "text-muted hover:text-ink",
              )}
            >
              {v}
            </button>
          ))}
        </div>
        {canManage && !form && (
          <Button variant="secondary" size="sm" onClick={() => setForm({})}>
            <Icon name="plus" size={16} /> Add event
          </Button>
        )}
      </div>

      {form && !form.event && renderForm()}
      {actionError && (
        <div className="mb-4">
          <FormAlert>{actionError}</FormAlert>
        </div>
      )}

      {visibleEvents.length === 0 ? (
        <p className="text-muted">No Planned Events</p>
      ) : view === "calendar" ? (
        <CalendarView visibleEvents={visibleEvents} onEdit={onEdit} onRemove={onRemove} renderEdit={renderEdit} />
      ) : (
        <>
          {upcoming.length ? (
            <>
              <ul className="flex flex-col gap-3">
                {visibleUpcoming.map((e) => (
                  <EventRow key={e.id ?? e.start} event={e} onEdit={onEdit} onRemove={onRemove} renderEdit={renderEdit} />
                ))}
              </ul>
              {remaining > 0 && (
                <button
                  onClick={() => setVisibleCount((n) => n + PAGE_SIZE)}
                  className="mt-4 text-sm font-semibold text-crimson-ink hover:underline"
                >
                  View more ({Math.min(PAGE_SIZE, remaining)} more)
                </button>
              )}
            </>
          ) : (
            <p className="text-muted">No upcoming events.</p>
          )}
          {past.length > 0 && (
            <div className="mt-8">
              <button onClick={() => setShowPast((s) => !s)} className="text-sm font-semibold text-crimson-ink hover:underline" aria-expanded={showPast}>
                {showPast ? "Hide past events" : `Show ${past.length} past ${past.length === 1 ? "event" : "visibleEvents"}`}
              </button>
              {showPast && (
                <ul className="mt-3 flex flex-col gap-3 opacity-75">
                  {past.map((e) => (
                    <EventRow key={e.id ?? e.start} event={e} onEdit={onEdit} onRemove={onRemove} renderEdit={renderEdit} />
                  ))}
                </ul>
              )}
            </div>
          )}
        </>
      )}
    </div>
  );
}