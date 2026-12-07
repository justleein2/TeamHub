import { useEffect, useState } from "react";
import { useParams } from "react-router-dom";
import { addDoc, collection, deleteDoc, deleteField, doc, updateDoc } from "firebase/firestore";
import { db } from "../../../../firebase";
import { useAuth } from "../../../../context/AuthContext";
import { FormAlert } from "../../../../components/ui/Field";
import { Spinner } from "../../../../components/ui/misc";
import EditTeam from "../../../../components/team/EditTeam";
import { deleteTeam, editTeam, getTeam, getTeamEvents } from "../../../../firestore/Teams";
import { getRoster } from "../../../../firestore/Roster";
import { toDbEvent, toFormEvent } from "../../../../components/team/EventFields";
import NotFound from "../../../not_found";

const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const isNew = (id) => id.startsWith("new-");

export default function EditTeamPage() {
  const { teamId } = useParams();
  const { user, isSiteAdmin, loading: authLoading } = useAuth();
  const [result, setResult] = useState({ teamId: null, team: null, error: "" });
  const [members, setMembers] = useState({ roster: [], admins: [], posters: [] });

  const reloadMembers = async () => {
    const [roster, team] = await Promise.all([getRoster(teamId), getTeam(teamId)]);
    setMembers({ roster, admins: team?.admins ?? [], posters: team?.posters ?? [] });
  };

  useEffect(() => {
    let cancelled = false;
    Promise.all([getTeam(teamId), getRoster(teamId), getTeamEvents(teamId)])
      .then(([team, roster, events]) => {
        if (cancelled) return;
        setMembers({ roster, admins: team?.admins ?? [], posters: team?.posters ?? [] });
        setResult({
          teamId,
          error: "",
          team: team && {
            ...team, // keeps org_cat, org, admins, which editTeam requires
            id: teamId,
            description: team.description ?? "",
            photoUrl: team.photoUrl ?? "",
            events: events.map(toFormEvent),
          },
        });
      })
      .catch((err) => {
        if (!cancelled) setResult({ teamId, team: null, error: err.message || "Couldn't load this team." });
      });
    return () => { cancelled = true; };
  }, [teamId]);

  if (authLoading || result.teamId !== teamId) return <Spinner />;
  if (result.error) return <FormAlert>{result.error}</FormAlert>;
  if (!result.team) return <NotFound />;

  const original = result.team;
  const uid = user?.uid;
  // Same rule as canManageTeam on the team page
  const canEdit = Boolean(
    isSiteAdmin ||
    (uid && original.admins?.includes(uid)) ||
    (uid && members.roster.some((m) => m.uid === uid && m.role === "coach")),
  );

  const handleSave = async (next) => {
    // Team details
    await editTeam(teamId, { ...next, admins: members.admins });

    // Events
    const eventsRef = collection(db, "teams", teamId, "events");
    const oldEvents = new Map(original.events.map((e) => [e.id, e]));
    const keepEvents = new Set(next.events.map((e) => e.id));
    for (const e of original.events) if (!keepEvents.has(e.id)) await deleteDoc(doc(eventsRef, e.id));
    for (const ev of next.events) {
      const { end, ...data } = toDbEvent(ev);
      if (isNew(ev.id)) {
        await addDoc(eventsRef, { recurring: false, description: "", ...data, ...(end && { end }) });
      } else if (!same(oldEvents.get(ev.id), ev)) {
        await updateDoc(doc(eventsRef, ev.id), { ...data, end: end ?? deleteField() });
      }
    }
  };

  return (
    <EditTeam
      key={teamId}
      team={original}
      canEdit={canEdit}
      me={user}
      roster={members.roster}
      admins={members.admins}
      posters={members.posters}
      onRosterChange={reloadMembers}
      onSave={handleSave}
      onDeleteTeam={() => deleteTeam(teamId)}
    />
  );
}