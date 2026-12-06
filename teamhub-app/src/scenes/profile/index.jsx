import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "../../context/AuthContext";
import { FormAlert } from "../../components/ui/Field";
import seal from "../../assets/brand/sju-seal.png";
import Button, { ButtonLink } from "../../components/ui/Button";
import Icon from "../../components/ui/Icon";
import { Avatar, EmptyState, PageHeader, Spinner } from "../../components/ui/misc";
import { TeamRow } from "../../components/team/TeamBits";
import { getFollowedTeams } from "../../firestore/Teams";

export default function Profile() {
  const navigate = useNavigate();
  const { signOut, user, profile } = useAuth();
  const displayName = [profile?.firstName, profile?.lastName].filter(Boolean).join(" ");
  const email = profile?.email || user?.email || "";
  const [signOutError, setSignOutError] = useState("");
  const [followedTeams, setFollowedTeams] = useState([]);
  const [loadingTeams, setLoadingTeams] = useState(true);
  const [teamsError, setTeamsError] = useState("");

  useEffect(() => {
    let cancelled = false;
    getFollowedTeams(user?.uid)
      .then((teams) => {
        if (!cancelled) setFollowedTeams(teams);
      })
      .catch((err) => {
        console.error("Couldn't load followed teams on profile:", err);
        if (!cancelled) setTeamsError(err.message || "Couldn't load followed teams.");
      })
      .finally(() => {
        if (!cancelled) setLoadingTeams(false);
      });

    return () => {
      cancelled = true;
    };
  }, [user?.uid]);

  const handleSignOut = async () => {
    try {
      setSignOutError("");
      await signOut();
      navigate("/Login", { replace: true });
    } catch (err) {
      console.error("Sign out failed:", err);
      setSignOutError("Couldn't sign out. Please try again.");
    }
  };

  return (
    <div className="max-w-3xl">
      <PageHeader title="Profile" />

      <section className="relative overflow-hidden rounded-2xl border border-line bg-surface p-6 sm:p-8">
        <img
          src={seal}
          alt=""
          aria-hidden="true"
          className="pointer-events-none absolute -right-16 -top-16 w-56 opacity-[0.07]"
        />
        <div className="relative flex flex-wrap items-center gap-5">
          <Avatar name={displayName || "?"} url={profile?.photoUrl} size={72} />
          <div className="min-w-0">
            <h2 className="text-2xl font-semibold">{displayName}</h2>
          </div>
        </div>
        <dl className="relative mt-6 grid gap-4 border-t border-line pt-6 sm:grid-cols-2">
          <div>
            <dt className="text-sm text-muted">Email</dt>
            <dd className="font-medium">{email || "—"}</dd>
          </div>
          <div>
            <dt className="text-sm text-muted">Teams followed</dt>
            <dd className="font-medium tabular-nums">
              {loadingTeams || teamsError ? "—" : followedTeams.length}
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
        {signOutError && <FormAlert>{signOutError}</FormAlert>}
        <div className="flex flex-wrap gap-3">
          <ButtonLink to="/Profile/Edit">
            <Icon name="pencil" size={16} />
            Edit profile
          </ButtonLink>
          <Button variant="secondary" onClick={handleSignOut}>
            Sign out
          </Button>
        </div>
      </div>
    </div>
  );
}
