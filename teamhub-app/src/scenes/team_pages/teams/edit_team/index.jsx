// Edit Team page (frontend only).
// Data comes in through props; saving and deleting call the functions you pass in.
//
// Props:
//   team           { id, name, description, photoUrl, roster, events }   photoUrl "" = no picture
//                    roster: [{ id, name, number, position, role, customRole }]
//                            role is one of ROSTER_ROLES ("coach", "leader", "player", "member", "other")
//                    events: [{ id, title, date "YYYY-MM-DD", startTime "HH:MM", endTime "HH:MM", location, allDay }]
//   canEdit        false shows "Only team admins can edit this team" (e.g. team.admins.includes(uid))
//   onSave(team)   async; save the whole team. Page goes to /teams/:id when it resolves.
//                  Rows added on this page have ids starting with "new-"; rows missing
//                  compared with `team` were removed.
//   onDeleteTeam() async; delete the team. Page goes to /Teams when it resolves.
// Throw an Error from onSave / onDeleteTeam and its message is shown on the page.
import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import Button from "../../../../components/ui/Button";
import Dialog from "../../../../components/ui/Dialog";
import { FormAlert, TextAreaField, TextField, inputClass } from "../../../../components/ui/Field";
import Icon from "../../../../components/ui/Icon";
import ImagePicker from "../../../../components/ui/ImagePicker";
import { EmptyState } from "../../../../components/ui/misc";
import { parseIcs } from "../../../../components/team/CalendarUpload";
import { ROSTER_ROLES } from "../../../../firestore/Roster";
import { cx } from "../../../../lib/format";

