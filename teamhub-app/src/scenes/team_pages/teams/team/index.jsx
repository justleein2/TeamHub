import { useCallback, useEffect, useState } from "react";
import { Link, useLocation, useNavigate, useParams } from "react-router-dom";
import markWhite from "../../../../assets/brand/sju-mark-white.png";
import { FormAlert } from "../../../../components/ui/Field";
import Icon from "../../../../components/ui/Icon";
import Schedule from "../../../../components/team/Events";
import TeamPosts from "../../../../components/team/TeamPosts";
import Roster from "../../../../components/team/Roster";
import TeamChat from "../../../../components/team/TeamChat";
import { TeamCrest } from "../../../../components/team/TeamBits";
import { activityName } from "../../../../lib/activities";
import { cx } from "../../../../lib/format";
import { useAuth } from "../../../../context/AuthContext";
import {
  canPostOnTeam,
  getFollowedTeamIds,
  getTeam,
  isApproved,
  setTeamFollowing,
} from "../../../../firestore/Teams";
import { syncTeamChat } from "../../../../firestore/Messages";
import { getRoster } from "../../../../firestore/Roster";
import NotFound from "../../../not_found";

const TABS = [
  { id: "updates", label: "Updates" },
  { id: "schedule", label: "Schedule" },
  { id: "roster", label: "Roster" },
  { id: "chat", label: "Chat" },
  { id: "about", label: "About" },
];
const EMPTY_ROSTER = [];

