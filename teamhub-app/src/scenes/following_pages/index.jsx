import { useEffect, useState } from "react";
import { useAuth } from "../../context/AuthContext";
import { EmptyState, PageHeader, Spinner } from "../../components/ui/misc";
import { TeamRow } from "../../components/team/TeamBits";
import { getFollowedTeamIds, getTeams } from "../../firestore/Teams";

export default function FollowingTeams() {
  const { user } = useAuth();
  const [followingTeams, setFollowingTeams] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    const currentUserId = user?.uid;
    if (!currentUserId) return;

    let cancelled = false;

    async function fetchFollowingPages() {
      try {
        const [teams, followedTeamIds] = await Promise.all([
          getTeams(),
          getFollowedTeamIds(currentUserId),
        ]);
        const followedIds = new Set(followedTeamIds);
        if (!cancelled) setFollowingTeams(teams.filter((team) => followedIds.has(team.id)));
      } catch (err) {
        console.error("Error fetching followed teams:", err);
        if (!cancelled) setError(err.message || "Failed to load the teams you follow.");
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    fetchFollowingPages();
    return () => {
      cancelled = true;
    };
  }, [user?.uid]);

  if (!user?.uid) {
    return (
      <>
        <PageHeader title="Teams you follow" />
        <EmptyState icon="x" title="Couldn't load followed teams">
          Your account isn't available. Please sign in again.
        </EmptyState>
      </>
    );
  }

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
      ) : followingTeams.length === 0 ? (
        <EmptyState icon="star" title="You aren't following any teams yet">
          Visit a team and choose Follow team to add it here.
        </EmptyState>
      ) : (
        <ul className="flex flex-col gap-3">
          {followingTeams.map((team) => (
            <li key={team.id}>
              <TeamRow team={team} following />
            </li>
          ))}
        </ul>
      )}
    </>
  );
}