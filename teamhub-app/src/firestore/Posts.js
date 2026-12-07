import {
  collection,
  doc,
  getDoc,
  getDocs,
  orderBy,
  query,
  runTransaction,
  serverTimestamp,
  setDoc,
  updateDoc,
  writeBatch,
  collectionGroup,
  limit,
  startAfter,
  where,
} from "firebase/firestore";
import { auth, db } from "../firebase";
import { toDirectImageUrl } from "../lib/images";

const POSTS_COLLECTION = "posts";
const MAX_PINNED = 3;
const MAX_TITLE_LENGTH = 120;
const MAX_DESCRIPTION_LENGTH = 2000;

const postsRef = (teamId) =>
  collection(db, "teams", teamId, POSTS_COLLECTION);

const postRef = (teamId, postId) =>
  doc(db, "teams", teamId, POSTS_COLLECTION, postId);

const reactionsRef = (teamId, postId) =>
  collection(postRef(teamId, postId), "reactions");

const teamRef = (teamId) =>
  doc(db, "teams", teamId);

function requireUser() {
  const user = auth.currentUser;

  if (!user) {
    throw new Error("NOT_AUTHENTICATED");
  }

  return user;
}

// Determine the current user's permissions within a team.
async function getTeamPermissions(teamId, uid) {
  const [teamSnap, siteAdminSnap] = await Promise.all([
    getDoc(teamRef(teamId)),
    getDoc(doc(db, "siteAdmins", uid)),
  ]);

  if (!teamSnap.exists()) {
    throw new Error("TEAM_NOT_FOUND");
  }

  const team = teamSnap.data();

  const isSiteAdmin = ["admin", "moderator"].includes(siteAdminSnap.data()?.role);
  const isAdmin = (team.admins ?? []).includes(uid);
  const isCoach = (team.coaches ?? []).includes(uid); // kept in sync by Roster.js
  const isPoster = (team.posters ?? []).includes(uid);

  const canManageAll = isSiteAdmin || isAdmin || isCoach;

  return {
    canPost: canManageAll || isPoster,
    canManageAll,
  };
}

async function requireCanPost(teamId, uid) {
  const permissions = await getTeamPermissions(teamId, uid);

  if (!permissions.canPost) {
    throw new Error("NOT_AUTHORIZED_TO_POST");
  }

  return permissions;
}

function cleanPostFields({ title, description, imageUrl }) {
  const cleanTitle = title?.trim() ?? "";
  const cleanDescription = description?.trim() ?? "";
  const cleanImageUrl = toDirectImageUrl(imageUrl);

  if (!cleanTitle) {
    throw new Error("POST_TITLE_REQUIRED");
  }

  if (cleanTitle.length > MAX_TITLE_LENGTH) {
    throw new Error("POST_TITLE_TOO_LONG");
  }

  if (!cleanDescription) {
    throw new Error("POST_DESCRIPTION_REQUIRED");
  }

  if (cleanDescription.length > MAX_DESCRIPTION_LENGTH) {
    throw new Error("POST_DESCRIPTION_TOO_LONG");
  }

  if (cleanImageUrl) {
    let parsedUrl;

    try {
      parsedUrl = new URL(cleanImageUrl);
    } catch {
      throw new Error("POST_IMAGE_URL_INVALID");
    }

    if (parsedUrl.protocol !== "https:") {
      throw new Error("POST_IMAGE_URL_INVALID");
    }
  }

  return {
    title: cleanTitle,
    description: cleanDescription,
    imageUrl: cleanImageUrl || null,
  };
}

// Retrieve posts, including their reactions.
export async function getPosts(teamId) {
  const q = query(
    postsRef(teamId),
    orderBy("createdAt", "desc")
  );

  const snap = await getDocs(q);

  const posts = await Promise.all(
    snap.docs.map(async (postDoc) => {
      const data = postDoc.data();

      const reactionSnap = await getDocs(
        reactionsRef(teamId, postDoc.id)
      );

      return {
        id: postDoc.id,
        ...data,

        // Support older caption-based posts.
        description: data.description ?? data.caption ?? "",

        createdAt: data.createdAt?.toDate() ?? null,
        editedAt: data.editedAt?.toDate() ?? null,

        likeCount: reactionSnap.size,

        likedByCurrentUser: reactionSnap.docs.some(
          (reaction) => reaction.id === auth.currentUser?.uid
        ),
      };
    })
  );

  return posts.sort(
    (a, b) =>
      Number(Boolean(b.pinned)) - Number(Boolean(a.pinned)) ||
      (b.createdAt?.getTime() ?? 0) -
        (a.createdAt?.getTime() ?? 0)
  );
}

// Newest posts from every team
export async function getRecentPosts({ after = null, pageSize = 10, teamIds = null } = {}) {
  // Following / My teams with no teams: nothing to fetch
  if (teamIds && teamIds.length === 0) return { posts: [], cursor: null, hasMore: false };
    const q = query(
    collectionGroup(db, POSTS_COLLECTION),
    ...(teamIds ? [where("teamId", "in", teamIds.slice(0, 30))] : []),
    orderBy("createdAt", "desc"),
    ...(after ? [startAfter(after)] : []),
    limit(pageSize)
  );

  const snap = await getDocs(q);

  const posts = await Promise.all(
    snap.docs.map(async (postDoc) => {
      const data = postDoc.data();
      const teamId = postDoc.ref.parent.parent.id; 
      const reactionSnap = await getDocs(reactionsRef(teamId, postDoc.id));

      return {
        id: postDoc.id,
        teamId,
        ...data,
        description: data.description ?? data.caption ?? "",
        createdAt: data.createdAt?.toDate() ?? null,
        editedAt: data.editedAt?.toDate() ?? null,
        likeCount: reactionSnap.size,
        likedByCurrentUser: reactionSnap.docs.some(
          (reaction) => reaction.id === auth.currentUser?.uid
        ),
      };
    })
  );

  return {
    posts,
    cursor: snap.docs.at(-1) ?? after,
    hasMore: snap.size === pageSize,
  };
}

