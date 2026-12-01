import { useEffect, useState } from "react";
import { Link, useLocation, useNavigate, useParams } from "react-router-dom";
import markWhite from "../../../../assets/brand/sju-mark-white.png";
import { FormAlert } from "../../../../components/ui/Field";
import Icon from "../../../../components/ui/Icon";
import Schedule from "../../../../components/team/Events";
import Updates from "../../../../components/team/Updates";
import Roster from "../../../../components/team/Roster";
import TeamChat from "../../../../components/team/TeamChat";
import { activityName } from "../../../../lib/activities";
import { cx } from "../../../../lib/format";
import { useAuth } from "../../../../context/AuthContext";
import { getTeam, canPostOnTeam, isApproved } from "../../../../firestore/Teams";
import { syncTeamChat } from "../../../../firestore/Messages";
import { getRoster } from "../../../../firestore/Roster";
import {
  getAnnouncements,
  postAnnouncement,
  setAnnouncementPinned,
  editAnnouncement,
  deleteAnnouncement,
} from "../../../../firestore/Announcements";

const TABS = [
  { id: "updates", label: "Updates" },
  { id: "schedule", label: "Schedule" },
  { id: "roster", label: "Roster" },
  { id: "chat", label: "Chat" },
  { id: "about", label: "About" },
];

