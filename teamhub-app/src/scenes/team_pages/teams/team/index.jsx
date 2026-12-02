import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import markWhite from "../../../../assets/brand/sju-mark-white.png";
import Button from "../../../../components/ui/Button";
import { FormAlert, TextAreaField, TextField } from "../../../../components/ui/Field";
import Icon from "../../../../components/ui/Icon";
import { Avatar, EmptyState } from "../../../../components/ui/misc";
import { AnnouncementCard } from "../../../../components/team/TeamBits";
import { activityName } from "../../../../lib/activities";
import { cx } from "../../../../lib/format";
import { getFollowedTeamIds, getTeam, setTeamFollowing } from "../../../../firestore/Teams";
import { useAuth } from "../../../../context/AuthContext";
import Schedule from "../../../../components/team/Events";

const HOUR = 60 * 60 * 1000;
const DAY = 24 * HOUR;
const now = Date.now();

const role = "coach";
const me = { uid: "me", name: "Alex Johnson" };

const SAMPLE_ANNOUNCEMENTS = [
  {
    id: "a1",
    title: "Practice moved to 7 PM",
    body: "Ice time shifted this week. Bring both jerseys.",
    pinned: true,
    authorName: "Coach Rivera",
    createdAt: new Date(now - 3 * HOUR),
  },
  {
    id: "a2",
    title: "Spring schedule posted",
    body: "Check the schedule tab for home and away dates.",
    pinned: false,
    authorName: "Coach Rivera",
    createdAt: new Date(now - 2 * DAY),
  },
];

const SAMPLE_ROSTER = [
  { id: "r1", uid: "u1", name: "Jordan Rivera", role: "coach", position: "Head Coach" },
  { id: "r2", uid: "me", name: "Alex Johnson", role: "player", number: 9, position: "Forward" },
  { id: "r3", uid: "u2", name: "Jamie Lee", role: "player", number: 4, position: "Defense" },
  { id: "r4", uid: null, name: "sam@sju.edu", role: "player" },
];

const TABS = [
  { id: "updates", label: "Updates" },
  { id: "schedule", label: "Schedule" },
  { id: "roster", label: "Roster" },
  { id: "about", label: "About" },
];

