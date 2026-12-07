import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import Button from "../ui/Button";
import { FormAlert } from "../ui/Field";
import Icon from "../ui/Icon";
import { Avatar, EmptyState } from "../ui/misc";
import RosterForm from "./RosterForm";
import { directConversationId } from "../../firestore/Messages";
import { getUserPhotos } from "../../firestore/Users";
import {
  addRosterMember,
  updateRosterMember,
  removeRosterMember,
  roleLabel,
  isContactable,
} from "../../firestore/Roster";
import { setMemberPermissions } from "../../firestore/Teams";

// Team Roles 
const ROSTER_GROUPS = [
  { title: "Admins", role: "admin" },
  { title: "Coaches", role: "coach" },
  { title: "Captains", role: "captain" },
  { title: "Team Leaders", role: "leader" },
  { title: "Players", role: "player" },
  { title: "Members", role: "member" },
  { title: "Other", role: "other" },
];

// Order roster by number 
// If no number, order alphabeticaly 
const byNumberThenName = (a, b) =>
  (a.number ?? 999) - (b.number ?? 999) || a.name.localeCompare(b.name);

// Used for edit and remove buttons 
const rowBtn = "rounded-lg border border-line px-3 py-1.5 text-sm font-medium text-muted hover:border-crimson hover:text-crimson-ink";

// Roster Function 
export default function Roster({ roster, loading, error, me: currentUser, admins, posters = [], teamId, canManage = false, onChange, title, subtitle, draft }) {
  const navigate = useNavigate();
  const [form, setForm] = useState(null); // null | { member?: existing } (no member = adding)
  const [actionError, setActionError] = useState("");

  // Profile pictures for roster members with accounts
  const [photos, setPhotos] = useState({});
  const uidKey = (roster ?? []).map((r) => r.uid).filter(Boolean).sort().join(",");
  useEffect(() => {
    if (!uidKey) return undefined;
    let cancelled = false;
    getUserPhotos(uidKey.split(","))
      .then((found) => {
        if (!cancelled) setPhotos(found);
      })
      .catch((err) => console.error("Couldn't load roster photos:", err));
    return () => {
      cancelled = true;
    };
  }, [uidKey]);

  // Load in roster from DB 
  if (loading) return <p className="text-muted">Loading roster…</p>;

  // Catch Errors 
  if (error) return <FormAlert>{error}</FormAlert>;

  // Add Team Member
  const addMember = async ({ admin, canPost, ...data }) => {
    if (draft) return draft.add({ admin, canPost, ...data }); // team not created yet
    await addRosterMember(teamId, data);
    if (data.uid) await setMemberPermissions(teamId, data.uid, { admin, canPost });
    await onChange();
  };

  // Update Member Data
  const updateMember = async (id, { admin, canPost, ...data }) => {
    if (draft) return draft.update(id, { admin, canPost, ...data });
    if (data.uid) await setMemberPermissions(teamId, data.uid, { admin, canPost });
    await updateRosterMember(teamId, id, data);
    await onChange();
  };

  // Remove Member
  const removeMember = async (r) => {
    // Verify user actually wants to remove member with banner
    if (!window.confirm(`Remove ${r.name} from the roster?`)) return;
    setActionError("");
    try {
      if (draft) {
        await draft.remove(r);
      } else {
        // A team always needs an admin: stop before changing anything
        if (r.uid && admins.length === 1 && admins[0] === r.uid) {
          throw new Error("This is the team's only admin. Make someone else an admin first.");
        }
        // Remove from the roster first (needs your admin rights), then remove their privileges
        await removeRosterMember(teamId, r.id);
        if (r.uid) await setMemberPermissions(teamId, r.uid, { admin: false, canPost: false });
        await onChange();
      }
    } catch (err) {
      // If tried to remove only Admin or other error
      console.error(err);
      setActionError(err.message || "Couldn't remove them. Please try again.");
    }
  };

  // Open DM Messageable team member 
  const message = (r) => {
    
    // Verify user is logged in 
    if (!currentUser) return navigate("/Login");

    // Make DM ID
    const id = directConversationId(currentUser.uid, r.uid);
    navigate(`/Messages/${id}`, {
      state: { draftWith: { uid: r.uid, name: r.name } },
    });
  };

  // If on Roster Can DM team
  const myUid = currentUser?.uid;
  const isOnTeam = Boolean(
    myUid && (admins.includes(myUid) || roster.some((m) => m.uid === myUid))
  );

  // Verify user can message team member 
  const canMessage = (r) =>
    !draft && r.uid && r.uid !== myUid && (isOnTeam || isContactable(r));

  // Add and edit form
  const renderForm = () => (
    <RosterForm
      key={form.member?.id ?? "new"}
      initial={form.member}
      initialAdmin={Boolean(form.member?.uid && admins.includes(form.member.uid))}
      initialCanPost={Boolean(form.member?.uid && posters.includes(form.member.uid))}
      existingUids={roster.filter((r) => r.uid && r.id !== form.member?.id).map((r) => r.uid)}
      onSave={form.member ? (data) => updateMember(form.member.id, data) : addMember}
      onCancel={() => setForm(null)}
    />
  );

  // Seperates Players from Coaches etc... in roster tab 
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
              <Avatar name={r.name} url={photos[r.uid]} />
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
                {/* If User is set to recieve messages */}
                {canMessage(r) && (
                  <Button variant="secondary" size="sm" onClick={() => message(r)}>
                    <Icon name="message" size={16} /> Message
                  </Button>
                )}
                {/* If user has admin privilages */}
                {canManage && (
                  <>
                    <button onClick={() => setForm({ member: r })} aria-label={`Edit ${r.name}`} className={rowBtn}>Edit</button>
                    <button onClick={() => removeMember(r)} aria-label={`Remove ${r.name}`} className={rowBtn}>Remove</button>
                  </>
                )}
              </div>
              {form?.member?.id === r.id && (
                <div className="basis-full">{renderForm()}</div>
              )}
            </li>
          ))}
        </ul>
      </section>
    );
  };

  return (
    <div>
      {/* If user has admin privilages */}
      {(title || (canManage && !form)) && (
        <div className="mb-3 flex flex-wrap items-end justify-between gap-3">
          <div>
            {title && <h2 id="roster-h" className="text-xl font-semibold">{title}</h2>}
            {subtitle && <p className="text-sm text-muted">{subtitle}</p>}
          </div>
          {canManage && !form && (
            <Button variant="secondary" size="sm" onClick={() => setForm({})}>
              <Icon name="plus" size={16} /> Add member
            </Button>
          )}
        </div>
      )}
      {form && !form.member && renderForm()}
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
