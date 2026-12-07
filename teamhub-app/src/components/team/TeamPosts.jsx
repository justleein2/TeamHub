import { useEffect, useState } from "react";
import Updates from "./Updates";
import {
  createPost,
  deletePost,
  editPost,
  getPosts,
  setPostPinned,
  togglePostLike,
} from "../../firestore/Posts";
import { toDirectImageUrl } from "../../lib/images";

// Pinned first, then newest
const byPinnedThenNewest = (a, b) =>
  Number(Boolean(b.pinned)) - Number(Boolean(a.pinned)) ||
  new Date(b.createdAt ?? 0).getTime() - new Date(a.createdAt ?? 0).getTime();

export default function TeamPosts({ teamId, canPublish, canManageAllPosts, currentUserId, isMember }) {
	const [postResult, setPostResult] = useState({ teamId: null, posts: [], error: "" });
  const [pinUpdatingId, setPinUpdatingId] = useState(null);
  const [likeUpdatingId, setLikeUpdatingId] = useState(null);
  const [postActionId, setPostActionId] = useState(null);

  const postsLoading = postResult.teamId !== teamId;
  const posts = postResult.teamId === teamId ? postResult.posts : [];
  const postsError = postResult.teamId === teamId ? postResult.error : "";

  // Load posts
  useEffect(() => {
    let cancelled = false;
    getPosts(teamId)
      .then((list) => {
        if (!cancelled) setPostResult({ teamId, posts: list, error: "" });
      })
      .catch((err) => {
        console.error("Couldn't load team posts:", err);
        if (!cancelled) {
          setPostResult({ teamId, posts: [], error: "Couldn't load posts. Please try again." });
        }
      });
    return () => {
      cancelled = true;
    };
  }, [teamId]);

  // Update the loaded posts (ignored if the user has moved to another team).
  const updatePosts = (updater, message = "") => {
    setPostResult((current) =>
      current.teamId !== teamId ? current : { ...current, posts: updater(current.posts), error: message },
    );
  };

  const refreshPosts = async () => {
    const updated = await getPosts(teamId);
    setPostResult({ teamId, posts: updated, error: "" });
  };

  // Create a post.
  const handlePost = async ({ title, description, imageUrl, visibility }) => {
    await createPost(teamId, { title, description, imageUrl, visibility });
    await refreshPosts();
  };

  // Pin or unpin a post.
  const handleTogglePin = async (postId, pinned) => {
    if (pinUpdatingId !== null) return;
    setPinUpdatingId(postId);
    updatePosts((items) => items, "");
    try {
      await setPostPinned(teamId, postId, pinned);
      updatePosts((items) =>
        items.map((post) => (post.id === postId ? { ...post, pinned } : post)).sort(byPinnedThenNewest),
      );
    } catch (err) {
      console.error("Couldn't update post pin:", err);
      updatePosts(
        (items) => items,
        err.message === "PIN_LIMIT_REACHED"
          ? "A team can only have three pinned posts. Unpin another post first."
          : err.message === "NOT_AUTHORIZED_TO_PIN"
            ? "You don't have permission to pin posts."
            : "Couldn't update the post's pin. Please try again.",
      );
    } finally {
      setPinUpdatingId(null);
    }
  };

  // Edit a post.
  const handleEditPost = async (postId, { title, description, imageUrl }) => {
    if (postActionId !== null) throw new Error("Another post action is in progress.");
    setPostActionId(postId);
    try {
      await editPost(teamId, postId, { title, description, imageUrl });
      updatePosts((items) =>
        items.map((post) =>
          post.id === postId
            ? {
                ...post,
                title: title.trim(),
                description: description.trim(),
                imageUrl: toDirectImageUrl(imageUrl) || null,
                editedAt: new Date(),
              }
            : post,
        ),
      );
    } catch (err) {
      console.error("Couldn't edit post:", err);
      throw err; // PostCard shows the error inside its edit form
    } finally {
      setPostActionId(null);
    }
  };

  // Delete a post.
  const handleDeletePost = async (postId) => {
    if (postActionId !== null) return;
    setPostActionId(postId);
    updatePosts((items) => items, "");
    try {
      await deletePost(teamId, postId);
      updatePosts((items) => items.filter((post) => post.id !== postId));
    } catch (err) {
      console.error("Couldn't delete post:", err);
      updatePosts((items) => items, "Couldn't delete the post. Please try again.");
    } finally {
      setPostActionId(null);
    }
  };

  // Like or unlike a post.
  const handleToggleLike = async (postId) => {
    if (likeUpdatingId !== null) return;
    setLikeUpdatingId(postId);
    updatePosts((items) => items, "");
    try {
      await togglePostLike(teamId, postId);
      await refreshPosts();
    } catch (err) {
      console.error("Couldn't update like:", err);
      updatePosts((items) => items, "Couldn't update the like. Please try again.");
    } finally {
      setLikeUpdatingId(null);
    }
  };

  return (
    <Updates
			posts={isMember ? posts : posts.filter((p) => p.visibility !== "team")}
      postsLoading={postsLoading}
      postsError={postsError}
      likeUpdatingId={likeUpdatingId}
      pinUpdatingId={pinUpdatingId}
      postActionId={postActionId}
      canPublish={canPublish}
      canManageAllPosts={canManageAllPosts}
      currentUserId={currentUserId}
      onPost={handlePost}
      onEditPost={handleEditPost}
      onDeletePost={handleDeletePost}
      onToggleLike={handleToggleLike}
      onTogglePin={handleTogglePin}
    />
  );
}