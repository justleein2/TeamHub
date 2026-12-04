import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { EmptyState, Spinner } from "../../components/ui/misc";
import { AnnouncementCard, EventItem, TeamCrest } from "../../components/team/TeamBits";
import { useAuth } from "../../context/AuthContext";
import { cx } from "../../lib/format";
import {
  getAllTeamEvents,
  getFollowedTeamIds,
  getFollowedTeams,
  getTeams,
  isTeamMember,
} from "../../firestore/Teams";

const HOUR = 60 * 60 * 1000;
const DAY = 24 * HOUR;
const now = Date.now();

const role = "player";

const SAMPLE_TEAMS = [
  { id: "ice-hockey", name: "SJU Club Ice Hockey" },
  { id: "lacrosse", name: "SJU Club Lacrosse" },
];

const SAMPLE_FEED = [
  {
    id: "a1",
    title: "Practice moved to 7 PM",
    body: "Ice time shifted this week. Bring both jerseys.",
    pinned: true,
    authorName: "Coach Rivera",
    createdAt: new Date(now - 3 * HOUR),
    team: SAMPLE_TEAMS[0],
  },
  {
    id: "a2",
    title: "Spring schedule posted",
    body: "Check the schedule tab for home and away dates.",
    pinned: false,
    authorName: "Coach Miller",
    createdAt: new Date(now - 2 * DAY),
    team: SAMPLE_TEAMS[1],
  },
];

const MAX_UPCOMING_EVENTS = 5;

const EVENT_FILTERS = [
  { id: "all", label: "All" },
  { id: "following", label: "Following" },
  { id: "mine", label: "My teams" },
];

const EMPTY_EVENT_MESSAGES = {
  all: "Nothing else on the schedule this week.",
  following: "No events this week from teams you follow.",
  mine: "No events this week for teams you're on.",
};

// The last moment of this week: Sunday at 11:59:59 PM local time.
function endOfWeek(date = new Date()) {
  const end = new Date(date);
  const daysUntilSunday = (7 - date.getDay()) % 7; // getDay(): Sunday = 0
  end.setDate(date.getDate() + daysUntilSunday);
  end.setHours(23, 59, 59, 999);
  return end;
}

function greeting(date = new Date()) {
  const h = date.getHours();
  if (h < 12) return "Good morning";
  if (h < 18) return "Good afternoon";
  return "Good evening";
}

