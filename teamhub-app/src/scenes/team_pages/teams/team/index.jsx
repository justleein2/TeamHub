
import { useEffect, useRef, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";

import markWhite from "../../../../assets/brand/sju-mark-white.png";

import Button from "../../../../components/ui/Button";
import {
  FormAlert,
  TextAreaField,
  TextField,
} from "../../../../components/ui/Field";
import Icon from "../../../../components/ui/Icon";
import { Avatar, EmptyState } from "../../../../components/ui/misc";
<<<<<<< Updated upstream
import { AnnouncementCard } from "../../../../components/team/TeamBits";
import { activityName } from "../../../../lib/activities";
import { cx } from "../../../../lib/format";
import { getTeam } from "../../../../firestore/Teams";
import Schedule from "../../../../components/team/Events";
import { useAuth } from "../../../../context/AuthContext";
import {
  getAnnouncements,
  postAnnouncement,
  setAnnouncementPinned,
  editAnnouncement,
  deleteAnnouncement
} from "../../../../firestore/Announcements";

const HOUR = 60 * 60 * 1000;
const DAY = 24 * HOUR;
const now = Date.now();

const SAMPLE_EVENTS = [
  {
    id: "e0",
    title: "Season opener",
    location: "Hawk Hill Rink",
    allDay: false,
    start: new Date(now - 7 * DAY).toISOString(),
    end: new Date(now - 7 * DAY + 2 * HOUR).toISOString(),
    recurring: false,
  },
  {
    id: "e1",
    title: "Home game vs. Villanova",
    location: "Hawk Hill Rink",
    allDay: false,
    start: new Date(now + 2 * DAY).toISOString(),
    end: new Date(now + 2 * DAY + 2 * HOUR).toISOString(),
    recurring: false,
  },
  {
    id: "e2",
    title: "Team practice",
    location: "Sweeney Field",
    allDay: false,
    start: new Date(now + 4 * DAY).toISOString(),
    end: new Date(now + 4 * DAY + 90 * 60 * 1000).toISOString(),
    recurring: true,
  },
];
=======
import Schedule from "../../../../components/team/Events";
import UserSearch from "../../../../components/search/UserSearch";

import { useAuth } from "../../../../context/AuthContext";

import { activityName } from "../../../../lib/activities";
import { cx, fullName } from "../../../../lib/format";

import { getTeam } from "../../../../firestore/Teams";
import { directConversationId } from "../../../../firestore/Messages";

import {
  getRoster,
  addRosterMember,
  updateRosterMember,
  removeRosterMember,
  roleLabel,
  CONTACT_ROLES,
  ROSTER_ROLES,
} from "../../../../firestore/Roster";

import {
  getPosts,
  createPost,
  editPost,
  deletePost,
  togglePostLike,
  setPostPinned,
} from "../../../../firestore/Posts";
>>>>>>> Stashed changes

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
  const { user, loading: authLoading } = useAuth();

  const [team, setTeam] = useState(null);
  const [tab, setTab] = useState("updates");
  const [isFollowing, setIsFollowing] = useState(false);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

<<<<<<< Updated upstream
  const [announcements, setAnnouncements] = useState([]);
  const [announcementsLoading, setAnnouncementsLoading] = useState(true);
  const [announcementsError, setAnnouncementsError] = useState("");
=======
  const [roster, setRoster] = useState([]);
  const [rosterLoading, setRosterLoading] = useState(true);
  const [rosterError, setRosterError] = useState("");

  const [posts, setPosts] = useState([]);
  const [postsLoading, setPostsLoading] = useState(true);
  const [postsError, setPostsError] = useState("");

>>>>>>> Stashed changes
  const [pinUpdatingId, setPinUpdatingId] = useState(null);
  const [likeUpdatingId, setLikeUpdatingId] = useState(null);
  const [postActionId, setPostActionId] = useState(null);

  const rosterRequestRef = useRef(0);

  // Load team information.
  useEffect(() => {
    let cancelled = false;

    async function loadTeam() {
      setLoading(true);
      setError("");

      try {
        const data = await getTeam(teamId);

        if (cancelled) return;

        if (!data) {
          navigate("/Teams", { replace: true });
          return;
        }

        setTeam(data);
      } catch (err) {
        console.error(err);

        if (!cancelled) {
          setError("Couldn't load this team. Please try again.");
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    }

    loadTeam();

    return () => {
      cancelled = true;
    };
  }, [teamId, navigate]);

  // Load and refresh the roster.
  const loadRoster = async () => {
    const requestId = ++rosterRequestRef.current;

    setRosterLoading(true);
    setRosterError("");

    try {
      const data = await getRoster(teamId);

      if (requestId === rosterRequestRef.current) {
        setRoster(data);
      }
    } catch (err) {
      console.error(err);

      if (requestId === rosterRequestRef.current) {
        setRosterError("Couldn't load the roster.");
      }
    } finally {
      if (requestId === rosterRequestRef.current) {
        setRosterLoading(false);
      }
    }
  };

  useEffect(() => {
    loadRoster();

    return () => {
      rosterRequestRef.current += 1;
    };
  }, [teamId]);

  // Load team posts.
  useEffect(() => {
    let cancelled = false;

    async function loadPosts() {
      setPostsLoading(true);
      setPostsError("");

      try {
        const data = await getPosts(teamId);

        if (!cancelled) {
          setPosts(data);
        }
      } catch (err) {
        console.error(err);

        if (!cancelled) {
          setPostsError("Couldn't load posts. Please try again.");
        }
      } finally {
        if (!cancelled) {
          setPostsLoading(false);
        }
      }
    }

    loadPosts();

    return () => {
      cancelled = true;
    };
  }, [teamId]);

  // Create a post.
  const handlePost = async ({ title, description, imageUrl }) => {
    await createPost(teamId, { title, description, imageUrl });
    const updatedPosts = await getPosts(teamId);
    setPosts(updatedPosts);
  };

  // Pin or unpin a post.
  const handleTogglePin = async (postId, pinned) => {
    if (pinUpdatingId !== null) return;

    setPinUpdatingId(postId);
    setPostsError("");

    try {
      await setPostPinned(teamId, postId, pinned);

      setPosts((current) =>
        current
          .map((post) =>
            post.id === postId
              ? { ...post, pinned }
              : post
          )
          .sort(
            (a, b) =>
              Number(Boolean(b.pinned)) -
                Number(Boolean(a.pinned)) ||
              (b.createdAt?.getTime() ?? 0) -
                (a.createdAt?.getTime() ?? 0)
          )
      );
    } catch (err) {
      console.error(err);

      if (err.message === "PIN_LIMIT_REACHED") {
        setPostsError(
          "A team can only have three pinned posts. Unpin another post first."
        );
      } else if (err.message === "NOT_AUTHORIZED_TO_PIN") {
        setPostsError("You don't have permission to pin posts.");
      } else {
        setPostsError(
          "Couldn't update the post's pin. Please try again."
        );
      }
    } finally {
      setPinUpdatingId(null);
    }
  };

  // Edit a post.
  const handleEditPost = async (postId, { title, description, imageUrl }) => {
    if (postActionId !== null) {
      throw new Error("Another post action is in progress.");
    }

    setPostActionId(postId);

    try {
      await editPost(teamId, postId, { title, description, imageUrl });

      setPosts((current) =>
        current.map((post) =>
          post.id === postId
            ? {
                ...post,
                title: title.trim(),
                description: description.trim(),
                imageUrl: imageUrl,
                editedAt: new Date(),
              }
            : post
        )
      );
    } catch (err) {
      console.error(err);
      throw err;
    } finally {
      setPostActionId(null);
    }
  };

  // Delete a post.
  const handleDeletePost = async (postId) => {
    if (postActionId !== null) return;

    setPostActionId(postId);
    setPostsError("");

    try {
      await deletePost(teamId, postId);

      setPosts((current) =>
        current.filter((post) => post.id !== postId)
      );
    } catch (err) {
      console.error(err);
      setPostsError("Couldn't delete the post. Please try again.");
    } finally {
      setPostActionId(null);
    }
  };

  // Like or unlike a post.
  const handleToggleLike = async (postId) => {
    if (likeUpdatingId !== null) return;

    setLikeUpdatingId(postId);
    setPostsError("");

    try {
      await togglePostLike(teamId, postId);

      const updatedPosts = await getPosts(teamId);
      setPosts(updatedPosts);
    } catch (err) {
      console.error(err);
      setPostsError("Couldn't update the Like. Please try again.");
    } finally {
      setLikeUpdatingId(null);
    }
  };

  // Local follow toggle.
  const toggleFollow = () => {
    setIsFollowing((current) => !current);
  };

  if (authLoading || loading) {
    return <p className="p-6 text-muted">Loading…</p>;
  }

  if (error) {
    return <FormAlert>{error}</FormAlert>;
  }

<<<<<<< Updated upstream
=======
  if (!team) return null;

  // Determine the current user's team permissions.
  const isAdmin = Boolean(
    user && team.admins?.includes(user.uid)
  );

  const myRosterEntry = roster.find(
    (member) => member.uid === user?.uid
  );

  const isCoach = myRosterEntry?.role === "coach";

  const canManageAllPosts = isAdmin || isCoach;

  const canPublish = Boolean(
    user &&
      (
        canManageAllPosts ||
        (
          myRosterEntry?.role === "player" &&
          myRosterEntry.canPostAnnouncements === true
        )
      )
  );

>>>>>>> Stashed changes
  return (
    <>
      <Link
        to="/Teams"
        className="mb-4 inline-flex items-center gap-1.5 text-sm font-medium text-muted hover:text-ink"
      >
        <Icon name="arrowLeft" size={16} />
        All teams
      </Link>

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
            type="button"
            onClick={toggleFollow}
            aria-pressed={isFollowing}
            className={cx(
              "ml-auto inline-flex h-10 items-center gap-2 rounded-lg px-4 text-sm font-semibold transition-colors disabled:opacity-60",
              isFollowing
                ? "border border-white/40 text-white hover:bg-white/10"
                : "bg-white text-crimson hover:bg-white/90"
            )}
          >
            <Icon
              name={isFollowing ? "check" : "star"}
              size={16}
            />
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
        {TABS.map((tb) => (
          <button
            key={tb.id}
            type="button"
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

      {/* Tab content */}
      <div
        role="tabpanel"
        id={`panel-${tab}`}
        aria-labelledby={`tab-${tab}`}
        className="pt-6"
      >
        {tab === "updates" && (
          <Updates
            posts={posts}
            postsLoading={postsLoading}
            postsError={postsError}
            likeUpdatingId={likeUpdatingId}
            pinUpdatingId={pinUpdatingId}
            postActionId={postActionId}
            canPublish={canPublish}
            canManageAllPosts={canManageAllPosts}
            currentUserId={user?.uid}
            onPost={handlePost}
            onEditPost={handleEditPost}
            onDeletePost={handleDeletePost}
            onToggleLike={handleToggleLike}
            onTogglePin={handleTogglePin}
          />
        )}

        {tab === "schedule" && (
          <Schedule
<<<<<<< Updated upstream
=======
            teamId={teamId}
            canManage={isAdmin}
          />
        )}

        {tab === "roster" && (
          <Roster
            roster={roster}
            loading={rosterLoading}
            error={rosterError}
            me={user}
            admins={team.admins ?? []}
>>>>>>> Stashed changes
            teamId={teamId}
            canManage={Boolean(team.admins?.includes(user?.uid))}
          />
        )}

<<<<<<< Updated upstream
        {tab === "roster" && (
          <Roster roster={SAMPLE_ROSTER} me={{ uid: user?.uid }} />
        )}

=======
>>>>>>> Stashed changes
        {tab === "about" && (
          <div className="max-w-prose">
            <h2 className="mb-2 text-xl font-semibold">
              About the team
            </h2>

            <p className="whitespace-pre-line text-ink/90">
              {team.description ||
                "This team hasn't added a description yet."}
            </p>
          </div>
        )}
      </div>
    </>
  );
}

// --------------------------------------------------
// TEAM UPDATES
// --------------------------------------------------

function Updates({
  posts,
  postsLoading,
  postsError,
  likeUpdatingId,
  pinUpdatingId,
  postActionId,
  canPublish,
  canManageAllPosts,
  currentUserId,
  onPost,
  onToggleLike,
  onTogglePin,
  onEditPost,
  onDeletePost,
}) {
  return (
    <div className="flex max-w-3xl flex-col gap-4">
      {postsError && (
        <FormAlert>{postsError}</FormAlert>
      )}

      {canPublish && (
        <Composer onPost={onPost} />
      )}

      {postsLoading ? (
        <p className="text-muted">Loading posts…</p>
      ) : posts.length > 0 ? (
        posts.map((post) => {
          const canManageOwnPost =
            canPublish && post.authorId === currentUserId;

          return (
            <PostCard
              key={post.id}
              item={post}
              currentUserId={currentUserId}
              likeUpdating={likeUpdatingId === post.id}
              pinUpdating={pinUpdatingId === post.id}
              actionsDisabled={postActionId !== null}
              canPin={canManageAllPosts}
              canEdit={
                canManageAllPosts || canManageOwnPost
              }
              canDelete={
                canManageAllPosts || canManageOwnPost
              }
              onToggleLike={() => onToggleLike(post.id)}
              onTogglePin={(pinned) =>
                onTogglePin(post.id, pinned)
              }
              onEdit={(fields) =>
                onEditPost(post.id, fields)
              }
              onDelete={() =>
                onDeletePost(post.id)
              }
            />
          );
        })
      ) : (
        <EmptyState
          icon="megaphone"
          title="No posts yet"
        >
          {canPublish
            ? "Share the first update with your team's followers."
            : "Posts from this team will appear here."}
        </EmptyState>
      )}
    </div>
  );
}

// --------------------------------------------------
// POST COMPOSER
// --------------------------------------------------

function Composer({ onPost }) {
  const [open, setOpen] = useState(false);
  const [title, setTitle] = useState("");
  const [imageUrl, setImageUrl] = useState("");
  const [description, setDescription] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const reset = () => {
    setTitle("");
    setImageUrl("");
    setDescription("");
    setError("");
  };

  const submit = async (e) => {
    e.preventDefault();

    if (!title.trim()) {
      setError("Add a title before publishing.");
      return;
    }

    if (!description.trim()) {
      setError("Add a description before publishing.");
      return;
    }

    setError("");
    setBusy(true);

    try {
      await onPost({ title, description, imageUrl });

      reset();
      setOpen(false);
    } catch (err) {
      console.error(err);

      setError(
        err.message === "NOT_AUTHORIZED_TO_POST"
          ? "You don't have permission to publish posts for this team."
          : "Couldn't create the post. Please try again."
      );
    } finally {
      setBusy(false);
    }
  };

  if (!open) {
    return (
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="flex items-center gap-3 rounded-xl border border-line bg-surface px-4 py-3.5 text-left text-muted hover:border-crimson"
      >
        <Icon
          name="megaphone"
          className="text-crimson-ink"
        />
        Create a team post
      </button>
    );
  }

  return (
    <form
      onSubmit={submit}
      className="flex flex-col gap-4 rounded-xl border border-crimson/40 bg-surface p-5"
    >
      <TextField
        label="Title"
        value={title}
        onChange={(e) => setTitle(e.target.value)}
        maxLength={120}
      />

      <p className="-mt-3 text-right text-xs text-muted">
        {title.length}/120
      </p>

      <TextAreaField
        label="Description"
        value={description}
        onChange={(e) => setDescription(e.target.value)}
        maxLength={2000}
        rows={4}
      />

      <TextField
        label="Image URL (optional)"
        value={imageUrl}
        onChange={(e) => setImageUrl(e.target.value)}
        placeholder="https://example.com/image.jpg"
      />

      <p className="-mt-3 text-right text-xs text-muted">
        {description.length}/2,000
      </p>

      {error && <FormAlert>{error}</FormAlert>}

      <div className="flex justify-end gap-2">
        <Button
          type="button"
          variant="ghost"
          onClick={() => {
            setOpen(false);
            reset();
          }}
          disabled={busy}
        >
          Cancel
        </Button>

        <Button type="submit" loading={busy}>
          Publish post
        </Button>
      </div>
    </form>
  );
}

<<<<<<< Updated upstream
function Roster({ roster, me: currentUser }) {
  const navigate = useNavigate();
  if (!roster.length)
    return (
      <EmptyState icon="teams" title="No roster yet">
        Players added by the coach will appear here.
      </EmptyState>
    );

  const coaches = roster.filter((r) => r.role === "coach");
  const players = roster.filter((r) => r.role !== "coach").sort((a, b) => Number(a.number ?? 999) - Number(b.number ?? 999));

  const message = () => {
    // TODO(backend): Find or create the conversation first, then open it:
    //   const id = await openDirectConversation(me, { uid: r.uid, name: r.name });
    //   navigate(`/Messages/${id}`);
    // (make this handler async and take the roster entry `r` as an argument).
    navigate("/Messages");
  };

  const group = (title, rows) =>
    rows.length ? (
      <section className="mb-8">
        <h2 className="mb-3 text-xl font-semibold">{title}</h2>
        <ul className="divide-y divide-line overflow-hidden rounded-xl border border-line bg-surface">
          {rows.map((r) => (
            <li key={r.id} className="flex items-center gap-4 px-4 py-3">
              <span className="w-8 text-center font-serif text-lg font-semibold tabular-nums text-crimson-ink">{r.number ?? ""}</span>
              <Avatar name={r.name} />
              <div className="min-w-0 flex-1">
                <p className="truncate font-medium">{r.name}</p>
                <p className="truncate text-sm text-muted">{r.position ?? (r.role === "coach" ? "Coach" : "Player")}</p>
=======
function PostCard({
  item,
  currentUserId,
  likeUpdating,
  pinUpdating,
  actionsDisabled,
  canPin,
  canEdit,
  canDelete,
  onToggleLike,
  onTogglePin,
  onEdit,
  onDelete,
}) {
  const [editing, setEditing] = useState(false);
  const [title, setTitle] = useState(item.title ?? "");
  const [description, setDescription] = useState(
    item.description ?? item.caption ?? ""
  );
  const [imageUrl, setImageUrl] = useState(item.imageUrl ?? "");

  const [editError, setEditError] = useState("");
  const [saving, setSaving] = useState(false);

  const postedAt = item.createdAt
    ? new Date(item.createdAt).toLocaleString()
    : "Just now";

  const startEditing = () => {
    setTitle(item.title ?? "");
    setDescription(item.description ?? item.caption ?? "");
    setImageUrl(item.imageUrl ?? "");
    setEditError("");
    setEditing(true);
  };

  const [confirmingDelete, setConfirmingDelete] = useState(false);
const deleteButtonRef = useRef(null);

useEffect(() => {
  if (!confirmingDelete) return;

  const timeout = window.setTimeout(() => {
    setConfirmingDelete(false);
  }, 3000);

  const handleOutsideClick = (event) => {
    if (!deleteButtonRef.current?.contains(event.target)) {
      setConfirmingDelete(false);
    }
  };

  document.addEventListener("pointerdown", handleOutsideClick);

  return () => {
    window.clearTimeout(timeout);
    document.removeEventListener("pointerdown", handleOutsideClick);
  };
}, [confirmingDelete]);

  const submitEdit = async (e) => {
    e.preventDefault();

    if (!title.trim()) {
      setEditError("A title is required.");
      return;
    }

    if (!description.trim()) {
      setEditError("A description is required.");
      return;
    }

    setSaving(true);
    setEditError("");

    try {
      await onEdit({ title, description, imageUrl });
      setEditing(false);
    } catch (err) {
      console.error(err);

      setEditError(
        err.message === "NOT_POST_AUTHOR"
          ? "You can only edit your own posts."
          : "Couldn't save the changes. Please try again."
      );
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!confirmingDelete) {
      setConfirmingDelete(true);
      return;
    }

    setConfirmingDelete(false);
    await onDelete();
  };

  return (
    <article
      className={cx(
        "min-w-0 overflow-hidden rounded-xl border bg-surface p-5",
        item.pinned
          ? "border-gold/60 shadow-[inset_4px_0_0_var(--gold)]"
          : "border-line"
      )}
    >
      <div className="mb-3 flex items-start justify-between gap-3">
        <div className="min-w-0 flex-1">
          {item.pinned && !canPin && (
            <span className="mb-2 inline-flex items-center gap-1 rounded-full bg-gold-soft px-2.5 py-1 text-xs font-semibold text-gold">
              <Icon name="pin" size={12} />
              Pinned
            </span>
          )}

          {editing ? (
            <form
              onSubmit={submitEdit}
              className="flex flex-col gap-3"
            >
              <TextField
                label="Title"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                maxLength={120}
              />

              <p className="-mt-2 text-right text-xs text-muted">
                {title.length}/120
              </p>

              <TextAreaField
                label="Description"
                value={description}
                onChange={(e) =>
                  setDescription(e.target.value)
                }
                maxLength={2000}
                rows={4}
              />

              <p className="-mt-2 text-right text-xs text-muted">
                {description.length}/2,000
              </p>

              <TextField
                label="Image URL (optional)"
                value={imageUrl}
                onChange={(e) => setImageUrl(e.target.value)}
                placeholder="https://example.com/image.jpg"
              />

              {editError && (
                <FormAlert>{editError}</FormAlert>
              )}

              <div className="flex justify-end gap-2">
                <Button
                  type="button"
                  variant="ghost"
                  onClick={() => setEditing(false)}
                  disabled={saving}
                >
                  Cancel
                </Button>

                <Button type="submit" loading={saving}>
                  Save changes
                </Button>
              </div>
            </form>
          ) : (
            <>
              <h3 className="font-sans text-[17px] font-semibold">
                {item.title || "Untitled post"}
              </h3>

              <p className="mt-2 whitespace-pre-line text-[15px] text-ink/90">
                {item.description || item.caption}
              </p>
            </>
          )}
        </div>

        <div>
          {item.imageUrl && (
            <img
              src={item.imageUrl}
              alt={item.title || "Team post image"}
              loading="lazy"
              className="mt-3 max-h-[420px] w-full rounded-lg bg-surface-sunk object-contain"
              onError={(e) => {
                e.currentTarget.style.display = "none";
              }}
            />
          )}
        </div>

        {!editing && item.imageUrl && (
          <div className="mt-4 min-w-0 max-w-full overflow-hidden">
            <img
              src={item.imageUrl}
              alt={item.title || "Team post image"}
              loading="lazy"
              className="block h-auto max-h-[420px] w-full max-w-full rounded-lg bg-surface-sunk object-contain"
              onError={(e) => {
                e.currentTarget.style.display = "none";
              }}
            />
          </div>
        )}

        {!editing && (
          <div className="flex shrink-0 flex-wrap justify-end gap-1">
            {canPin && (
              <button
                type="button"
                onClick={() =>
                  onTogglePin(!item.pinned)
                }
                disabled={pinUpdating || actionsDisabled}
                aria-pressed={Boolean(item.pinned)}
                className={cx(
                  "inline-flex items-center gap-0.5 rounded-full px-2 py-1.0 text-xs font-semibold transition-colors disabled:opacity-50",
                  item.pinned
                    ? "bg-gold-soft text-gold hover:bg-gold/20"
                    : "text-muted hover:bg-surface-sunk"
                )}
              >
                <Icon
                  name="pin"
                  size={14}
                  className={
                    item.pinned
                      ? "fill-current text-gold"
                      : "fill-none text-muted"
                  }
                />
                {pinUpdating
                  ? "Updating..."
                  : item.pinned
                    ? "Unpin"
                    : "Pin"}
              </button>
            )}

            {canEdit && (
              <button
                type="button"
                onClick={startEditing}
                disabled={actionsDisabled}
                className="rounded-full px-3 py-1.5 text-xs font-semibold text-muted hover:bg-surface-sunk hover:text-ink disabled:opacity-50"
              >
                Edit
              </button>
            )}

            {canDelete && (
              <button
                ref={deleteButtonRef}
                type="button"
                onClick={handleDelete}
                disabled={actionsDisabled}
                className={cx(
                  "rounded-full px-3 py-1.5 text-xs font-semibold transition-colors disabled:opacity-50",
                  confirmingDelete
                    ? "bg-red-50 text-red-700 hover:bg-red-100"
                    : "text-muted hover:bg-surface-sunk hover:text-red-700"
                )}
              >
                {confirmingDelete ? "Are you sure?" : "Delete"}
              </button>
            )}
          </div>
        )}
      </div>

      {!editing && (
        <div className="mt-4 flex items-center justify-between border-t border-line pt-3">
          <div className="text-xs text-muted">
            <span className="font-medium text-ink">
              {item.authorName || "Team member"}
            </span>

            {" · "}
            {postedAt}

            {item.editedAt && (
              <span className="ml-1 italic">
                · Edited
              </span>
            )}
          </div>

          <button
            type="button"
            onClick={onToggleLike}
            disabled={!currentUserId || likeUpdating}
            aria-label={
              item.likedByCurrentUser
                ? "Unlike post"
                : "Like post"
            }
            aria-pressed={Boolean(item.likedByCurrentUser)}
            className="inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-sm font-medium text-muted hover:bg-surface-sunk disabled:opacity-50"
          >
            <Icon
              name="heart"
              size={18}
              className={
                item.likedByCurrentUser
                  ? "fill-current text-red-600"
                  : "fill-none text-muted"
              }
            />

            <span>{item.likeCount ?? 0}</span>
          </button>
        </div>
      )}
    </article>
  );
}

const ROSTER_GROUPS = [
  { title: "Coaches", role: "coach" },
  { title: "Team Leaders", role: "leader" },
  { title: "Players", role: "player" },
  { title: "Members", role: "member" },
  { title: "Other", role: "other" },
];

const byNumberThenName = (a, b) =>
  (a.number ?? 999) - (b.number ?? 999) ||
  a.name.localeCompare(b.name);

const inputCls =
  "h-10 w-full rounded-lg border border-line bg-surface px-3 text-sm";

const rowBtn =
  "rounded-lg border border-line px-3 py-1.5 text-sm font-medium text-muted hover:border-crimson hover:text-crimson-ink";

function RosterForm({
  initial,
  existingUids = [],
  onSave,
  onCancel,
}) {
  const [uid, setUid] = useState(initial?.uid ?? null);
  const [username, setUsername] = useState(
    initial?.username ?? null
  );

  const [linkedLabel, setLinkedLabel] = useState(
    initial?.uid
      ? initial.username
        ? `@${initial.username}`
        : initial.email || "an account"
      : ""
  );

  const [name, setName] = useState(initial?.name ?? "");
  const [email, setEmail] = useState(initial?.email ?? "");
  const [role, setRole] = useState(
    initial?.role ?? "player"
  );

  const [customRole, setCustomRole] = useState(
    initial?.customRole ?? ""
  );

  const [position, setPosition] = useState(
    initial?.position ?? ""
  );

  const [number, setNumber] = useState(
    initial?.number != null
      ? String(initial.number)
      : ""
  );

  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const [canPostAnnouncements, setCanPostAnnouncements] =
    useState(initial?.canPostAnnouncements ?? false);


  const pickUser = (u) => {
    const displayName = fullName(u) || u.id;

    if (existingUids.includes(u.uid)) {
      setError(
        `${displayName} is already on the roster.`
      );
      return;
    }

    setUid(u.uid);
    setUsername(u.id);
    setLinkedLabel(`@${u.id}`);
    setName(displayName);
    setEmail(u.email ?? "");
    setError("");
  };


  const unlink = () => {
    setUid(null);
    setUsername(null);
    setLinkedLabel("");
    setName("");
    setEmail("");
  };

  const submit = async (e) => {
    e.preventDefault();

    if (!name.trim()) {
      setError("Add a name.");
      return;
    }

    if (role === "other" && !customRole.trim()) {
      setError("Enter a role name.");
      return;
    }

    setBusy(true);
    setError("");

    try {
      await onSave({
        uid,
        username,
        name,
        email,
        role,
        customRole,
        position,
        number,
        canPostAnnouncements,
      });

      onCancel();
    } catch (err) {
      console.error(err);

      setError(
        err.message || "Couldn't save. Please try again."
      );

      setBusy(false);
    }
  };

  return (
    <form
      onSubmit={submit}
      className="mb-6 flex flex-col gap-4 rounded-xl border border-crimson/40 bg-surface p-5"
    >
      <h3 className="text-base font-semibold">
        {initial ? "Edit member" : "Add to roster"}
      </h3>

      {uid ? (
        <div className="flex items-center justify-between gap-3 rounded-lg border border-line bg-surface-sunk px-3 py-2 text-sm">
          <span className="font-medium">
            {linkedLabel}
          </span>

          <button
            type="button"
            onClick={unlink}
            className="text-muted hover:text-crimson-ink"
          >
            Remove
          </button>
        </div>
      ) : (
        <div className="flex flex-col gap-1.5">
          <label
            htmlFor="roster-search"
            className="text-sm font-medium"
          >
            Quick add{" "}
            <span className="font-normal text-muted">
              (search TeamHub users)
            </span>
          </label>

          <UserSearch
            id="roster-search"
            autoFocus={!initial}
            onSelect={pickUser}
          />

          <p className="text-xs text-muted">
            Or fill in the details below for someone who isn't on TeamHub yet.
          </p>
        </div>
      )}

      <TextField
        label="Name"
        value={name}
        onChange={(e) => setName(e.target.value)}
        maxLength={80}
      />

      <TextField
        label="Email (optional)"
        type="email"
        value={email}
        onChange={(e) => setEmail(e.target.value)}
        maxLength={120}
      />

      <div className="grid gap-4 sm:grid-cols-2">
        <label className="flex flex-col gap-1.5 text-sm font-medium">
          Role

          <select
            value={role}
            onChange={(e) => setRole(e.target.value)}
            className={inputCls}
          >
            {ROSTER_ROLES.map((r) => (
              <option key={r.value} value={r.value}>
                {r.label}
              </option>
            ))}
          </select>
        </label>

        {role === "other" && (
          <TextField
            label="Role name"
            value={customRole}
            onChange={(e) =>
              setCustomRole(e.target.value)
            }
            maxLength={40}
          />
        )}
      </div>

      {role === "player" && (
        <label className="flex items-center gap-2 text-sm">
          <input
            type="checkbox"
            checked={canPostAnnouncements}
            onChange={(e) =>
              setCanPostAnnouncements(e.target.checked)
            }
            className="accent-crimson"
          />

          Can publish team posts
        </label>
      )}

      <div className="grid gap-4 sm:grid-cols-2">
        <TextField
          label="Position (optional)"
          value={position}
          onChange={(e) => setPosition(e.target.value)}
          maxLength={40}
        />

        <TextField
          label="Number (optional)"
          type="number"
          min={0}
          inputMode="numeric"
          value={number}
          onChange={(e) => setNumber(e.target.value)}
        />
      </div>

      {error && <FormAlert>{error}</FormAlert>}

      <div className="flex justify-end gap-2">
        <Button
          type="button"
          variant="ghost"
          onClick={onCancel}
          disabled={busy}
        >
          Cancel
        </Button>

        <Button type="submit" loading={busy}>
          {initial ? "Save changes" : "Add to roster"}
        </Button>
      </div>
    </form>
  );
}

// --------------------------------------------------
// ROSTER DISPLAY
// --------------------------------------------------

function Roster({
  roster,
  loading,
  error,
  me: currentUser,
  admins,
  teamId,
  canManage = false,
  onChange,
}) {
  const navigate = useNavigate();

  const [form, setForm] = useState(null);
  const [actionError, setActionError] = useState("");

  if (loading) {
    return <p className="text-muted">Loading roster…</p>;
  }

  if (error) {
    return <FormAlert>{error}</FormAlert>;
  }

  // Add a roster member.
  const addMember = async (data) => {
    await addRosterMember(teamId, data);
    await onChange();
  };

  // Update a roster member.
  const updateMember = async (id, data) => {
    await updateRosterMember(teamId, id, data);
    await onChange();
  };

  // Remove a roster member.
  const removeMember = async (member) => {
    if (
      !window.confirm(
        `Remove ${member.name} from the roster?`
      )
    ) {
      return;
    }

    setActionError("");

    try {
      await removeRosterMember(teamId, member.id);
      await onChange();
    } catch (err) {
      console.error(err);
      setActionError("Couldn't remove them. Please try again.");
    }
  };

  // Open a direct conversation.
  const message = (member) => {
    if (!currentUser) {
      navigate("/Login");
      return;
    }

    const id = directConversationId(
      currentUser.uid,
      member.uid
    );

    navigate(`/Messages/${id}`, {
      state: {
        draftWith: {
          uid: member.uid,
          name: member.name,
        },
      },
    });
  };

  const canMessage = (member) =>
    CONTACT_ROLES.includes(member.role) &&
    member.uid &&
    member.uid !== currentUser?.uid;

  // Render a group of roster members.
  const renderGroup = ({ title, role }) => {
    const rows = roster
      .filter((member) => member.role === role)
      .sort(byNumberThenName);

    if (!rows.length) return null;

    return (
      <section key={role} className="mb-8">
        <h2 className="mb-3 text-xl font-semibold">
          {title}
        </h2>

        <ul className="divide-y divide-line overflow-hidden rounded-xl border border-line bg-surface">
          {rows.map((member) => (
            <li
              key={member.id}
              className="flex flex-wrap items-center gap-4 px-4 py-3"
            >
              <span className="w-8 text-center font-serif text-lg font-semibold tabular-nums text-crimson-ink">
                {member.number ?? ""}
              </span>

              <Avatar name={member.name} />

              <div className="min-w-0 flex-1">
                <p className="truncate font-medium">
                  {member.name}

                  {member.uid &&
                    admins.includes(member.uid) && (
                      <span className="ml-2 rounded-full border border-line px-2 py-0.5 text-xs text-muted">
                        Admin
                      </span>
                    )}
                </p>

                <p className="truncate text-sm text-muted">
                  {[
                    roleLabel(member),
                    member.position,
                  ]
                    .filter(Boolean)
                    .join(" · ")}
                </p>
              </div>

              <div className="flex shrink-0 gap-2">
                {canMessage(member) && (
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={() => message(member)}
                  >
                    <Icon name="message" size={16} />
                    Message
                  </Button>
                )}

                {canManage && (
                  <>
                    <button
                      type="button"
                      onClick={() =>
                        setForm({ member })
                      }
                      aria-label={`Edit ${member.name}`}
                      className={rowBtn}
                    >
                      Edit
                    </button>

                    <button
                      type="button"
                      onClick={() =>
                        removeMember(member)
                      }
                      aria-label={`Remove ${member.name}`}
                      className={rowBtn}
                    >
                      Remove
                    </button>
                  </>
                )}
>>>>>>> Stashed changes
              </div>
              {r.uid && r.uid !== currentUser.uid && (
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
<<<<<<< Updated upstream
      {group("Coaches", coaches)}
      {group("Players", players)}
=======
      {canManage && !form && (
        <div className="mb-4 flex justify-end">
          <Button onClick={() => setForm({})}>
            <Icon name="teams" size={16} />
            Add to roster
          </Button>
        </div>
      )}

      {form && (
        <RosterForm
          key={form.member?.id ?? "new"}
          initial={form.member}
          existingUids={roster
            .filter(
              (member) =>
                member.uid &&
                member.id !== form.member?.id
            )
            .map((member) => member.uid)}
          onSave={
            form.member
              ? (data) =>
                  updateMember(form.member.id, data)
              : addMember
          }
          onCancel={() => setForm(null)}
        />
      )}

      {actionError && (
        <div className="mb-4">
          <FormAlert>{actionError}</FormAlert>
        </div>
      )}

      {roster.length === 0 ? (
        <EmptyState
          icon="teams"
          title="No roster yet"
        >
          {canManage
            ? "Add your coaches and players to get started."
            : "Players added by the coach will appear here."}
        </EmptyState>
      ) : (
        ROSTER_GROUPS.map(renderGroup)
      )}
>>>>>>> Stashed changes
    </div>
  );
}
