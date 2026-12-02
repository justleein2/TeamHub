import { useEffect, useState } from "react";
import { TeamRow } from "../../components/team/TeamBits";
import { EmptyState, PageHeader, Spinner } from "../../components/ui/misc";
import { useAuth } from "../../context/AuthContext";
import { getFollowedTeams } from "../../firestore/Teams";

export default function FollowingPage() {
  const { user } = useAuth();
  const [teams, setTeams] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let cancelled = false;

    getFollowedTeams(user?.uid)
      .then((followedTeams) => {
        if (!cancelled) setTeams(followedTeams);
      })
      .catch((err) => {
        console.error("Couldn't load followed teams:", err);
        if (!cancelled) setError(err.message || "Couldn't load followed teams.");
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [user?.uid]);

  return (
    <>
      <PageHeader
        title="Teams you follow"
        description="The teams you follow are listed here."
      />

      {loading ? (
        <Spinner />
      ) : error ? (
        <EmptyState icon="x" title="Couldn't load followed teams">
          {error}
        </EmptyState>
      ) : teams.length ? (
        <ul className="flex flex-col gap-3">
          {teams.map((team) => (
            <li key={team.id}>
              <TeamRow team={team} following />
            </li>
          ))}
        </ul>
      ) : (
        <EmptyState icon="star" title="You aren't following any teams yet">
          Visit a team and choose Follow team to add it here.
        </EmptyState>
      )}
    </>
  );
}