export default function HomePage() {
  const { profile, user } = useAuth();
  const [followedTeamsResult, setFollowedTeamsResult] = useState({
    userId: null,
    teams: [],
    error: "",
  });
  const loadingTeams = !user?.uid || followedTeamsResult.userId !== user.uid;
  const followedTeams = loadingTeams ? [] : followedTeamsResult.teams;
  const followedTeamsError = loadingTeams ? "" : followedTeamsResult.error;

  const [eventsResult, setEventsResult] = useState({
    userId: null,
    teams: [],
    events: [],
    followedIds: [],
    error: "",
  });
  const [eventFilter, setEventFilter] = useState("all");

  useEffect(() => {
    if (!user?.uid) return undefined;

    let cancelled = false;
    const userId = user.uid;

    getFollowedTeams(userId)
      .then((teams) => {
        if (!cancelled) setFollowedTeamsResult({ userId, teams, error: "" });
      })
      .catch((err) => {
        console.error("Couldn't load followed teams on home page:", err);
        if (!cancelled) {
          setFollowedTeamsResult({
            userId,
            teams: [],
            error: err.message || "Couldn't load followed teams.",
          });
        }
      });

    return () => {
      cancelled = true;
    };
  }, [user?.uid]);


  // Load every team's events plus what you follow, for the "Coming up" list.
  useEffect(() => {
    if (!user?.uid) return undefined;

    let cancelled = false;
    const userId = user.uid;

    Promise.all([getTeams(), getAllTeamEvents(), getFollowedTeamIds(userId)])
      .then(([teams, events, followedIds]) => {
        if (!cancelled) setEventsResult({ userId, teams, events, followedIds, error: "" });
      })
      .catch((err) => {
        console.error("Couldn't load upcoming events on home page:", err);
        if (!cancelled) {
          setEventsResult({
            userId,
            teams: [],
            events: [],
            followedIds: [],
            error: "Couldn't load upcoming events.",
          });
        }
      });

    return () => {
      cancelled = true;
    };
  }, [user?.uid]);

  const eventsLoading = !user?.uid || eventsResult.userId !== user.uid;
  const eventsError = eventsLoading ? "" : eventsResult.error;

  const currentTime = new Date();
  const weekEnd = endOfWeek(currentTime);
  const teamsById = new Map(eventsResult.teams.map((team) => [team.id, team]));
  const followedIds = new Set(eventsResult.followedIds);

  const upcomingEvents = eventsLoading
    ? []
    : eventsResult.events
        .filter((event) => {
          const onTeam = isTeamMember(teamsById.get(event.teamId), user.uid);

          // Team-only events are just for people on that team.
          if (event.visibility === "team" && !onTeam) return false;

          // Not over yet, and starts before Sunday night.
          const start = new Date(event.start);
          const end = new Date(event.end ?? event.start);
          if (end < currentTime || start > weekEnd) return false;

          if (eventFilter === "following") return followedIds.has(event.teamId);
          if (eventFilter === "mine") return onTeam;
          return true;
        })
        .slice(0, MAX_UPCOMING_EVENTS);

  return (
    <>
      <header className="mb-8">
        <h1 className="text-[30px] font-semibold sm:text-[34px]">
          {greeting()}
          {profile?.firstName ? `, ${profile.firstName}` : ""}
        </h1>
        <p className="mt-1 text-muted">Here's what's happening with the teams you follow.</p>
      </header>

      <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_320px]">
        <section aria-labelledby="feed-h">
          <h2 id="feed-h" className="mb-4 text-xl font-semibold">
            Latest updates
          </h2>
          {SAMPLE_FEED.length ? (
            <div className="flex flex-col gap-4">
              {SAMPLE_FEED.map((a) => (
                <AnnouncementCard key={`${a.team.id}-${a.id}`} item={a} teamName={a.team.name} teamId={a.team.id} />
              ))}
            </div>
          ) : (
            <EmptyState icon="megaphone" title="No announcements yet">
              {role === "coach" ? "Open one of your teams to post the first update." : "Updates from coaches will show up here."}
            </EmptyState>
          )}
        </section>

        <aside className="flex flex-col gap-8">
                    <section aria-labelledby="up-h">
            <h2 id="up-h" className="mb-3 text-xl font-semibold">
              Coming up
            </h2>

            <div
              role="group"
              aria-label="Filter events"
              className="mb-4 inline-flex gap-1 rounded-lg bg-surface-sunk p-1"
            >
              {EVENT_FILTERS.map((f) => (
                <button
                  key={f.id}
                  type="button"
                  aria-pressed={eventFilter === f.id}
                  onClick={() => setEventFilter(f.id)}
                  className={cx(
                    "rounded-md px-3 py-1.5 text-sm font-medium",
                    eventFilter === f.id ? "bg-surface text-ink shadow-sm" : "text-muted hover:text-ink",
                  )}
                >
                  {f.label}
                </button>
              ))}
            </div>

            {eventsLoading ? (
              <Spinner />
            ) : eventsError ? (
              <p className="text-sm text-danger">{eventsError}</p>
            ) : upcomingEvents.length ? (
              <ul className="flex flex-col gap-3">
                {upcomingEvents.map((event) => (
                  <EventItem
                    key={`${event.teamId}-${event.id}`}
                    event={event}
                    teamName={event.teamName}
                    teamId={event.teamId}
                  />
                ))}
              </ul>
            ) : (
              <p className="text-sm text-muted">{EMPTY_EVENT_MESSAGES[eventFilter]}</p>
            )}

            <Link
              to="/Schedule"
              className="mt-3 inline-block text-sm font-semibold text-crimson-ink hover:underline"
            >
              View all
            </Link>
          </section>

          <section aria-labelledby="yt-h">
            <h2 id="yt-h" className="mb-3 text-xl font-semibold">
              Your Teams
            </h2>
            {loadingTeams ? (
              <Spinner />
            ) : followedTeamsError ? (
              <EmptyState icon="x" title="Couldn't load followed teams">
                {followedTeamsError}
              </EmptyState>
            ) : followedTeams.length ? (
              <ul className="flex flex-col">
                {followedTeams.map((team) => (
                  <li key={team.id}>
                    <Link
                      to={`/teams/${team.id}`}
                      className="flex items-center gap-3 rounded-lg px-2 py-2 hover:bg-surface"
                    >
                      <TeamCrest name={team.name} size={32} />
                      <span className="truncate font-medium">{team.name}</span>
                    </Link>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-sm text-muted">You aren't following any teams yet.</p>
            )}
            <Link to="/Teams" className="mt-2 inline-block px-2 text-sm font-semibold text-crimson-ink hover:underline">
              Find more teams
            </Link>
          </section>
        </aside>
      </div>
    </>
  );
}