export default function TeamPage() {
  const { teamId } = useParams();
  const navigate = useNavigate();
  const { user, displayName, isSiteAdmin, loading: authLoading } = useAuth();
  const location = useLocation();

  const [teamResult, setTeamResult] = useState({ teamId: null, team: null, error: "" });
  const [followResult, setFollowResult] = useState({
    teamId: null,
    isFollowing: false,
    followers: 0,
    error: "",
  });
  const [rosterResult, setRosterResult] = useState({ teamId: null, roster: [], error: "" });
  const [tab, setTab] = useState("updates");
  const [followBusy, setFollowBusy] = useState(false);
  
  const team = teamResult.teamId === teamId ? teamResult.team : null;
  const loading = authLoading || teamResult.teamId !== teamId;
  const error = teamResult.teamId === teamId ? teamResult.error : "";
  const followLoading = followResult.teamId !== teamId;
  const isFollowing = followResult.teamId === teamId && followResult.isFollowing;
  const followers = followResult.teamId === teamId ? followResult.followers : team?.followers ?? 0;
  const followError = followResult.teamId === teamId ? followResult.error : "";
  const rosterLoading = rosterResult.teamId !== teamId;
  const roster = rosterResult.teamId === teamId ? rosterResult.roster : EMPTY_ROSTER;
  const rosterError = rosterResult.teamId === teamId ? rosterResult.error : "";
  const justSubmitted = Boolean(location.state?.justSubmitted);


  const loadRoster = useCallback(async () => {
    try {
      const loadedRoster = await getRoster(teamId);
      setRosterResult({ teamId, roster: loadedRoster, error: "" });
    } catch (err) {
      console.error("Couldn't load team roster:", err);
      setRosterResult({ teamId, roster: [], error: "Couldn't load the roster." });
    }
  }, [teamId]);

  useEffect(() => {
    let cancelled = false;
    getRoster(teamId)
      .then((loadedRoster) => {
        if (!cancelled) setRosterResult({ teamId, roster: loadedRoster, error: "" });
      })
      .catch((err) => {
        console.error("Couldn't load team roster:", err);
        if (!cancelled) setRosterResult({ teamId, roster: [], error: "Couldn't load the roster." });
      });

    return () => {
      cancelled = true;
    };
  }, [teamId]);

  useEffect(() => {
    if (!user?.uid) return undefined;
    let cancelled = false;

    Promise.all([getTeam(teamId), getFollowedTeamIds(user.uid)])
      .then(([loadedTeam, followedTeamIds]) => {
        if (cancelled) return;
        if (!loadedTeam) {
          setTeamResult({ teamId, team: null, error: "" });
          setFollowResult({ teamId, isFollowing: false, followers: 0, error: "" });
          navigate("*", { replace: true });
          return;
        }

        const rawFollowers = Number(loadedTeam.followers);
        setTeamResult({ teamId, team: loadedTeam, error: "" });
        setFollowResult({
          teamId,
          isFollowing: followedTeamIds.includes(teamId),
          followers: Number.isFinite(rawFollowers) ? rawFollowers : 0,
          error: "",
        });
      })
      .catch((err) => {
        console.error("Couldn't load team:", err);
        if (!cancelled) {
          setTeamResult({ teamId, team: null, error: err.message || "Couldn't load this team." });
          setFollowResult({ teamId, isFollowing: false, followers: 0, error: "Couldn't load your follow status." });
        }
      });

    return () => {
      cancelled = true;
    };
  }, [teamId, navigate, user?.uid]);

  const toggleFollow = async () => {
    if (!user?.uid || followBusy || followLoading) return;

    setFollowBusy(true);
    setFollowResult((current) => ({ ...current, error: "" }));
    try {
      const result = await setTeamFollowing(user.uid, teamId, !isFollowing);
      setFollowResult({
        teamId,
        isFollowing: result.isFollowing,
        followers: result.followers,
        error: "",
      });
    } catch (err) {
      console.error("Couldn't update team follow status:", err);
      setFollowResult((current) => ({
        ...current,
        error: err.message || "Couldn't update your followed teams.",
      }));
    } finally {
      setFollowBusy(false);
    }
  };

  const myUid = user?.uid;
  const iAmAdmin = Boolean(myUid && team?.admins?.includes(myUid));
  const isCoach = Boolean(
    myUid && roster.some((member) => member.uid === myUid && member.role === "coach"),
  );

  // Team admins, coaches and site admins/moderators can manage the team.
  const canManageTeam = Boolean(isSiteAdmin || iAmAdmin || isCoach);

  useEffect(() => {
    if (!team || !isApproved(team) || rosterLoading || rosterError || !iAmAdmin) return;
    syncTeamChat(team, roster, { [myUid]: displayName }).catch((err) =>
      console.error("Couldn't sync team chat:", err),
    );
  }, [team, roster, rosterLoading, rosterError, iAmAdmin, myUid, displayName]);

  const handleRosterChange = async () => {
    await loadRoster();
    const updatedTeam = await getTeam(teamId);
    if (updatedTeam) setTeamResult({ teamId, team: updatedTeam, error: "" });
  };

  if (loading) return <p className="p-6 text-muted">Loading…</p>;
  if (error) return <FormAlert>{error}</FormAlert>;
  if (!team) return null;

  const isAdmin = Boolean(user && team.admins?.includes(user.uid));
  if (!isApproved(team) && !isAdmin && !isSiteAdmin) return <NotFound />;

  const canPublish = canManageTeam || canPostOnTeam(team, user?.uid);
  const canManageAllPosts = canManageTeam;
  const isMember = isAdmin || roster.some((member) => member.uid && member.uid === user?.uid);
  const visibleTabs = TABS.filter((item) => item.id !== "chat" || (isMember && isApproved(team)));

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

      <section className="relative overflow-hidden rounded-2xl bg-crimson-deep px-6 pb-6 pt-10 text-white sm:px-10 sm:pt-14">
        <img
          src={markWhite}
          alt=""
          aria-hidden="true"
          className="pointer-events-none absolute -right-6 -top-8 w-56 opacity-[0.06] sm:w-72"
        />
        <TeamCrest name={team.name} url={team.photoUrl} size={72} className="relative mb-4 ring-4 ring-white/20" />
        <p className="relative text-sm font-medium text-white/70">
          {activityName(team.org_cat, team.org)}
          {team.org_cat === "club" ? " club" : ""}, Saint Joseph's University
        </p>
        <h1 className="relative mt-1 max-w-3xl font-serif text-[36px] leading-[1.1] font-semibold text-white sm:text-[52px]">
          {team.name}
        </h1>
        {canManageTeam && (
          <div className="relative mt-4 flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => navigate(`/teams/${teamId}/edit`)}            
              className="inline-flex h-9 items-center gap-2 rounded-lg border border-white/40 px-3 text-sm font-semibold text-white transition-colors hover:bg-white/10 disabled:opacity-60"
            >
              <Icon name="pencil" size={15} />
              Edit team
            </button>
          </div>
        )}
        <div className="relative mt-6 flex flex-wrap items-center gap-x-6 gap-y-3">
          <p className="text-sm text-white/80">
            <span className="font-semibold tabular-nums text-white">{followers}</span>{" "}
            {followers === 1 ? "fan" : "fans"}
          </p>
          <button
            onClick={toggleFollow}
            aria-pressed={isFollowing}
            disabled={followBusy || followLoading}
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

      <div
        role="tablist"
        aria-label="Team sections"
        className="mt-6 flex gap-1 border-b border-line"
      >
        {visibleTabs.map((item) => (
          <button
            key={item.id}
            role="tab"
            id={`tab-${item.id}`}
            aria-selected={tab === item.id}
            aria-controls={`panel-${item.id}`}
            onClick={() => setTab(item.id)}
            className={cx(
              "-mb-px flex-1 whitespace-nowrap border-b-2 px-2 py-2.5 text-sm font-medium sm:flex-none sm:px-4 sm:text-[15px]",
              tab === item.id
                ? "border-crimson text-ink"
                : "border-transparent text-muted hover:text-ink",
            )}
          >
            {item.label}
          </button>
        ))}
      </div>

      <div
        role="tabpanel"
        id={`panel-${tab}`}
        aria-labelledby={`tab-${tab}`}
        className="mx-auto max-w-5xl pt-6"
      >
        {tab === "updates" && (
        <TeamPosts
          teamId={teamId}
          canPublish={canPublish}
          canManageAllPosts={canManageAllPosts}
          currentUserId={user?.uid}
          isMember={isMember}
        />
        )}
        {tab === "schedule" && <Schedule teamId={teamId} canManage={canManageTeam} isMember={isMember} />}
        {tab === "roster" && (
          <Roster
            title="Roster"
            subtitle={`${roster.length} ${roster.length === 1 ? "Member" : "Members"}`}
            roster={roster}
            loading={rosterLoading}
            error={rosterError}
            me={user}
            posters={team.posters ?? []}
            admins={team.admins ?? []}
            teamId={teamId}
            canManage={canManageTeam}
            onChange={handleRosterChange}
          />
        )}
        {tab === "chat" && isMember && (
          <TeamChat
            teamId={teamId}
            teamName={team.name}
            teamPhotoUrl={team.photoUrl}
            me={{ uid: user.uid, name: displayName }}
          />
        )}
        {tab === "about" && (
          <div>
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