const newId = () => `new-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
const pad = (n) => String(n).padStart(2, "0");
const roleOrder = (role) => {
  const i = ROSTER_ROLES.findIndex((r) => r.value === role);
  return i === -1 ? ROSTER_ROLES.length : i;
};

export default function EditTeam({ team, canEdit, onSave, onDeleteTeam }) {
  const navigate = useNavigate();
  const teamId = team.id;
  // Sort the roster by role once, when the page opens. New rows are added at the bottom
  // so they stay where the person clicked "Add member".
  const [initial] = useState(() => ({
    ...team,
    roster: team.roster.map((r, i) => ({ r, i })).sort((a, b) => roleOrder(a.r.role) - roleOrder(b.r.role) || a.i - b.i).map((x) => x.r),
  }));
  const [form, setForm] = useState(initial);
  const [nameError, setNameError] = useState("");
  const [rosterErrors, setRosterErrors] = useState({}); // row id -> message
  const [eventErrors, setEventErrors] = useState({}); // row id -> message
  const [formError, setFormError] = useState("");
  const [importNote, setImportNote] = useState("");
  const [saving, setSaving] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [confirmDiscard, setConfirmDiscard] = useState(false);

  if (!canEdit)
    return (
      <EmptyState
        icon="shield"
        title="Only team admins can edit this team"
        action={
          <Link to={`/teams/${teamId}`} className="font-semibold text-crimson-ink hover:underline">
            Back to the team page
          </Link>
        }
      >
        If you help run this team, ask one of its admins to add you.
      </EmptyState>
    );

  const dirty = JSON.stringify(form) !== JSON.stringify(initial);
  const patch = (p) => setForm({ ...form, ...p });

  // ----- roster -----
  const updateRoster = (id, p) => {
    patch({ roster: form.roster.map((r) => (r.id === id ? { ...r, ...p } : r)) });
    if (rosterErrors[id]) setRosterErrors({ ...rosterErrors, [id]: "" });
  };
  const addRosterRow = () =>
    patch({ roster: [...form.roster, { id: newId(), name: "", number: "", position: "", role: "player", customRole: "" }] });
  const removeRosterRow = (id) => patch({ roster: form.roster.filter((r) => r.id !== id) });

  // ----- events -----
  const updateEvent = (id, p) => {
    patch({ events: form.events.map((ev) => (ev.id === id ? { ...ev, ...p } : ev)) });
    if (eventErrors[id]) setEventErrors({ ...eventErrors, [id]: "" });
  };
  const addEvent = () =>
    patch({
      events: [...form.events, { id: newId(), title: "", date: "", startTime: "", endTime: "", location: "", allDay: false }],
    });
  const removeEvent = (id) => patch({ events: form.events.filter((ev) => ev.id !== id) });

  const importIcs = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    setImportNote("");
    try {
      const parsed = parseIcs(await file.text());
      const rows = parsed.map((ev) => {
        const s = new Date(ev.start);
        const en = ev.end ? new Date(ev.end) : null;
        const date = ev.allDay ? ev.start.slice(0, 10) : `${s.getFullYear()}-${pad(s.getMonth() + 1)}-${pad(s.getDate())}`;
        return {
          id: newId(),
          title: ev.title,
          date,
          startTime: ev.allDay ? "" : `${pad(s.getHours())}:${pad(s.getMinutes())}`,
          endTime: ev.allDay || !en ? "" : `${pad(en.getHours())}:${pad(en.getMinutes())}`,
          location: ev.location ?? "",
          allDay: ev.allDay,
        };
      });
      const seen = new Set(form.events.map((ev) => `${ev.title}|${ev.date}|${ev.startTime}`));
      const fresh = rows.filter((r) => !seen.has(`${r.title}|${r.date}|${r.startTime}`));
      patch({ events: [...form.events, ...fresh] });
      setImportNote(
        fresh.length
          ? `Added ${fresh.length} ${fresh.length === 1 ? "event" : "events"} from ${file.name}.`
          : `Everything in ${file.name} is already on the schedule.`,
      );
    } catch {
      setImportNote("Couldn't read that file. Make sure it's an .ics calendar export.");
    }
  };

  // ----- save / delete -----
  const handleSave = async (e) => {
    e.preventDefault();
    setFormError("");
    let ok = true;

    const name = form.name.trim();
    if (!name) {
      setNameError("Team name is required.");
      ok = false;
    } else setNameError("");

    const rErr = {};
    form.roster.forEach((r) => {
      if (!r.name.trim()) rErr[r.id] = "Add a name or remove this row.";
      else if (r.role === "other" && !(r.customRole ?? "").trim()) rErr[r.id] = "Enter a role name.";
      else if (r.number && !/^\d{1,3}$/.test(String(r.number).trim())) rErr[r.id] = "Number must be 1–3 digits.";
    });
    setRosterErrors(rErr);

    const eErr = {};
    form.events.forEach((ev) => {
      if (!ev.title.trim()) eErr[ev.id] = "Add a title or remove this event.";
      else if (!ev.date) eErr[ev.id] = "Pick a date.";
      else if (!ev.allDay && !ev.startTime) eErr[ev.id] = "Add a start time, or mark it all day.";
      else if (!ev.allDay && ev.endTime && ev.endTime <= ev.startTime) eErr[ev.id] = "End time must be after the start time.";
    });
    setEventErrors(eErr);

    if (!ok || Object.keys(rErr).length || Object.keys(eErr).length) {
      setFormError("Fix the highlighted fields, then save again.");
      return;
    }

    setSaving(true);
    try {
      await onSave({
        ...form,
        name,
        description: form.description.trim(),
        roster: form.roster.map((r) => ({
          ...r,
          name: r.name.trim(),
          number: String(r.number ?? "").trim(),
          position: (r.position ?? "").trim(),
          customRole: r.role === "other" ? (r.customRole ?? "").trim() : "",
        })),
        events: [...form.events]
          .map((ev) => ({ ...ev, title: ev.title.trim(), location: ev.location.trim() }))
          .sort((a, b) => `${a.date}${a.startTime}`.localeCompare(`${b.date}${b.startTime}`)),
      });
      navigate(`/teams/${teamId}`);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : "Couldn't save the team. Please try again.");
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    setDeleting(true);
    try {
      await onDeleteTeam();
      navigate("/Teams", { replace: true });
    } catch (err) {
      setConfirmDelete(false);
      setFormError(err instanceof Error ? err.message : "Couldn't delete the team. Please try again.");
    } finally {
      setDeleting(false);
    }
  };

  const cancel = () => (dirty ? setConfirmDiscard(true) : navigate(`/teams/${teamId}`));

  const roster = form.roster;
  const countLabel = ROSTER_ROLES.map((role) => {
    const n = form.roster.filter((r) => r.role === role.value).length;
    return n ? `${n} ${role.label.toLowerCase()}${n === 1 ? "" : "s"}` : null;
  })
    .filter(Boolean)
    .join(", ");

  return (
    <form onSubmit={handleSave} noValidate className="mx-auto max-w-3xl pb-24">
      <Link to={`/teams/${teamId}`} className="mb-4 inline-flex items-center gap-1.5 text-sm font-medium text-muted hover:text-ink">
        <Icon name="arrowLeft" size={16} /> Back to team
      </Link>
      <h1 className="mb-1 text-[28px] font-semibold sm:text-[32px]">Edit team</h1>
      <p className="mb-8 text-muted">Changes are saved when you select Save changes.</p>

      {/* Picture, name, description */}
      <section className="rounded-2xl border border-line bg-surface p-6 sm:p-8">
        <div className="flex flex-col items-center gap-6 sm:flex-row sm:items-start">
          <ImagePicker
            url={form.photoUrl}
            name={form.name}
            shape="square"
            onChange={(url) => patch({ photoUrl: url })}
            buttonLabel="Change team picture"
            dialogTitle="Change team picture"
          />
          <div className="flex w-full min-w-0 flex-1 flex-col gap-5">
            <TextField
              label="Team name"
              value={form.name}
              onChange={(e) => {
                patch({ name: e.target.value });
                setNameError("");
              }}
              error={nameError}
              maxLength={60}
            />
            <TextAreaField
              label="Description"
              value={form.description}
              onChange={(e) => patch({ description: e.target.value })}
              maxLength={250}
              rows={3}
              hint={`${form.description.length}/250`}
            />
          </div>
        </div>
      </section>

      {/* Roster */}
      <section className="mt-10" aria-labelledby="roster-h">
        <div className="mb-3 flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2 id="roster-h" className="text-xl font-semibold">
              Roster
            </h2>
            <p className="text-sm text-muted">{countLabel || "No one yet"}</p>
          </div>
          <Button variant="secondary" size="sm" onClick={addRosterRow}>
            <Icon name="plus" size={16} /> Add member
          </Button>
        </div>
        {roster.length ? (
          <ul className="divide-y divide-line overflow-hidden rounded-xl border border-line bg-surface">
            {roster.map((r) => (
              <li key={r.id} className="px-4 py-3">
                <div className="grid grid-cols-[4.5rem_1fr_auto] items-start gap-2 sm:grid-cols-[4.5rem_1fr_1fr_9rem_auto]">
                  <input
                    aria-label="Jersey number"
                    placeholder="#"
                    inputMode="numeric"
                    maxLength={3}
                    value={r.number ?? ""}
                    onChange={(e) => updateRoster(r.id, { number: e.target.value })}
                    className={cx(inputClass(), "text-center tabular-nums")}
                  />
                  <input
                    aria-label="Name"
                    placeholder="Full name"
                    value={r.name}
                    onChange={(e) => updateRoster(r.id, { name: e.target.value })}
                    className={inputClass(Boolean(rosterErrors[r.id]))}
                  />
                  <button
                    type="button"
                    onClick={() => removeRosterRow(r.id)}
                    className="flex size-11 items-center justify-center rounded-lg text-muted hover:bg-danger/10 hover:text-danger sm:order-last"
                    aria-label={`Remove ${r.name || "this person"}`}
                  >
                    <Icon name="trash" size={18} />
                  </button>
                  <input
                    aria-label="Position"
                    placeholder="Position (optional)"
                    value={r.position ?? ""}
                    onChange={(e) => updateRoster(r.id, { position: e.target.value })}
                    className={cx(inputClass(), "col-span-2 col-start-2 sm:col-span-1 sm:col-start-auto")}
                  />
                  <select
                    aria-label="Role"
                    value={r.role}
                    onChange={(e) => updateRoster(r.id, { role: e.target.value })}
                    className={cx(inputClass(), "col-span-2 col-start-2 sm:col-span-1 sm:col-start-auto")}
                  >
                    {ROSTER_ROLES.map((role) => (
                      <option key={role.value} value={role.value}>
                        {role.label}
                      </option>
                    ))}
                  </select>
                </div>
                {r.role === "other" && (
                  <input
                    aria-label="Role name"
                    placeholder="Role name, e.g. Equipment manager"
                    maxLength={40}
                    value={r.customRole ?? ""}
                    onChange={(e) => updateRoster(r.id, { customRole: e.target.value })}
                    className={cx(inputClass(), "mt-2 sm:ml-[5rem] sm:w-[calc(100%-5rem-3.25rem)]")}
                  />
                )}
                {rosterErrors[r.id] && <p className="mt-1.5 text-[13px] font-medium text-danger sm:pl-[5rem]">{rosterErrors[r.id]}</p>}
              </li>
            ))}
          </ul>
        ) : (
          <EmptyState icon="teams" title="No one on the roster yet">
            Add coaches, players and anyone else on the team with Add member.
          </EmptyState>
        )}
      </section>

      {/* Events */}
      <section className="mt-10" aria-labelledby="events-h">
        <div className="mb-3 flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2 id="events-h" className="text-xl font-semibold">
              Schedule
            </h2>
            <p className="text-sm text-muted">
              {form.events.length} {form.events.length === 1 ? "event" : "events"}
            </p>
          </div>
          <div className="flex gap-2">
            <label className="inline-flex h-8 cursor-pointer items-center gap-2 rounded-lg border border-line bg-surface px-3 text-sm font-semibold hover:border-crimson hover:text-crimson-ink has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-crimson/40">
              <Icon name="upload" size={16} /> Import .ics
              <input type="file" accept=".ics,text/calendar" onChange={importIcs} className="sr-only" />
            </label>
            <Button variant="secondary" size="sm" onClick={addEvent}>
              <Icon name="plus" size={16} /> Add event
            </Button>
          </div>
        </div>
        {importNote && (
          <p className="mb-3 text-sm text-muted" role="status">
            {importNote}
          </p>
        )}

        {form.events.length ? (
          <ul className="flex flex-col gap-3">
            {form.events.map((ev) => (
              <li key={ev.id} className={cx("rounded-xl border bg-surface p-4", eventErrors[ev.id] ? "border-danger/50" : "border-line")}>
                <div className="grid gap-3 sm:grid-cols-6">
                  <input
                    aria-label="Event title"
                    placeholder="Event title, e.g. vs. Drexel"
                    value={ev.title}
                    onChange={(e) => updateEvent(ev.id, { title: e.target.value })}
                    className={cx(inputClass(), "sm:col-span-4")}
                  />
                  <input
                    type="date"
                    aria-label="Date"
                    value={ev.date}
                    onChange={(e) => updateEvent(ev.id, { date: e.target.value })}
                    className={cx(inputClass(), "sm:col-span-2")}
                  />
                  <input
                    aria-label="Location"
                    placeholder="Location"
                    value={ev.location}
                    onChange={(e) => updateEvent(ev.id, { location: e.target.value })}
                    className={cx(inputClass(), "sm:col-span-2")}
                  />
                  <input
                    type="time"
                    aria-label="Start time"
                    value={ev.startTime}
                    disabled={ev.allDay}
                    onChange={(e) => updateEvent(ev.id, { startTime: e.target.value })}
                    className={cx(inputClass(), "disabled:opacity-40 sm:col-span-2")}
                  />
                  <input
                    type="time"
                    aria-label="End time"
                    value={ev.endTime}
                    disabled={ev.allDay}
                    onChange={(e) => updateEvent(ev.id, { endTime: e.target.value })}
                    className={cx(inputClass(), "disabled:opacity-40 sm:col-span-2")}
                  />
                </div>
                <div className="mt-3 flex items-center justify-between gap-3">
                  <label className="flex items-center gap-2 text-sm">
                    <input
                      type="checkbox"
                      checked={ev.allDay}
                      onChange={(e) => updateEvent(ev.id, { allDay: e.target.checked, ...(e.target.checked ? { startTime: "", endTime: "" } : {}) })}
                      className="size-4 accent-[var(--crimson)]"
                    />
                    All day
                  </label>
                  <button
                    type="button"
                    onClick={() => removeEvent(ev.id)}
                    className="inline-flex items-center gap-1.5 rounded-lg px-2 py-1.5 text-sm font-medium text-muted hover:bg-danger/10 hover:text-danger"
                  >
                    <Icon name="trash" size={16} /> Remove
                  </button>
                </div>
                {eventErrors[ev.id] && <p className="mt-2 text-[13px] font-medium text-danger">{eventErrors[ev.id]}</p>}
              </li>
            ))}
          </ul>
        ) : (
          <EmptyState icon="calendar" title="No events yet">
            Add games and practices one at a time, or import an .ics file from Google Calendar, Outlook, or Apple Calendar.
          </EmptyState>
        )}
      </section>

      {/* Danger zone */}
      <section className="mt-10 rounded-2xl border border-danger/30 p-6">
        <h2 className="font-sans text-base font-semibold">Delete team</h2>
        <p className="mt-1 text-sm text-muted">Removes the team page, its roster, schedule and announcements for everyone. This can't be undone.</p>
        <Button variant="danger" className="mt-4" onClick={() => setConfirmDelete(true)}>
          <Icon name="trash" size={16} /> Delete team
        </Button>
      </section>

      {formError && (
        <div className="mt-6">
          <FormAlert>{formError}</FormAlert>
        </div>
      )}

      {/* Save bar */}
      <div className="fixed inset-x-0 bottom-16 z-10 border-t border-line bg-surface/95 px-4 py-3 backdrop-blur lg:bottom-0 lg:left-[260px]">
        <div className="mx-auto flex max-w-3xl items-center justify-end gap-2">
          {dirty && <span className="mr-auto text-sm text-muted">You have unsaved changes</span>}
          <Button variant="ghost" onClick={cancel}>
            Cancel
          </Button>
          <Button type="submit" loading={saving}>
            Save changes
          </Button>
        </div>
      </div>

      <Dialog
        open={confirmDelete}
        onClose={() => setConfirmDelete(false)}
        title="Delete this team?"
        footer={
          <>
            <Button variant="ghost" onClick={() => setConfirmDelete(false)}>
              No, keep team
            </Button>
            <Button variant="danger" loading={deleting} onClick={handleDelete}>
              Yes, delete team
            </Button>
          </>
        }
      >
        <p className="text-ink/90">
          <span className="font-semibold">{team.name}</span> and everything on its page will be deleted for all players and fans.
        </p>
      </Dialog>

      <Dialog
        open={confirmDiscard}
        onClose={() => setConfirmDiscard(false)}
        title="Discard your changes?"
        footer={
          <>
            <Button variant="ghost" onClick={() => setConfirmDiscard(false)}>
              Keep editing
            </Button>
            <Button variant="danger" onClick={() => navigate(`/teams/${teamId}`)}>
              Discard changes
            </Button>
          </>
        }
      >
        <p className="text-ink/90">You've made changes to this team that haven't been saved.</p>
      </Dialog>
    </form>
  );
}
