import { useEffect, useMemo, useState } from "react";
import { ButtonLink } from "../../../components/ui/Button";
import Icon from "../../../components/ui/Icon";
import { EmptyState, PageHeader, Spinner } from "../../../components/ui/misc";
import { TeamRow } from "../../../components/team/TeamBits";
import { activityName } from "../../../lib/activities";
import { cx } from "../../../lib/format";
import { getTeams, getMyPendingTeams } from "../../../firestore/Teams";
import { useAuth } from "../../../context/AuthContext";

// TODO(auth): Once useAuth is back, replace the two placeholders below with:
//   const { profile, role } = useAuth();
//   const followed = useMemo(() => new Set(profile?.followedTeams ?? []), [profile]);
const followed = new Set(); // placeholder: nobody follows anything yet

const FILTERS = [
  { id: "all", label: "All" },
  { id: "sport", label: "Sports" },
  { id: "club", label: "Clubs" },
  { id: "following", label: "Following" },
];

export default function Teams() {
  const { user } = useAuth();
  const [teams, setTeams] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState("all");

  useEffect(() => {
    let cancelled = false;
    getTeams()
      .then((list) => {
        if (!cancelled) setTeams(list);
      })
      .catch((err) => {
        console.error(err);
        if (!cancelled) setError(err.message);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);


  const [pending, setPending] = useState([]);

  useEffect(() => {
    if (!user) return;
    let cancelled = false;
    getMyPendingTeams(user.uid)
      .then((list) => { if (!cancelled) setPending(list); })
      .catch((err) => console.error("Couldn't load pending teams:", err));
    return () => { cancelled = true; };
  }, [user]);
    


  const visible = useMemo(() => {
    const term = search.trim().toLowerCase();
    return teams
      .filter((t) => {
        if (filter === "following") return followed.has(t.id);
        if (filter === "sport" || filter === "club") return t.org_cat === filter;
        return true;
      })
      .filter(
        (t) =>
          !term ||
          t.name.toLowerCase().includes(term) ||
          activityName(t.org_cat, t.org).toLowerCase().includes(term),
      )
      .sort((a, b) => a.name.localeCompare(b.name));
  }, [teams, search, filter]);

  return (
    <>
      <PageHeader
        title="Teams"
        description="Find an SJU club team and follow it to get its updates."
        actions={
            <ButtonLink to="/Teams/Create-Team">
              <Icon name="plus" size={18} /> Create team
            </ButtonLink>
        }
      />

      <div className="mb-5 flex flex-col gap-3 sm:flex-row sm:items-center">
        <label className="relative flex-1">
          <span className="sr-only">Search teams</span>
          <Icon name="search" size={18} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-muted" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by team or sport"
            className="w-full rounded-lg border border-line bg-surface py-2.5 pl-10 pr-3.5 text-[15px] focus:border-crimson focus:outline-none focus:ring-2 focus:ring-crimson/25"
          />
        </label>
        <div role="tablist" aria-label="Filter teams" className="flex gap-1 rounded-lg bg-surface-sunk p-1">
          {FILTERS.map((f) => (
            <button
              key={f.id}
              role="tab"
              aria-selected={filter === f.id}
              onClick={() => setFilter(f.id)}
              className={cx(
                "rounded-md px-3 py-1.5 text-sm font-medium",
                filter === f.id ? "bg-surface text-ink shadow-sm" : "text-muted hover:text-ink",
              )}
            >
              {f.label}
            </button>
          ))}
        </div>
      </div>

        {pending.length > 0 && (
          <section className="mb-6">
            <h2 className="mb-3 text-sm font-semibold uppercase tracking-wide text-muted">Waiting for approval</h2>
            <ul className="flex flex-col gap-3 opacity-70">
              {pending.map((t) => (
                <li key={t.id}>
                  <TeamRow team={t} following={false} />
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
          {visible.map((t) => (
            <li key={t.id}>
              <TeamRow team={t} following={followed.has(t.id)} />
            </li>
          ))}
        </ul>
      ) : (
        <EmptyState icon="search" title={filter === "following" ? "You're not following any teams" : "No teams match"}>
          {filter === "following" ? "Open a team and choose Follow to add it here." : "Try a different name or sport."}
        </EmptyState>
      )}
    </>
  );
}