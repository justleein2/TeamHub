import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import seal from "../../assets/brand/sju-seal.png";
import Button from "../../components/ui/Button";
import { Avatar, EmptyState, PageHeader, RoleBadge, Spinner } from "../../components/ui/misc";
import { TeamRow } from "../../components/team/TeamBits";
import { useAuth } from "../../context/AuthContext";
import { getFollowedTeamIds, getTeams } from "../../firestore/Teams";

const displayName = "Alex Johnson";
const role = "player";
const profile = { username: "alex.johnson", email: "alex@sju.edu" };

export default function Profile() {
  const navigate = useNavigate();
  const { user } = useAuth();
  const [followedTeamIds, setFollowedTeamIds] = useState([]);
  const [followedTeams, setFollowedTeams] = useState([]);
  const [loadingTeams, setLoadingTeams] = useState(true);
  const [teamsError, setTeamsError] = useState("");

  useEffect(() => {
    if (!user?.uid) return;

    let cancelled = false;
    Promise.all([getFollowedTeamIds(user.uid), getTeams()])
      .then(([teamIds, teamsList]) => {
        if (cancelled) return;
        const followedIds = new Set(teamIds);
        setFollowedTeamIds(teamIds);
        setFollowedTeams(teamsList.filter((team) => followedIds.has(team.id)));
      })
      .catch((err) => {
        console.error("Error loading followed teams for profile:", err);
        if (!cancelled) setTeamsError(err.message || "Couldn't load followed teams.");
      })
      .finally(() => {
        if (!cancelled) setLoadingTeams(false);
      });

    return () => {
      cancelled = true;
    };
  }, [user?.uid]);

  return (
    <div className="max-w-3xl">
      <PageHeader title="Profile" />

      <section className="relative overflow-hidden rounded-2xl border border-line bg-surface p-6 sm:p-8">
        <img src={seal} alt="" aria-hidden="true" className="pointer-events-none absolute -right-16 -top-16 w-56 opacity-[0.07]" />
        <div className="relative flex flex-wrap items-center gap-5">
          <Avatar name={displayName || "?"} size={72} />
          <div className="min-w-0">
            <h2 className="text-2xl font-semibold">{displayName}</h2>
            <p className="text-muted">@{profile.username}</p>
            <div className="mt-2">
              <RoleBadge role={role} />
            </div>
          </div>
        </div>
        <dl className="relative mt-6 grid gap-4 border-t border-line pt-6 sm:grid-cols-2">
          <div>
            <dt className="text-sm text-muted">Email</dt>
            <dd className="font-medium">{profile.email}</dd>
          </div>
          <div>
            <dt className="text-sm text-muted">Teams followed</dt>
            <dd className="font-medium tabular-nums">
              {loadingTeams || teamsError ? "—" : followedTeamIds.length}
            </dd>
          </div>
        </dl>
      </section>

      <section className="mt-10">
        <h2 className="mb-4 text-xl font-semibold">Teams you follow</h2>
        {loadingTeams ? (
          <Spinner />
        ) : teamsError ? (
          <EmptyState icon="x" title="Couldn't load followed teams">
            {teamsError}
          </EmptyState>
        ) : followedTeams.length ? (
          <ul className="flex flex-col gap-3">
            {followedTeams.map((team) => (
              <li key={team.id}>
                <TeamRow team={team} following />
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-muted">You aren't following any teams yet.</p>
        )}
      </section>

      <div className="mt-10 border-t border-line pt-6">
        <Button
          variant="secondary"
          onClick={() => {
            // TODO(backend): Call the sign-out service first, e.g. `await signOut();`
            // (make this handler async), then navigate to the login page.
            navigate("/Login");
          }}
        >
          Sign out
        </Button>
      </div>
    </div>
  );
}