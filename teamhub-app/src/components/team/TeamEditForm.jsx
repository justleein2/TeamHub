import { useState } from "react";
import Button from "../ui/Button";
import { FormAlert, TextAreaField, TextField, inputClass } from "../ui/Field";
import { SCHOOL_CLUBS, SPORTS_TEAMS } from "../../lib/activities";
import { cx } from "../../lib/format";

// Edit a team's name, description, activity and admins.
// onSave(fields) should throw on failure; its message is shown in the form.
export default function TeamEditForm({ team, roster, onSave, onCancel }) {
  const [name, setName] = useState(team.name ?? "");
  const [description, setDescription] = useState(team.description ?? "");
  const [orgCat, setOrgCat] = useState(team.org_cat || "sport");
  const [org, setOrg] = useState(team.org ?? "");
  const [admins, setAdmins] = useState(team.admins ?? []);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const options = orgCat === "sport" ? SPORTS_TEAMS : SCHOOL_CLUBS;
  // Only roster members linked to a TeamHub account can be admins.
  const linkedMembers = roster.filter((member) => member.uid);

  const toggleAdmin = (uid, checked) => {
    setAdmins((current) => {
      const next = checked ? [...new Set([...current, uid])] : current.filter((id) => id !== uid);
      return next.length ? next : current; // never drop the last admin
    });
  };

  const submit = async (e) => {
    e.preventDefault();
    if (busy) return;

    const trimmedName = name.trim();
    if (trimmedName.length < 3 || trimmedName.length > 32) {
      setError("Team name must be between 3 and 32 characters.");
      return;
    }
    if (!org) {
      setError(`Please select a ${orgCat === "sport" ? "sport" : "club type"}.`);
      return;
    }
    if (!admins.length) {
      setError("A team must have at least one admin.");
      return;
    }

    setBusy(true);
    setError("");
    try {
      await onSave({
        name: trimmedName,
        description: description.trim(),
        org_cat: orgCat,
        org,
        admins,
      });
    } catch (err) {
      console.error("Couldn't update team:", err);
      setError(err.message || "Couldn't update this team.");
      setBusy(false);
    }
  };

  return (
    <section className="mt-6 rounded-2xl border border-line bg-surface p-5 sm:p-6">
      <h2 className="text-xl font-semibold text-ink">Edit team</h2>
      <p className="mt-1 text-sm text-muted">
        Update the team&apos;s details and admins. The team&apos;s link stays the same.
      </p>

      <form onSubmit={submit} className="mt-5 flex flex-col gap-5">
        <TextField
          label="Team name"
          value={name}
          onChange={(e) => setName(e.target.value)}
          maxLength={32}
          required
        />

        <TextAreaField
          label="Description"
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          maxLength={250}
          rows={3}
          hint={`${description.length}/250`}
        />

        <fieldset className="flex flex-col gap-3">
          <legend className="mb-1.5 text-sm font-medium">Type</legend>
          <div className="flex gap-1 self-start rounded-lg bg-surface-sunk p-1">
            {["sport", "club"].map((t) => (
              <label
                key={t}
                className={cx(
                  "cursor-pointer rounded-md px-4 py-1.5 text-sm font-medium has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-crimson/40",
                  orgCat === t ? "bg-surface text-ink shadow-sm" : "text-muted",
                )}
              >
                <input
                  type="radio"
                  name="team-edit-type"
                  className="sr-only"
                  checked={orgCat === t}
                  onChange={() => {
                    setOrgCat(t);
                    setOrg("");
                  }}
                />
                {t === "sport" ? "Sport" : "Club"}
              </label>
            ))}
          </div>
          <div className="flex flex-col gap-1.5">
            <label htmlFor="team-edit-activity" className="text-sm font-medium">
              {orgCat === "sport" ? "Sport" : "Club type"}
            </label>
            <select
              id="team-edit-activity"
              value={org}
              onChange={(e) => setOrg(e.target.value)}
              className={inputClass(false)}
            >
              <option value="">Select…</option>
              {options.map((o) => (
                <option key={o.id} value={o.id}>
                  {o.name}
                </option>
              ))}
            </select>
          </div>
        </fieldset>

        <div className="border-t border-line pt-5">
          <h3 className="font-semibold text-ink">Team admins</h3>
          <p className="mt-1 text-sm text-muted">
            Admins can manage the team&apos;s details, roster, schedule and posts. A team always
            needs at least one admin.
          </p>

          {linkedMembers.length === 0 ? (
            <p className="mt-3 rounded-lg bg-surface-sunk p-3 text-sm text-muted">
              Add people with TeamHub accounts to the roster to make them admins.
            </p>
          ) : (
            <div className="mt-3 flex flex-col gap-2">
              {linkedMembers.map((member) => {
                const checked = admins.includes(member.uid);
                return (
                  <label
                    key={member.uid}
                    className="flex cursor-pointer items-center gap-3 rounded-lg border border-line p-3 transition-colors hover:bg-surface-sunk"
                  >
                    <input
                      type="checkbox"
                      checked={checked}
                      disabled={busy || (checked && admins.length === 1)}
                      onChange={(e) => toggleAdmin(member.uid, e.target.checked)}
                      className="h-4 w-4 accent-crimson"
                    />
                    <span className="text-sm font-medium text-ink">
                      {member.name || member.email || "Team member"}
                    </span>
                    {checked && (
                      <span className="ml-auto text-xs font-semibold text-crimson-ink">Admin</span>
                    )}
                  </label>
                );
              })}
            </div>
          )}
        </div>

        {error && <FormAlert>{error}</FormAlert>}

        <div className="flex flex-wrap justify-end gap-2 border-t border-line pt-4">
          <Button type="button" variant="ghost" onClick={onCancel} disabled={busy}>
            Cancel
          </Button>
          <Button type="submit" loading={busy}>
            Save changes
          </Button>
        </div>
      </form>
    </section>
  );
}
