import { useState } from "react";
import Button from "../ui/Button";
import Switch from "../ui/Switch";
import { FormAlert, TextField } from "../ui/Field";
import UserSearch from "../search/UserSearch";
import { fullName } from "../../lib/format";
import { ROSTER_ROLES } from "../../firestore/Roster";

const inputCls = "h-10 w-full rounded-lg border border-line bg-surface px-3 text-sm";

export default function RosterForm({ initial, existingUids = [], onSave, onCancel , initialAdmin, initialCanPost}) {
  const [uid, setUid] = useState(initial?.uid ?? null);
  const [username, setUsername] = useState(initial?.username ?? null);
  const [linkedLabel, setLinkedLabel] = useState(
    initial?.uid ? (initial.username ? `@${initial.username}` : initial.email || "an account") : ""
  );
  const [name, setName] = useState(initial?.name ?? "");
  const [email, setEmail] = useState(initial?.email ?? "");
  const [role, setRole] = useState(initial?.role ?? "player");
  const [customRole, setCustomRole] = useState(initial?.customRole ?? "");
  const [position, setPosition] = useState(initial?.position ?? "");
  const [number, setNumber] = useState(initial?.number != null ? String(initial.number) : "");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [admin, setAdmin] = useState(initialAdmin);
  const [canPost, setCanPost] = useState(initialAdmin || initialCanPost);  
  const [contactable, setContactable] = useState(initial?.contactable === true);

  // Quick add: fill the form from a user found in search.
  const pickUser = (u) => {
    const displayName = fullName(u) || u.id;
    if (existingUids.includes(u.uid)) {
      return setError(`${displayName} is already on the roster.`);
    }
    setUid(u.uid);
    setUsername(u.id);
    setLinkedLabel(`@${u.id}`);
    setName(displayName);
    setEmail(u.email ?? "");
    setError("");
  };

  const unlink = () => {
    setUid(null);
    setUsername(null);
    setLinkedLabel("");
    setName("");
    setEmail("");
    setAdmin(false);
    setCanPost(false);
    setContactable(false);
  };

  const submit = async (e) => {
    e.preventDefault();
    if (!name.trim()) return setError("Add a name.");
    if (role === "other" && !customRole.trim()) return setError("Enter a role name.");

    setBusy(true);
    setError("");
    try {
      await onSave({ uid, username, name, email, role, customRole, position, number,
        admin: Boolean(uid) && admin,
        canPost: Boolean(uid) && (admin || canPost),
        contactable: Boolean(uid) && contactable,
      });
      onCancel(); // close the form
    } catch (err) {
      console.error(err);
      setError(err.message || "Couldn't save. Please try again.");
      setBusy(false);
    }
  };

  return (
    <form onSubmit={submit} className="mb-6 flex flex-col gap-4 rounded-xl border border-crimson/40 bg-surface p-5">
      <h3 className="text-base font-semibold">{initial ? "Edit member" : "Add to roster"}</h3>

      {uid ? (
        <div className="flex items-center justify-between gap-3 rounded-lg border border-line bg-surface-sunk px-3 py-2 text-sm">
          <span>
             <span className="font-medium">{linkedLabel}</span>
          </span>
          <button type="button" onClick={unlink} className="text-muted hover:text-crimson-ink">
            Remove
          </button>
        </div>
      ) : (
        <div className="flex flex-col gap-1.5">
          <label htmlFor="roster-search" className="text-sm font-medium">
            Quick add <span className="font-normal text-muted">(search TeamHub users)</span>
          </label>
          <UserSearch id="roster-search" autoFocus={!initial} onSelect={pickUser} />
          <p className="text-xs text-muted">Or fill in the details below for someone who isn't on TeamHub yet.</p>
        </div>
      )}

      <TextField label="Name" value={name} onChange={(e) => setName(e.target.value)} maxLength={80} />
      <TextField label="Email (optional)" type="email" value={email} onChange={(e) => setEmail(e.target.value)} maxLength={120} />

      <div className="grid gap-4 sm:grid-cols-2">
        <label className="flex flex-col gap-1.5 text-sm font-medium">
          Role
          <select value={role} onChange={(e) => {
            setRole(e.target.value);
            if (e.target.value === "admin" && uid) { setAdmin(true); setCanPost(true); }
          }} className={inputCls}>
            {ROSTER_ROLES.map((r) => (
              <option key={r.value} value={r.value}>{r.label}</option>
            ))}
          </select>
        </label>
        {role === "other" && (
          <TextField label="Role name" value={customRole} onChange={(e) => setCustomRole(e.target.value)} maxLength={40} />
        )}
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <TextField label="Position (optional)" value={position} onChange={(e) => setPosition(e.target.value)} maxLength={40} />
        <TextField label="Number (optional)" type="number" min={0} inputMode="numeric" value={number} onChange={(e) => setNumber(e.target.value)} />
      </div>
      
      {/* Privliage Switches */}
      <div className="flex flex-col gap-3 rounded-lg border border-line px-4 py-3">
        <Switch
          label="Admin"
          hint={uid ? "Full access: manage roster, schedule and posts." : "Link a TeamHub account to grant permissions."}
          checked={admin}
          disabled={!uid}
          onChange={(v) => { setAdmin(v); if (v) setCanPost(true); }}
        />
        <Switch
          label="Posting privileges"
          hint={admin ? "Admins can always post." : "Can post announcements to Updates."}
          checked={admin || canPost}
          disabled={!uid || admin}
          onChange={setCanPost}
        />
        <Switch
          label="Can be contacted"
          hint={uid ? "People who aren't on the team can message them about it." : "Link a TeamHub account to allow messages."}
          checked={Boolean(uid) && contactable}
          disabled={!uid}
          onChange={setContactable}
        />
      </div>

      {error && <FormAlert>{error}</FormAlert>}
      <div className="flex justify-end gap-2">
        <Button variant="ghost" onClick={onCancel}>Cancel</Button>
        <Button type="submit" loading={busy}>{initial ? "Save changes" : "Add to roster"}</Button>
      </div>
    </form>
  );
}
