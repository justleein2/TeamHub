import { useEffect, useState } from "react";
import { CalendarView } from "../../components/team/Events";
import { EventItem } from "../../components/team/TeamBits";
import { getAllTeamEvents, getFollowedTeamIds, getTeams } from "../../firestore/Teams";
import { cx, eventColor } from "../../lib/format";
import { PageHeader } from "../../components/ui/misc";
import { useAuth } from "../../context/AuthContext";

// One color per team, in order. Repeats after 10 teams.
const TEAM_COLORS = [
  "#3b82f6", "#22c55e", "#f59e0b", "#a855f7", "#06b6d4",
  "#ec4899", "#84cc16", "#ef4444", "#6366f1", "#14b8a6",
];

// Pill-style switch, same look as the List / Calendar switch on the team page
function Toggle({ label, options, value, onChange }) {
  return (
    <div className="inline-flex rounded-lg border border-line p-0.5" role="group" aria-label={label}>
      {options.map((o) => (
        <button
          key={o}
          onClick={() => onChange(o)}
          aria-pressed={value === o}
          className={cx(
            "rounded-md px-3 py-1.5 text-sm font-medium capitalize",
            value === o ? "bg-crimson text-white" : "text-muted hover:text-ink",
          )}
        >
          {o}
        </button>
      ))}
    </div>
  );
}

export default function Schedule() {
  const { user } = useAuth();
  const [teams, setTeams] = useState(null); // null = loading
  const [events, setEvents] = useState(null);
  const [followed, setFollowed] = useState(new Set());
  const [view, setView] = useState("calendar"); // "list" | "calendar"
  const [scope, setScope] = useState("all"); // "following" | "all"
  const [hidden, setHidden] = useState(() => new Set()); // ids of teams the user unchecked
  const [now] = useState(() => Date.now());

  useEffect(() => {
    if (!user?.uid) return undefined;
    let cancelled = false;
    Promise.all([getTeams(), getAllTeamEvents(), getFollowedTeamIds(user.uid)])
      .then(([teamList, eventList, followedTeamIds]) => {
        if (cancelled) return;
        setTeams(teamList.sort((a, b) => a.name.localeCompare(b.name)));
        setEvents(eventList);
        setFollowed(new Set(followedTeamIds));
      })
      .catch((err) => {
        console.error(err);
        if (!cancelled) {
          setTeams([]);
          setEvents([]);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [user?.uid]);

  if (events === null) return <p className="text-muted">Loading schedule…</p>;

  const toggleTeam = (id) =>
    setHidden((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });

  const listedTeams = scope === "following" ? teams.filter((t) => followed.has(t.id)) : teams;
  const shownIds = new Set(listedTeams.filter((t) => !hidden.has(t.id)).map((t) => t.id));
  // Color by position in the full, name-sorted team list, so a team keeps
  // its color when you switch Following / All or uncheck other teams
  const colorOf = {};
  teams.forEach((t, i) => (colorOf[t.id] = TEAM_COLORS[i % TEAM_COLORS.length]));

  const shownEvents = events
    .filter((e) => shownIds.has(e.teamId))
    .map((e) => ({ ...e, teamColor: eventColor(e), dotColor: colorOf[e.teamId] }));
  const now = Date.now();
  const upcoming = shownEvents.filter((e) => new Date(e.end ?? e.start).getTime() >= now);

  return (
    <>
      <PageHeader
        title="Schedule"
        actions={<Toggle label="Schedule view" options={["list", "calendar"]} value={view} onChange={setView} />}
      />

      <div className="grid gap-6 lg:grid-cols-5">
        <aside className="lg:col-span-1">
          <div className="mb-3">
            <Toggle label="Which teams" options={["following", "all"]} value={scope} onChange={setScope} />
          </div>

          {listedTeams.length ? (
            <ul className="flex flex-col gap-2">
              {listedTeams.map((t) => (
                <li key={t.id}>
                  <label className="flex items-center gap-2.5 text-sm">
                    <input
                      type="checkbox"
                      checked={!hidden.has(t.id)}
                      onChange={() => toggleTeam(t.id)}
                      className="size-4"
                      style={{ accentColor: colorOf[t.id] }}
                    />
                    <span className="truncate">{t.name}</span>
                  </label>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-sm text-muted">
              {scope === "following" ? "You're not following any teams yet." : "No teams yet."}
            </p>
          )}
        </aside>


        <section className="lg:col-span-4">
          {view === "calendar" ? (
            <CalendarView events={shownEvents} large />
          ) : upcoming.length ? (
            <ul className="flex flex-col gap-3">
              {upcoming.map((e) => (
                <EventItem key={`${e.teamId}-${e.id}`} event={e} teamName={e.teamName} teamId={e.teamId} color={e.teamColor} />))}
            </ul>
          ) : (
            <p className="text-muted">No upcoming events.</p>
          )}
        </section>
      </div>
    </>
  );
}