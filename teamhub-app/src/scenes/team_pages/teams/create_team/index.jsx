import { useState } from "react";
import { useNavigate } from "react-router-dom";
import Button from "../../../../components/ui/Button";
import { TextAreaField, TextField } from "../../../../components/ui/Field";
import { PageHeader } from "../../../../components/ui/misc";
import CalendarUpload from "../../../../components/team/CalendarUpload";
import ActivityPicker from "../../../../components/team/ActivityPicker";
import { createTeam, teamNameExists } from "../../../../firestore/Teams";
import { useAuth } from "../../../../context/AuthContext";
import Roster from "../../../../components/team/Roster";

export default function CreateTeam() {
  const navigate = useNavigate();
  const { user, profile } = useAuth();
  const adminLabel =
    [profile?.firstName, profile?.lastName].filter(Boolean).join(" ") || user?.email || "";
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [activityType, setActivityType] = useState("sport");
  const [activity, setActivity] = useState("");
  const [calendarEvents, setCalendarEvents] = useState([]);
  const [members, setMembers] = useState([]);
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);

  // The creator is always on the roster as the team admin
  const creator = user && {
    id: "creator",
    uid: user.uid,
    username: profile?.username ?? null,
    name: adminLabel || "Team admin",
    email: user.email ?? "",
    role: "admin",
    customRole: "",
    position: "",
    number: null,
    contactable: false,
  };
  const roster = creator ? [creator, ...members] : members;
  const linked = members.filter((m) => m.uid);
  const admins = [user?.uid, ...linked.filter((m) => m.admin).map((m) => m.uid)].filter(Boolean);
  const posters = linked.filter((m) => m.canPost && !m.admin).map((m) => m.uid);

  // The team doesn't exist yet, so roster changes stay here until "Create team"
  const draftRoster = {
    add: async (data) => setMembers((list) => [...list, { ...data, id: crypto.randomUUID() }]),
    update: async (id, data) => {
      if (id === "creator") throw new Error("You can edit your own roster details after the team is created.");
      setMembers((list) => list.map((m) => (m.id === id ? { ...data, id } : m)));
    },
    remove: async (member) => {
      if (member.id === "creator") throw new Error("You're the team admin, so you can't be removed.");
      setMembers((list) => list.filter((m) => m.id !== member.id));
    },
  };

  const validate = async (trimmedName) => {
    const next = {};
    // Team Name Checks
    if (!trimmedName) next.name = "Team name is required";
    else if (trimmedName.length < 3) next.name = "Use at least 3 characters";
    else if (trimmedName.length > 32) next.name = "Use 32 characters or fewer";
    else if (await teamNameExists(trimmedName)) next.name = "A team with that name already exists";
    // Description Check
    if (!description.trim()) next.description = "Add a short description.";
    // Activity Check
    if (!activity) next.activity = activityType === "sport" ? "Choose a sport." : "Choose a club type.";
    return next;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      if (!user) {
        setErrors({ form: "You must be signed in to create a team." });
        setSaving(false);
        return;
      }
      const trimmedName = name.trim();

      const next = await validate(trimmedName);
      setErrors(next);
      if (Object.keys(next).length) {
        setSaving(false);
        return;
      }

      const id = await createTeam({
        name: trimmedName,
        description: description.trim(),
        org_cat: activityType,
        org: activity,
        events: calendarEvents,
        roster,
        admins,
        posters,
      });
      navigate(`/teams/${id}`, { state: { justSubmitted: true } });
    } catch (err) {
      console.error(err);
      setErrors({ form: err.message });
      setSaving(false);
    }
  };

  return (
    <div className="max-w-2xl">
      <PageHeader title="Create a team" description="Set up the team page. You can add your schedule and invite players now or later." />

      <div className="flex flex-col gap-6 rounded-2xl border border-line bg-surface p-5 sm:p-8">
        <TextField 
          label="Team name" 
          value={name} 
          onChange={(e) => setName(e.target.value)} 
          maxLength={32}
          error={errors.name} 
          placeholder="e.g. SJU Club Ice Hockey" autoFocus 
          hint={`${name.length}/32`}
        />

        <TextAreaField
          label="Description"
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          maxLength={2000}
          rows={3}
          error={errors.description}
          hint={`${description.length}/2,000`}
        />

        <ActivityPicker
          type={activityType}
          value={activity}
          error={errors.activity}
          onChange={({ type, value }) => {
            setActivityType(type);
            setActivity(value);
          }}
        />

        <CalendarUpload onEventsParsed={setCalendarEvents} onClear={() => setCalendarEvents([])} />

        <Roster
          title="Roster"
          subtitle={`${roster.length} ${roster.length === 1 ? "Member" : "Members"}`}
          roster={roster}
          me={user}
          admins={admins}
          posters={posters}
          canManage
          draft={draftRoster}
        />

        {errors.form && (
          <p role="alert" className="text-[13px] font-medium text-danger">
            {errors.form}
          </p>
        )}

        <div className="flex justify-end gap-2 border-t border-line pt-5">
          <Button type="button" variant="ghost" onClick={() => navigate(-1)}>
            Cancel
          </Button>
          <Button onClick={handleSubmit} loading={saving}>
            {saving ? "Creating..." : "Create team"}
          </Button>
        </div>
      </div>
    </div>
  );
}