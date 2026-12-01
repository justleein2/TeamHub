import { useState } from "react";
import { useNavigate } from "react-router-dom";
import Button from "../ui/Button";
import { FormAlert } from "../ui/Field";
import Icon from "../ui/Icon";
import { Avatar, EmptyState } from "../ui/misc";
import RosterForm from "./RosterForm";
import { directConversationId } from "../../firestore/Messages";
import {
  addRosterMember,
  updateRosterMember,
  removeRosterMember,
  roleLabel,
  isContactable,
} from "../../firestore/Roster";
import { setMemberPermissions } from "../../firestore/Teams";

const ROSTER_GROUPS = [
  { title: "Admins", role: "admin" },
  { title: "Coaches", role: "coach" },
  { title: "Team Leaders", role: "leader" },
  { title: "Players", role: "player" },
  { title: "Members", role: "member" },
  { title: "Other", role: "other" },
];

const byNumberThenName = (a, b) =>
  (a.number ?? 999) - (b.number ?? 999) || a.name.localeCompare(b.name);

const rowBtn = "rounded-lg border border-line px-3 py-1.5 text-sm font-medium text-muted hover:border-crimson hover:text-crimson-ink";

export default function Roster({ roster, loading, error, me: currentUser, admins, posters = [], teamId, canManage = false, onChange }) {
  const navigate = useNavigate();
  const [form, setForm] = useState(null); // null | { member?: existing } (no member = adding)
  const [actionError, setActionError] = useState("");

  if (loading) return <p className="text-muted">Loading roster…</p>;
  if (error) return <FormAlert>{error}</FormAlert>;

  const addMember = async ({ admin, canPost, ...data }) => {
    await addRosterMember(teamId, data);
    if (data.uid) await setMemberPermissions(teamId, data.uid, { admin, canPost });
    await onChange();
  };

  const updateMember = async (id, { admin, canPost, ...data }) => {
    if (data.uid) await setMemberPermissions(teamId, data.uid, { admin, canPost });
    await updateRosterMember(teamId, id, data);
    await onChange();
  };

  const removeMember = async (r) => {
    if (!window.confirm(`Remove ${r.name} from the roster?`)) return;
    setActionError("");
    try {
      await removeRosterMember(teamId, r.id);
      await onChange();
    } catch (err) {
      console.error(err);
      setActionError("Couldn't remove them. Please try again.");
    }
  };

  const message = (r) => {
    if (!currentUser) return navigate("/Login");

    const id = directConversationId(currentUser.uid, r.uid);
    navigate(`/Messages/${id}`, {
      state: { draftWith: { uid: r.uid, name: r.name } },
    });
  };

  // If on Roster Can DM team
  const myUid = currentUser?.uid;
  const iAmOnTeam = Boolean(
    myUid && (admins.includes(myUid) || roster.some((m) => m.uid === myUid))
  );

  const canMessage = (r) =>
    r.uid && r.uid !== myUid && (iAmOnTeam || isContactable(r));

  const group = ({ title, role }) => {
    const rows = roster.filter((r) => r.role === role).sort(byNumberThenName);
    if (!rows.length) return null;

    return (
      <section key={role} className="mb-8">
        <h2 className="mb-3 text-xl font-semibold">{title}</h2>
        <ul className="divide-y divide-line overflow-hidden rounded-xl border border-line bg-surface">
          {rows.map((r) => (
            <li key={r.id} className="flex flex-wrap items-center gap-4 px-4 py-3">
              <span className="w-8 text-center font-serif text-lg font-semibold tabular-nums text-crimson-ink">
                {r.number ?? ""}
              </span>
              <Avatar name={r.name} />
              <div className="min-w-0 flex-1">
                <p className="truncate font-medium">
                  {r.name}
                  {r.uid && r.uid === currentUser?.uid && (
                    <span className="ml-2 rounded-full bg-crimson-soft px-2 py-0.5 text-xs font-medium text-crimson-ink">Me</span>
                  )}
                  {r.uid && admins.includes(r.uid) && (
                    <span className="ml-2 rounded-full border border-line px-2 py-0.5 text-xs text-muted">Admin</span>
                  )}
                </p>
                <p className="truncate text-sm text-muted">
                  {[roleLabel(r), r.position].filter(Boolean).join(" · ")}
                </p>
              </div>
              <div className="flex shrink-0 gap-2">
                {canMessage(r) && (
                  <Button variant="secondary" size="sm" onClick={() => message(r)}>
                    <Icon name="message" size={16} /> Message
                  </Button>
                )}
                {canManage && (
                  <>
                    <button onClick={() => setForm({ member: r })} aria-label={`Edit ${r.name}`} className={rowBtn}>Edit</button>
                    <button onClick={() => removeMember(r)} aria-label={`Remove ${r.name}`} className={rowBtn}>Remove</button>
                  </>
                )}
              </div>
            </li>
          ))}
        </ul>
      </section>
    );
  };

  return (
    <div className="max-w-3xl">
      {canManage && !form && (
        <div className="mb-4 flex justify-end">
          <Button onClick={() => setForm({})}>
            <Icon name="teams" size={16} /> Add to roster
          </Button>
        </div>
      )}

      {form && (
        <RosterForm
          key={form.member?.id ?? "new"}
          initial={form.member}
          initialAdmin={Boolean(form.member?.uid && admins.includes(form.member.uid))}
          initialCanPost={Boolean(form.member?.uid && posters.includes(form.member.uid))}
          existingUids={roster.filter((r) => r.uid && r.id !== form.member?.id).map((r) => r.uid)}
          onSave={form.member ? (data) => updateMember(form.member.id, data) : addMember}
          onCancel={() => setForm(null)}
        />
      )}

      {actionError && (
        <div className="mb-4">
          <FormAlert>{actionError}</FormAlert>
        </div>
      )}

      {roster.length === 0 ? (
        <EmptyState icon="teams" title="No roster yet">
          {canManage ? "Add your coaches and players to get started." : "Players added by the coach will appear here."}
        </EmptyState>
      ) : (
        ROSTER_GROUPS.map(group)
      )}
    </div>
  );
}
