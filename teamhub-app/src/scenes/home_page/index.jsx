import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { EmptyState, Spinner } from "../../components/ui/misc";
import { EventItem, TeamCrest } from "../../components/team/TeamBits";
import { useAuth } from "../../context/AuthContext";
import FilterTabs from "../../components/ui/FilterTabs";
import Button from "../../components/ui/Button";
import { PostCard } from "../../components/team/Updates";
import { getRecentPosts, togglePostLike } from "../../firestore/Posts";
import {
  getAllTeamEvents,
  getFollowedTeamIds,
  getFollowedTeams,
  getTeams,
  isTeamMember,
} from "../../firestore/Teams";

const MAX_UPCOMING_EVENTS = 5;
const POSTS_PAGE_SIZE = 10;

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
  const EMPTY_POST_MESSAGES = {
    all: "Posts from teams will show up here.",
    following: "No posts yet from teams you follow.",
    mine: "No posts yet from teams you're on.",
  };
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

  const [posts, setPosts] = useState([]);
  const [postsCursor, setPostsCursor] = useState(null);
  const [hasMorePosts, setHasMorePosts] = useState(false);
  const [postsLoading, setPostsLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [postsError, setPostsError] = useState("");
  const [likeUpdatingId, setLikeUpdatingId] = useState(null);
  const [postFilter, setPostFilter] = useState("all");

  // First page of posts
  useEffect(() => {
    if (!user?.uid) return undefined;
    let cancelled = false;

    getRecentPosts({ pageSize: POSTS_PAGE_SIZE })
      .then(({ posts, cursor, hasMore }) => {
        if (cancelled) return;
        setPosts(posts);
        setPostsCursor(cursor);
        setHasMorePosts(hasMore);
        setPostsError("");
      })
      .catch((err) => {
        console.error("Couldn't load posts on home page:", err);
        if (!cancelled) setPostsError("Couldn't load posts.");
      })
      .finally(() => {
        if (!cancelled) setPostsLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [user?.uid]);

  // "View more" next page, added under the ones already shown
  const loadMorePosts = async () => {
    setLoadingMore(true);
    setPostsError("");
    try {
      const { posts: more, cursor, hasMore } = await getRecentPosts({
        after: postsCursor,
        pageSize: POSTS_PAGE_SIZE,
        teamIds: postTeamIds,
      });
      setPosts((list) => [...list, ...more]);
      setPostsCursor(cursor);
      setHasMorePosts(hasMore);
    } catch (err) {
      console.error(err);
      setPostsError("Couldn't load more posts.");
    } finally {
      setLoadingMore(false);
    }
  };
  

  const toggleLike = async (post) => {
    setLikeUpdatingId(post.id);
    try {
      await togglePostLike(post.teamId, post.id);
      setPosts((list) =>
        list.map((p) =>
          p.id === post.id && p.teamId === post.teamId
            ? {
                ...p,
                likedByCurrentUser: !p.likedByCurrentUser,
                likeCount: p.likeCount + (p.likedByCurrentUser ? -1 : 1),
              }
            : p
        )
      );
    } catch (err) {
      console.error(err);
      setPostsError("Couldn't update your like.");
    } finally {
      setLikeUpdatingId(null);
    }
  };

  const eventsLoading = !user?.uid || eventsResult.userId !== user.uid;
  const eventsError = eventsLoading ? "" : eventsResult.error;

  const currentTime = new Date();
  const weekEnd = endOfWeek(currentTime);
  const teamsById = new Map(eventsResult.teams.map((team) => [team.id, team]));
  const followedIds = new Set(eventsResult.followedIds);

  // Which teams the post filter asks Firestore for (null = all teams)
  const postTeamIds =
    postFilter === "following"
      ? eventsResult.followedIds.filter((id) => teamsById.has(id))
      : postFilter === "mine"
        ? eventsResult.teams.filter((t) => isTeamMember(t, user?.uid)).map((t) => t.id)
        : null;
  const postTeamKey = postTeamIds ? postTeamIds.join(",") : "all";

  // First page of posts, reloaded whenever the filter changes
  useEffect(() => {
    if (!user?.uid || eventsLoading) return undefined;
    let cancelled = false;
    const teamIds = postTeamKey === "all" ? null : postTeamKey.split(",").filter(Boolean);

    getRecentPosts({ pageSize: POSTS_PAGE_SIZE, teamIds })
      .then(({ posts, cursor, hasMore }) => {
        if (cancelled) return;
        setPosts(posts);
        setPostsCursor(cursor);
        setHasMorePosts(hasMore);
        setPostsError("");
      })
      .catch((err) => {
        console.error("Couldn't load posts on home page:", err);
        if (!cancelled) setPostsError("Couldn't load posts.");
      })
      .finally(() => {
        if (!cancelled) setPostsLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [user?.uid, eventsLoading, postTeamKey]);

  const upcomingEvents = eventsLoading
    ? []
    : eventsResult.events
        .filter((event) => {
          const onTeam = isTeamMember(teamsById.get(event.teamId), user.uid);

          // Team only events are just for people on that team.
          if (event.visibility === "team" && !onTeam) return false;

          // Not over yet and starts before Sunday night.
          const start = new Date(event.start);
          const end = new Date(event.end ?? event.start);
          if (end < currentTime || start > weekEnd) return false;

          if (eventFilter === "following") return followedIds.has(event.teamId);
          if (eventFilter === "mine") return onTeam;
          return true;
        })
        .slice(0, MAX_UPCOMING_EVENTS);

        // Approved teams only; team-only posts just for people on that team
        const feedPosts = eventsLoading
          ? posts.filter((p) => p.visibility !== "team")
          : posts.filter((p) => {
              const team = teamsById.get(p.teamId);
              if (!team) return false;
              if (post.visibility === "team" && !isTeamMember(team, user.uid)) return false;
              return p.visibility !== "team" || isTeamMember(team, user.uid);
            });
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
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <h2 id="feed-h" className="text-xl font-semibold">
              Latest updates
            </h2>
            <FilterTabs
              options={EVENT_FILTERS}
              value={postFilter}
              onChange={(f) => {
                setPostFilter(f);
                setPostsLoading(true);
              }}
              label="Filter posts"
            />
          </div>
          {postsError && <p className="mb-4 text-sm text-danger">{postsError}</p>}
          {postsLoading ? (
            <Spinner />
          ) : feedPosts.length ? (
            <div className="flex flex-col gap-4">
              {feedPosts.map((post) => {
                const teamName = teamsById.get(post.teamId)?.name ?? "Team";
                return (
                  <div key={`${post.teamId}-${post.id}`} className="flex flex-col gap-2">
                    <Link
                      to={`/teams/${post.teamId}`}
                      className="flex items-center gap-2 text-sm font-semibold text-muted hover:text-ink"
                    >
                      <TeamCrest name={teamName} url={teamsById.get(post.teamId)?.photoUrl} size={24} /> {teamName}
                    </Link>
                    <PostCard
                      item={post}
                      currentUserId={user?.uid}
                      likeUpdating={likeUpdatingId === post.id}
                      pinUpdating={false}
                      actionsDisabled={false}
                      canPin={false}
                      canEdit={false}
                      canDelete={false}
                      onToggleLike={() => toggleLike(post)}
                      onTogglePin={() => {}}
                      onEdit={async () => {}}
                      onDelete={async () => {}}
                    />
                  </div>
                );
              })}
              {hasMorePosts && (
                <Button variant="secondary" onClick={loadMorePosts} loading={loadingMore} className="self-center">
                  View more
                </Button>
              )}
            </div>
          ) : (
            <EmptyState icon="megaphone" title="No posts yet">
              {EMPTY_POST_MESSAGES[postFilter]}
            </EmptyState>
          )}
        </section>

        <aside className="flex flex-col gap-8">
                    <section aria-labelledby="up-h">
            <h2 id="up-h" className="mb-3 text-xl font-semibold">
              Coming up
            </h2>

            <FilterTabs
              options={EVENT_FILTERS}
              value={eventFilter}
              onChange={setEventFilter}
              label="Filter events"
              className="mb-4"
            />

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
                      <TeamCrest name={team.name} url={team.photoUrl} size={32} />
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