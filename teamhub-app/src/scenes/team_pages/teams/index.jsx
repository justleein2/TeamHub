import { useEffect, useMemo, useState } from "react";
import { ButtonLink } from "../../../components/ui/Button";
import { TeamRow } from "../../../components/team/TeamBits";
import Icon from "../../../components/ui/Icon";
import { EmptyState, PageHeader, Spinner } from "../../../components/ui/misc";
import { useAuth } from "../../../context/AuthContext";
import { getFollowedTeamIds, getMyPendingTeams, getTeams } from "../../../firestore/Teams";
import { activityName } from "../../../lib/activities";
import { cx } from "../../../lib/format";

const role = "coach";

const FILTERS = [
  { id: "all", label: "All" },
  { id: "sport", label: "Sports" },
  { id: "club", label: "Clubs" },
  { id: "following", label: "Following" },
];

export default function Teams() {
  const { user } = useAuth();
  const [teams, setTeams] = useState([]);
  const [followed, setFollowed] = useState(new Set());
  const [pending, setPending] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState("all");

  useEffect(() => {
    let cancelled = false;
    Promise.all([getTeams(), getFollowedTeamIds(user?.uid)])
      .then(([list, followedTeamIds]) => {
        if (cancelled) return;
        setTeams(list);
        setFollowed(new Set(followedTeamIds));
      })
      .catch((err) => {
        console.error("Couldn't load teams:", err);
        if (!cancelled) setError(err.message || "Couldn't load teams.");
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [user?.uid]);

  useEffect(() => {
    if (!user?.uid) return undefined;
    let cancelled = false;

    getMyPendingTeams(user.uid)
      .then((list) => {
        if (!cancelled) setPending(list);
      })
      .catch((err) => console.error("Couldn't load pending teams:", err));

    return () => {
      cancelled = true;
    };
  }, [user?.uid]);

  const visible = useMemo(() => {
    const term = search.trim().toLowerCase();
    return teams
      .filter((team) => {
        if (filter === "following") return followed.has(team.id);
        if (filter === "sport" || filter === "club") return team.org_cat === filter;
        return true;
      })
      .filter(
        (team) =>
          !term ||
          team.name.toLowerCase().includes(term) ||
          activityName(team.org_cat, team.org).toLowerCase().includes(term),
      )
      .sort((a, b) => a.name.localeCompare(b.name));
  }, [teams, search, filter, followed]);

  return (
    <>
      <PageHeader
        title="Teams"
        description="Find an SJU club team and follow it to get its updates."
        actions={
          role === "coach" && (
            <ButtonLink to="/Teams/Create-Team">
              <Icon name="plus" size={18} /> Create team
            </ButtonLink>
          )
        }
      />

      <div className="mb-5 flex flex-col gap-3 sm:flex-row sm:items-center">
        <label className="relative flex-1">
          <span className="sr-only">Search teams</span>
          <Icon
            name="search"
            size={18}
            className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-muted"
          />
          <input
            type="search"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Search by team or sport"
            className="w-full rounded-lg border border-line bg-surface py-2.5 pl-10 pr-3.5 text-[15px] focus:border-crimson focus:outline-none focus:ring-2 focus:ring-crimson/25"
          />
        </label>
        <div role="tablist" aria-label="Filter teams" className="flex gap-1 rounded-lg bg-surface-sunk p-1">
          {FILTERS.map((item) => (
            <button
              key={item.id}
              role="tab"
              aria-selected={filter === item.id}
              onClick={() => setFilter(item.id)}
              className={cx(
                "rounded-md px-3 py-1.5 text-sm font-medium",
                filter === item.id ? "bg-surface text-ink shadow-sm" : "text-muted hover:text-ink",
              )}
            >
              {item.label}
            </button>
          ))}
        </div>
      </div>

      {pending.length > 0 && (
        <section className="mb-6">
          <h2 className="mb-3 text-sm font-semibold uppercase tracking-wide text-muted">
            Waiting for approval
          </h2>
          <ul className="flex flex-col gap-3 opacity-70">
            {pending.map((team) => (
              <li key={team.id}>
                <TeamRow team={team} following={false} />
              </li>
            ))}
          </ul>
        </section>
      )}

      {loading ? (
        <Spinner />
      ) : error ? (
        <EmptyState icon="x" title="Couldn't load teams">
          {error}
        </EmptyState>
      ) : visible.length ? (
        <ul className="flex flex-col gap-3">
          {visible.map((team) => (
            <li key={team.id}>
              <TeamRow team={team} following={followed.has(team.id)} />
            </li>
          ))}
        </ul>
      ) : (
        <EmptyState
          icon="search"
          title={filter === "following" ? "You're not following any teams" : "No teams match"}
        >
          {filter === "following"
            ? "Open a team and choose Follow to add it here."
            : "Try a different name or sport."}
        </EmptyState>
      )}
    </>
  );
}
