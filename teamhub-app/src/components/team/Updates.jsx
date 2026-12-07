import { useEffect, useRef, useState } from "react";
import Button from "../ui/Button";
import { FormAlert, TextAreaField, TextField } from "../ui/Field";
import Icon from "../ui/Icon";
import { EmptyState } from "../ui/misc";
import { cx } from "../../lib/format";
import { toDirectImageUrl } from "../../lib/images";

export default function Updates({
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
    <div className="flex flex-col gap-4">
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
  const [teamOnly, setTeamOnly] = useState(false);

  const reset = () => {
    setTitle("");
    setImageUrl("");
    setDescription("");
    setError("");
    setTeamOnly(false);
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
      await onPost({ title, description, imageUrl, visibility: teamOnly ? "team" : "public" });

      reset();
      setOpen(false);
    } catch (err) {
      console.error(err);
      setError(postErrorMessage(err, "Couldn't create the post. Please try again."));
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
      <p className="-mt-3 text-right text-xs text-muted">
        {description.length}/2,000
      </p>
      <TextField
        label="Image URL (optional)"
        value={imageUrl}
        onChange={(e) => setImageUrl(e.target.value)}
        placeholder="https://example.com/image.jpg"
      />
      <PostImage url={imageUrl} alt="Preview" preview />
      <label className="flex items-center gap-2 text-sm">
        <input
          type="checkbox"
          checked={teamOnly}
          onChange={(e) => setTeamOnly(e.target.checked)}
          className="size-4 accent-[var(--crimson)]"
        />
        Team only
      </label>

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

// Post image
function PostImage({ url, alt, preview = false }) {
  const [failedUrl, setFailedUrl] = useState("");

  let src = "";
  let problem = "";
  try {
    src = toDirectImageUrl(url);
  } catch (err) {
    problem = err.message; 
  }
  if (!problem && src && failedUrl === src) {
    problem = "That link didn't load as an image. Make sure it points straight to a picture.";
  }

  if (problem) return preview ? <p className="-mt-2 text-xs text-danger">{problem}</p> : null;
  if (!/^https?:\/\//.test(src)) return null; 

  return (
    <div className={cx("min-w-0 max-w-full overflow-hidden", !preview && "mb-3")}>
      <img
        src={src}
        alt={alt}
        loading="lazy"
        referrerPolicy="no-referrer"
        onError={() => setFailedUrl(src)}
        className={cx(
          "block h-auto w-full max-w-full rounded-lg object-contain",
          preview ? "max-h-48" : "max-h-[420px]",
        )}
      />
    </div>
  );
}

// Readable errors from createPost and editPost
function postErrorMessage(err, fallback) {
  if (err.message === "NOT_AUTHORIZED_TO_POST") return "You don't have permission to publish posts for this team.";
  if (err.message === "NOT_POST_AUTHOR") return "You can only edit your own posts.";
  if (err.message === "POST_IMAGE_URL_INVALID") return "Image links must start with https://";
  if (err.message && !/^[A-Z_]+$/.test(err.message)) return err.message; // e.g. the Imgur album message
  return fallback;
}

export function PostCard({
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
      setEditError(postErrorMessage(err, "Couldn't save the changes. Please try again."));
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
          : item.visibility === "team"
            ? "border-silver/60 shadow-[inset_4px_0_0_var(--silver)]"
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

              <PostImage url={imageUrl} alt="Preview" preview />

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
            <h3 className="font-sans text-[17px] font-semibold">
              {item.title || "Untitled post"}
              {item.visibility === "team" && (
                <span className="ml-2 rounded-full border border-line px-2 py-0.5 align-middle text-xs font-medium text-muted">
                  Team only
                </span>
              )}
            </h3>
          )}
        </div>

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

      {!editing && item.imageUrl && (
        <PostImage url={item.imageUrl} alt={item.title || "Team post image"} />
      )}

      {!editing && (
        <p className="whitespace-pre-line text-[15px] text-ink/90">
          {item.description || item.caption}
        </p>
      )}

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