export default function TeamPage() {
  const { teamId } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();
  const [teamLoad, setTeamLoad] = useState({ teamId: null, team: null, error: "" });
  const [tab, setTab] = useState("updates");
  const [isFollowing, setIsFollowing] = useState(false);
  const [followers, setFollowers] = useState(0);
  const [followBusy, setFollowBusy] = useState(false);
  const [followError, setFollowError] = useState("");
  const [announcements, setAnnouncements] = useState(SAMPLE_ANNOUNCEMENTS);

  const loading = teamLoad.teamId !== teamId;
  const team = teamLoad.teamId === teamId ? teamLoad.team : null;
  const error = teamLoad.teamId === teamId ? teamLoad.error : "";

  useEffect(() => {
    let cancelled = false;

    Promise.all([getTeam(teamId), getFollowedTeamIds(user?.uid)])
      .then(([loadedTeam, followedTeamIds]) => {
        if (cancelled) return;
        if (!loadedTeam) {
          setTeamLoad({ teamId, team: null, error: "" });
          navigate("*", { replace: true });
          return;
        }
        setTeamLoad({ teamId, team: loadedTeam, error: "" });
        setFollowers(loadedTeam.followers ?? 0);
        setIsFollowing(followedTeamIds.includes(teamId));
      })
      .catch((err) => {
        console.error(err);
        if (!cancelled) setTeamLoad({ teamId, team: null, error: err.message });
      });

    return () => {
      cancelled = true;
    };
  }, [teamId, navigate, user?.uid]);

  const toggleFollow = async () => {
    if (!user?.uid || followBusy) return;

    setFollowBusy(true);
    setFollowError("");
    try {
      const result = await setTeamFollowing(user.uid, teamId, !isFollowing);
      setIsFollowing(result.isFollowing);
      setFollowers(result.followers);
    } catch (err) {
      console.error("Error updating team follow:", err);
      setFollowError(err.message || "Couldn't update your followed teams.");
    } finally {
      setFollowBusy(false);
    }
  };

  const handlePost = ({ title, body, pinned }) => {
    setAnnouncements((list) => [
      {
        id: `a${Date.now()}`,
        title: title.trim(),
        body: body.trim(),
        pinned,
        authorName: me.name,
        createdAt: new Date(),
      },
      ...list,
    ]);
  };

  const handleTogglePin = (id, pinned) => {
    setAnnouncements((list) => list.map((item) => (item.id === id ? { ...item, pinned } : item)));
  };

  if (loading) return <p className="p-6 text-muted">Loading…</p>;
  if (error) return <FormAlert>{error}</FormAlert>;
  if (!team) return null;

  return (
    <>
      <Link to="/Teams" className="mb-4 inline-flex items-center gap-1.5 text-sm font-medium text-muted hover:text-ink">
        <Icon name="arrowLeft" size={16} /> All teams
      </Link>

      <section className="relative overflow-hidden rounded-2xl bg-crimson-deep px-6 pb-6 pt-10 text-white sm:px-10 sm:pt-14">
        <img
          src={markWhite}
          alt=""
          aria-hidden="true"
          className="pointer-events-none absolute -right-6 -top-8 w-56 opacity-[0.06] sm:w-72"
        />
        <p className="relative text-sm font-medium text-white/70">
          {activityName(team.org_cat, team.org)}
          {team.org_cat === "club" ? " club" : ""}, Saint Joseph's University
        </p>
        <h1 className="relative mt-1 max-w-3xl font-serif text-[36px] leading-[1.1] font-semibold text-white sm:text-[52px]">
          {team.name}
        </h1>
        <div className="relative mt-6 flex flex-wrap items-center gap-x-6 gap-y-3">
          <p className="text-sm text-white/80">
            <span className="font-semibold tabular-nums text-white">{followers}</span>{" "}
            {followers === 1 ? "fan" : "fans"}
          </p>
          <button
            onClick={toggleFollow}
            aria-pressed={isFollowing}
            disabled={followBusy}
            className={cx(
              "ml-auto inline-flex h-10 items-center gap-2 rounded-lg px-4 text-sm font-semibold transition-colors disabled:opacity-60",
              isFollowing
                ? "border border-white/40 text-white hover:bg-white/10"
                : "bg-white text-crimson hover:bg-white/90",
            )}
          >
            <Icon name={isFollowing ? "check" : "star"} size={16} />
            {followBusy ? "Saving..." : isFollowing ? "Following" : "Follow team"}
          </button>
        </div>
        {followError && (
          <p role="alert" className="relative mt-3 text-sm text-red-100">
            {followError}
          </p>
        )}
      </section>

      <div role="tablist" aria-label="Team sections" className="mt-6 flex gap-1 overflow-x-auto border-b border-line">
        {TABS.map((item) => (
          <button
            key={item.id}
            role="tab"
            id={`tab-${item.id}`}
            aria-selected={tab === item.id}
            aria-controls={`panel-${item.id}`}
            onClick={() => setTab(item.id)}
            className={cx(
              "-mb-px whitespace-nowrap border-b-2 px-4 py-2.5 text-[15px] font-medium",
              tab === item.id ? "border-crimson text-ink" : "border-transparent text-muted hover:text-ink",
            )}
          >
            {item.label}
          </button>
        ))}
      </div>

      <div role="tabpanel" id={`panel-${tab}`} aria-labelledby={`tab-${tab}`} className="pt-6">
        {tab === "updates" && (
          <Updates
            announcements={announcements}
            canPost={role === "coach"}
            onPost={handlePost}
            onTogglePin={handleTogglePin}
          />
        )}
        {tab === "schedule" && <Schedule teamId={teamId} canManage={role === "coach"} />}
        {tab === "roster" && <Roster roster={SAMPLE_ROSTER} me={me} />}
        {tab === "about" && (
          <div className="max-w-prose">
            <h2 className="mb-2 text-xl font-semibold">About the team</h2>
            <p className="whitespace-pre-line text-ink/90">
              {team.description || "This team hasn't added a description yet."}
            </p>
          </div>
        )}
      </div>
    </>
  );
}