export default function TeamPage() {
  const { teamId } = useParams();
  const navigate = useNavigate();
  const { user, displayName, loading: authLoading } = useAuth();

  const [team, setTeam] = useState(null);
  const [tab, setTab] = useState("updates");
  const [isFollowing, setIsFollowing] = useState(false);
  const [followers, setFollowers] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [roster, setRoster] = useState([]);
  const [rosterLoading, setRosterLoading] = useState(true);
  const [rosterError, setRosterError] = useState("");

  const location = useLocation();
  const justSubmitted = Boolean(location.state?.justSubmitted);

  const loadRoster = async () => {
    setRosterLoading(true);
    setRosterError("");
    try {
      setRoster(await getRoster(teamId));
    } catch (err) {
      console.error(err);
      setRosterError("Couldn't load the roster.");
    } finally {
      setRosterLoading(false);
    }
  };

  useEffect(() => {
    loadRoster();
  }, [teamId]);


  const [announcements, setAnnouncements] = useState([]);
  const [announcementsLoading, setAnnouncementsLoading] = useState(true);
  const [announcementsError, setAnnouncementsError] = useState("");
  const [pinUpdatingId, setPinUpdatingId] = useState(null);
  const [announcementActionId, setAnnouncementActionId] = useState(null);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);

    getTeam(teamId)
      .then((t) => {
        if (cancelled) return;
        if (!t) {
          navigate("*", { replace: true });
          return;
        }
        setTeam(t);
        setFollowers(t.followers ?? 0);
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
  }, [teamId, navigate]);
  
  useEffect(() => {
    let cancelled = false;
    setAnnouncementsLoading(true);
    setAnnouncementsError("");

    getAnnouncements(teamId)
      .then((list) => {
        if (!cancelled) setAnnouncements(list);
      })
      .catch((err) => {
        console.error(err);
        if (!cancelled) setAnnouncementsError("Couldn't load announcements. Please try again.");
      })
      .finally(() => {
        if (!cancelled) setAnnouncementsLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [teamId]);


  const handlePost = async ({ title, body }) => {
    await postAnnouncement(teamId, { title, body });
    const updated = await getAnnouncements(teamId);
    setAnnouncements(updated);
  };


const handleTogglePin = async (announcementId, pinned) => {
  // Prevent another pin operation while one is already running.
  if (pinUpdatingId !== null) return;

  setPinUpdatingId(announcementId);
  setAnnouncementsError("");

  try {
    await setAnnouncementPinned(teamId, announcementId, pinned);

    // Update the local list instead of downloading every announcement again.
    setAnnouncements((current) =>
      current
        .map((item) =>
          item.id === announcementId ? { ...item, pinned } : item
        )
        .sort(
          (a, b) =>
            Number(b.pinned) - Number(a.pinned) ||
            b.createdAt - a.createdAt
        )
    );
  } catch (err) {
    console.error(err);

    if (err.message === "PIN_LIMIT_REACHED") {
      setAnnouncementsError(
        "A team can only have three pinned announcements. Unpin another announcement first."
      );
    } else {
      setAnnouncementsError(
        "Couldn't update the announcement. Please try again."
      );
    }
  } finally {
    setPinUpdatingId(null);
  }
};


const handleEditAnnouncement = async (announcementId, fields) => {
  if (announcementActionId !== null) {
    throw new Error("Another announcement action is in progress.");
  }

  setAnnouncementActionId(announcementId);
  setAnnouncementsError("");

  try {
    await editAnnouncement(teamId, announcementId, fields);

    setAnnouncements((current) =>
      current.map((item) =>
        item.id === announcementId
          ? { ...item, title: fields.title.trim(), body: fields.body.trim() }
          : item
      )
    );
  } catch (err) {
    console.error(err);
    setAnnouncementsError("Couldn't edit the announcement. Please try again.");
    throw err;
  } finally {
    setAnnouncementActionId(null);
  }
};

const handleDeleteAnnouncement = async (announcementId) => {
  try {
    await deleteAnnouncement(teamId, announcementId);

    setAnnouncements((current) =>
      current.filter((item) => item.id !== announcementId)
    );
  } catch (err) {
    console.error(err);
    setAnnouncementsError(
      err.message === "NOT_ANNOUNCEMENT_AUTHOR"
        ? "You can only delete your own announcements."
        : "Couldn't delete the announcement. Please try again."
    );
  } finally {
    setAnnouncementActionId(null);
  }
};

  const toggleFollow = () => {
    setFollowers((n) => Math.max(0, n + (isFollowing ? -1 : 1)));
    setIsFollowing((f) => !f);
  };

  // Keep the team chat's members in sync with admins + roster (admins only).
  const myUid = user?.uid;
  const iAmAdmin = Boolean(myUid && team?.admins?.includes(myUid));

  useEffect(() => {
    if (!team || !isApproved(team) || rosterLoading || rosterError || !iAmAdmin) return;
    syncTeamChat(team, roster, { [myUid]: displayName }).catch((err) =>
      console.error("Couldn't sync team chat:", err)
    );
  }, [team, roster, rosterLoading, rosterError, iAmAdmin, myUid, displayName]);

  if (authLoading || loading) { 
    return <p className="p-6 text-muted">Loading…</p>;
  }

  if (error) return <FormAlert>{error}</FormAlert>;
  if (!team) return null; // redirect in progress

  const isAdmin = Boolean(user && team?.admins?.includes(user.uid));

  // Block User from getting to pending team
  if (!isApproved(team) && !isAdmin) return <NotFound />;

  const isMember = isAdmin || roster.some((r) => r.uid && r.uid === user?.uid);
  const visibleTabs = TABS.filter((t) => t.id !== "chat" || (isMember && isApproved(team)));

  return (
    <>
      <Link
        to="/Teams"
        className="mb-4 inline-flex items-center gap-1.5 text-sm font-medium text-muted hover:text-ink"
      >
        <Icon name="arrowLeft" size={16} /> All teams
      </Link>

      {!isApproved(team) && (
        <div className="mb-4">
          <FormAlert tone="success">
            {justSubmitted
              ? "Team is submitted and pending approval."
              : "Your team is waiting for approval. Only you and other team admins can see it until then."}
          </FormAlert>
        </div>
      )}

      {/* Team banner */}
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
            <span className="font-semibold tabular-nums text-white">
              {team.followers ?? 0}
            </span>{" "}
            {team.followers === 1 ? "fan" : "fans"}
          </p>

          <button
            onClick={toggleFollow}
            aria-pressed={isFollowing}
            className={cx(
              "ml-auto inline-flex h-10 items-center gap-2 rounded-lg px-4 text-sm font-semibold transition-colors disabled:opacity-60",
              isFollowing
                ? "border border-white/40 text-white hover:bg-white/10"
                : "bg-white text-crimson hover:bg-white/90"
            )}
          >
            <Icon name={isFollowing ? "check" : "star"} size={16} />
            {isFollowing ? "Following" : "Follow team"}
          </button>
        </div>
      </section>

      {/* Tabs */}
      <div
        role="tablist"
        aria-label="Team sections"
        className="mt-6 flex gap-1 overflow-x-auto border-b border-line"
      >
        {visibleTabs.map((tb) => (
          <button
            key={tb.id}
            role="tab"
            id={`tab-${tb.id}`}
            aria-selected={tab === tb.id}
            aria-controls={`panel-${tb.id}`}
            onClick={() => setTab(tb.id)}
            className={cx(
              "-mb-px whitespace-nowrap border-b-2 px-4 py-2.5 text-[15px] font-medium",
              tab === tb.id
                ? "border-crimson text-ink"
                : "border-transparent text-muted hover:text-ink"
            )}
          >
            {tb.label}
          </button>
        ))}
      </div>

      <div
        role="tabpanel"
        id={`panel-${tab}`}
        aria-labelledby={`tab-${tab}`}
        className="pt-6"
      >
        {tab === "updates" && (
          <Updates
            announcements={announcements}
            announcementsLoading={announcementsLoading}
            announcementsError={announcementsError}
            pinUpdatingId={pinUpdatingId}
            announcementActionId={announcementActionId}
            canPost={canPostOnTeam(team, user?.uid)}
            currentUserId={user?.uid}
            onPost={handlePost}
            onTogglePin={handleTogglePin}
            onEdit={handleEditAnnouncement}
            onDelete={handleDeleteAnnouncement}
          />
        )}
        {tab === "schedule" && <Schedule teamId={teamId} canManage={Boolean(user && team.admins?.includes(user.uid))} />}
        {tab === "roster" && (
          <Roster
            roster={roster}
            loading={rosterLoading}
            error={rosterError}
            me={user}
            posters={team.posters ?? []}
            onChange={async () => { await loadRoster(); setTeam(await getTeam(teamId)); }}
            admins={team.admins ?? []}
            teamId={teamId}
            canManage={isAdmin}
            onChange={loadRoster}
          />
        )}
        {tab === "chat" && isMember && (
          <TeamChat
            teamId={teamId}
            teamName={team.name}
            me={{ uid: user.uid, name: displayName }}
          />
        )}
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