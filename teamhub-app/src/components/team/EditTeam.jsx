import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import Button from "../ui/Button";
import Dialog from "../ui/Dialog";
import { FormAlert, TextAreaField, TextField } from "../ui/Field";
import Icon from "../ui/Icon";
import ImagePicker from "../ui/ImagePicker";
import { EmptyState } from "../ui/misc";
import { parseIcs } from "./CalendarUpload";
import Roster from "./Roster";
import EventFields, { emptyEvent, validateEvent } from "./EventFields";
import ActivityPicker from "./ActivityPicker";

const newId = () => `new-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
const pad = (n) => String(n).padStart(2, "0");

export default function EditTeam({ team, canEdit, onSave, onDeleteTeam, me, roster, admins, posters, onRosterChange }) {
  const navigate = useNavigate();
  const teamId = team.id;
  const [initial] = useState(team);

  const [form, setForm] = useState(initial);
  const [nameError, setNameError] = useState("");
  const [orgError, setOrgError] = useState("");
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

  // ----- events -----
  const updateEvent = (id, p) => {
    patch({ events: form.events.map((ev) => (ev.id === id ? { ...ev, ...p } : ev)) });
    if (eventErrors[id]) setEventErrors({ ...eventErrors, [id]: "" });
  };
  const addEvent = () => patch({ events: [...form.events, emptyEvent(newId())] });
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
          visibility: "team",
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
    } else if (name.length < 3) {
      setNameError("Team name must be at least 3 characters.");
      ok = false;
    }else setNameError("");

    if (!form.org) {
      setOrgError("Pick a sport or club type.");
      ok = false;
    } else setOrgError("");

    const eErr = {};
    form.events.forEach((ev) => {
      const problem = validateEvent(ev);
      if (problem) eErr[ev.id] = problem;
    });
    setEventErrors(eErr);

    if (!ok || Object.keys(eErr).length) {
      setFormError("Fix the highlighted fields, then save again.");
      return;
    }

    setSaving(true);
    try {
      await onSave({
        ...form,
        name,
        description: form.description.trim(),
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

  return (
    <div className="mx-auto max-w-3xl pb-24">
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
              maxLength={32}
            />
            <TextAreaField
              label="Description"
              value={form.description}
              onChange={(e) => patch({ description: e.target.value })}
              maxLength={2000}
              rows={3}
              hint={`${form.description.length}/2,000`}
            />
          </div>
          <ActivityPicker
            type={form.org_cat || "sport"} // older teams may not have a type saved
            value={form.org ?? ""}
            error={orgError}
            onChange={({ type, value }) => {
              patch({ org_cat: type, org: value });
              setOrgError("");
            }}
          />
        </div>
      </section>

      <section className="mt-10" aria-labelledby="roster-h">
        <Roster
          title="Roster"
          subtitle={`${roster.length} ${roster.length === 1 ? "Member" : "Members"} · changes save right away`}
          roster={roster}
          me={me}
          admins={admins}
          posters={posters}
          teamId={teamId}
          canManage
          onChange={onRosterChange}
        />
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
              <li key={ev.id}>
                <EventFields
                  event={ev}
                  onChange={(p) => updateEvent(ev.id, p)}
                  onRemove={() => removeEvent(ev.id)}
                  error={eventErrors[ev.id]}
                />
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
          <Button onClick={handleSave} loading={saving}>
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
    </div>
  );
}
