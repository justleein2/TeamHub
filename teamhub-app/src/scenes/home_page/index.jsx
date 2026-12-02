import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { EmptyState, Spinner } from "../../components/ui/misc";
import { AnnouncementCard, EventItem, TeamCrest } from "../../components/team/TeamBits";
import { useAuth } from "../../context/AuthContext";
import { getFollowedTeams } from "../../firestore/Teams";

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

const SAMPLE_UPCOMING = [
  {
    id: "e1",
    title: "Home game vs. Villanova",
    location: "Hawk Hill Rink",
    allDay: false,
    start: new Date(now + 2 * DAY).toISOString(),
    end: new Date(now + 2 * DAY + 2 * HOUR).toISOString(),
    recurring: false,
    team: SAMPLE_TEAMS[0],
  },
  {
    id: "e2",
    title: "Team practice",
    location: "Sweeney Field",
    allDay: false,
    start: new Date(now + 4 * DAY).toISOString(),
    end: new Date(now + 4 * DAY + 90 * 60 * 1000).toISOString(),
    recurring: true,
    team: SAMPLE_TEAMS[1],
  },
];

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
            <h2 id="up-h" className="mb-4 text-xl font-semibold">
              Coming up
            </h2>
            {SAMPLE_UPCOMING.length ? (
              <ul className="flex flex-col gap-3">
                {SAMPLE_UPCOMING.map((event) => (
                  <EventItem
                    key={`${event.team.id}-${event.id}`}
                    event={event}
                    teamName={event.team.name}
                  />
                ))}
              </ul>
            ) : (
              <p className="text-sm text-muted">Nothing on the schedule yet.</p>
            )}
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