function Updates({ announcements, canPost, onPost, onTogglePin }) {
  const sorted = [...announcements].sort((a, b) => Number(b.pinned) - Number(a.pinned));

  return (
    <div className="flex max-w-3xl flex-col gap-4">
      {canPost && <Composer onPost={onPost} />}
      {sorted.length ? (
        sorted.map((item) => (
          <AnnouncementCard
            key={item.id}
            item={item}
            canPin={canPost}
            onTogglePin={() => onTogglePin(item.id, !item.pinned)}
          />
        ))
      ) : (
        <EmptyState icon="megaphone" title="No announcements yet">
          {canPost ? "Post the first update above. Followers will see it on their home page." : "Coach updates will show up here."}
        </EmptyState>
      )}
    </div>
  );
}

function Composer({ onPost }) {
  const [open, setOpen] = useState(false);
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [pinned, setPinned] = useState(false);
  const [error, setError] = useState("");

  const submit = (event) => {
    event.preventDefault();
    if (!title.trim() || !body.trim()) {
      setError("Add a title and a message before posting.");
      return;
    }
    setError("");
    onPost({ title, body, pinned });
    setTitle("");
    setBody("");
    setPinned(false);
    setOpen(false);
  };

  if (!open) {
    return (
      <button
        onClick={() => setOpen(true)}
        className="flex items-center gap-3 rounded-xl border border-line bg-surface px-4 py-3.5 text-left text-muted hover:border-crimson"
      >
        <Icon name="megaphone" className="text-crimson-ink" />
        Post an announcement to the team
      </button>
    );
  }

  return (
    <form onSubmit={submit} className="flex flex-col gap-4 rounded-xl border border-crimson/40 bg-surface p-5">
      <TextField label="Title" value={title} onChange={(event) => setTitle(event.target.value)} maxLength={120} autoFocus />
      <TextAreaField label="Message" value={body} onChange={(event) => setBody(event.target.value)} maxLength={2000} rows={4} />
      <label className="flex items-center gap-2.5 text-sm">
        <input
          type="checkbox"
          checked={pinned}
          onChange={(event) => setPinned(event.target.checked)}
          className="size-4 accent-[var(--crimson)]"
        />
        Pin to the top of the team feed
      </label>
      {error && <FormAlert>{error}</FormAlert>}
      <div className="flex justify-end gap-2">
        <Button variant="ghost" onClick={() => setOpen(false)}>
          Cancel
        </Button>
        <Button type="submit">Post announcement</Button>
      </div>
    </form>
  );
}

function Roster({ roster, me: currentUser }) {
  const navigate = useNavigate();
  if (!roster.length) {
    return (
      <EmptyState icon="teams" title="No roster yet">
        Players added by the coach will appear here.
      </EmptyState>
    );
  }

  const coaches = roster.filter((member) => member.role === "coach");
  const players = roster
    .filter((member) => member.role !== "coach")
    .sort((a, b) => Number(a.number ?? 999) - Number(b.number ?? 999));

  const message = () => navigate("/Messages");
  const group = (title, rows) =>
    rows.length ? (
      <section className="mb-8">
        <h2 className="mb-3 text-xl font-semibold">{title}</h2>
        <ul className="divide-y divide-line overflow-hidden rounded-xl border border-line bg-surface">
          {rows.map((member) => (
            <li key={member.id} className="flex items-center gap-4 px-4 py-3">
              <span className="w-8 text-center font-serif text-lg font-semibold tabular-nums text-crimson-ink">
                {member.number ?? ""}
              </span>
              <Avatar name={member.name} />
              <div className="min-w-0 flex-1">
                <p className="truncate font-medium">{member.name}</p>
                <p className="truncate text-sm text-muted">
                  {member.position ?? (member.role === "coach" ? "Coach" : "Player")}
                </p>
              </div>
              {member.uid && member.uid !== currentUser.uid && (
                <Button variant="secondary" size="sm" onClick={message}>
                  <Icon name="message" size={16} /> Message
                </Button>
              )}
            </li>
          ))}
        </ul>
      </section>
    ) : null;

  return (
    <div className="max-w-3xl">
      {group("Coaches", coaches)}
      {group("Players", players)}
    </div>
  );
}