// Create a new post.
export async function createPost(teamId, fields) {
  const user = requireUser();

  await requireCanPost(teamId, user.uid);

  const { title, description, imageUrl } = cleanPostFields(fields);

  const newPostRef = doc(postsRef(teamId));

  await setDoc(newPostRef, {
    teamId,
    title,
    description,
    authorId: user.uid,
    imageUrl: imageUrl || null,
    authorName: user.displayName || user.email || "Team member",
    createdAt: serverTimestamp(),
    editedAt: null,
    pinned: false,
    visibility: fields.visibility === "team" ? "team" : "public",
  });

  return newPostRef.id;
}

// Edit an existing post.
export async function editPost(teamId, postId, fields) {
  const user = requireUser();

  const permissions = await requireCanPost(teamId, user.uid);

  const ref = postRef(teamId, postId);
  const snap = await getDoc(ref);

  if (!snap.exists()) {
    throw new Error("POST_NOT_FOUND");
  }

  const post = snap.data();

  if (!permissions.canManageAll && post.authorId !== user.uid) {
    throw new Error("NOT_POST_AUTHOR");
  }

  const { title, description, imageUrl } = cleanPostFields(fields);

  await updateDoc(ref, {
    title,
    description,
    imageUrl,
    editedAt: serverTimestamp(),
  });
}

// Delete a post and its reactions.
export async function deletePost(teamId, postId) {
  const user = requireUser();

  const permissions = await requireCanPost(teamId, user.uid);

  const ref = postRef(teamId, postId);

  const snap = await getDoc(ref);

  if (!snap.exists()) {
    throw new Error("POST_NOT_FOUND");
  }

  const post = snap.data();

  if (!permissions.canManageAll && post.authorId !== user.uid) {
    throw new Error("NOT_POST_AUTHOR");
  }

  const parentTeamRef = teamRef(teamId);

  
    await runTransaction(db, async (transaction) => {
    const [currentPost, currentTeam] = await Promise.all([
        transaction.get(ref),
        transaction.get(parentTeamRef),
    ]);

    if (!currentPost.exists()) {
        throw new Error("POST_NOT_FOUND");
    }

    if (!currentTeam.exists()) {
        throw new Error("TEAM_NOT_FOUND");
    }

    if (currentPost.data().pinned) {
        const count = currentTeam.data().pinnedPostsCount ?? 0;

        transaction.update(parentTeamRef, {
        pinnedPostsCount: Math.max(0, count - 1),
        });
    }

    transaction.delete(ref);
    });


  // Clean up reactions after the post has been deleted.
  const reactionSnap = await getDocs(reactionsRef(teamId, postId));

  const reactions = reactionSnap.docs;

  for (let i = 0; i < reactions.length; i += 450) {
    const batch = writeBatch(db);

    reactions.slice(i, i + 450).forEach((reaction) => {
      batch.delete(reaction.ref);
    });

    await batch.commit();
  }
}

// Pin or unpin a post.
// Only team admins and coaches may perform this action.
export async function setPostPinned(teamId, postId, pinned) {
  const user = requireUser();

  const permissions = await requireCanPost(teamId, user.uid);

  if (!permissions.canManageAll) {
    throw new Error("NOT_AUTHORIZED_TO_PIN");
  }

  const ref = postRef(teamId, postId);
  const parentTeamRef = teamRef(teamId);

  
    await runTransaction(db, async (transaction) => {
    const [postSnap, teamSnap] = await Promise.all([
        transaction.get(ref),
        transaction.get(parentTeamRef),
    ]);

    if (!postSnap.exists()) {
        throw new Error("POST_NOT_FOUND");
    }

    if (!teamSnap.exists()) {
        throw new Error("TEAM_NOT_FOUND");
    }

    const currentlyPinned = Boolean(postSnap.data().pinned);

    if (currentlyPinned === pinned) {
        return;
    }

    const currentCount = teamSnap.data().pinnedPostsCount ?? 0;

    if (pinned && currentCount >= MAX_PINNED) {
        throw new Error("PIN_LIMIT_REACHED");
    }

    transaction.update(ref, { pinned });

    transaction.update(parentTeamRef, {
        pinnedPostsCount: Math.max(
        0,
        currentCount + (pinned ? 1 : -1)
        ),
    });
  });
}

// Like or unlike a post.
export async function togglePostLike(teamId, postId) {
  const user = requireUser();

  const likeRef = doc(
    db,
    "teams",
    teamId,
    POSTS_COLLECTION,
    postId,
    "reactions",
    user.uid
  );

  await runTransaction(db, async (transaction) => {
    const [likeSnap, postSnap] = await Promise.all([
      transaction.get(likeRef),
      transaction.get(postRef(teamId, postId)),
    ]);

    if (!postSnap.exists()) {
      throw new Error("POST_NOT_FOUND");
    }

    if (likeSnap.exists()) {
      transaction.delete(likeRef);
    } else {
      transaction.set(likeRef, {
        userId: user.uid,
        createdAt: serverTimestamp(),
      });
    }
  });
}
