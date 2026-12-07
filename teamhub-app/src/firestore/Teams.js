import {
  arrayRemove,
  arrayUnion,
  collection,
  doc,
  getDoc,
  getDocs,
  orderBy,
  query,
  runTransaction,
  serverTimestamp,
  where,
  writeBatch,
} from "firebase/firestore";
import { auth, db } from "../firebase";
import { CONV_COLLECTION, teamChatId } from "./Messages";
import { cleanMember } from "./Roster";

export const TEAMS_COLLECTION = "teams";

export const isApproved = (team) => team?.approved !== false;

export const normalizeName = (name) => (name ?? "").trim().toLowerCase();

export const teamIdFromName = (name) =>
  normalizeName(name)
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");

export async function teamNameExists(name) {
  const id = teamIdFromName(name);
  if (!id) return false;
  const snap = await getDoc(doc(db, TEAMS_COLLECTION, id));
  return snap.exists();
}

export async function getTeam(id) {
  const snap = await getDoc(doc(db, TEAMS_COLLECTION, id));
  return snap.exists() ? { id: snap.id, ...snap.data() } : null;
}

export async function getTeams() {
  const snap = await getDocs(collection(db, TEAMS_COLLECTION));
  return snap.docs.map((d) => ({ id: d.id, ...d.data() })).filter(isApproved);
}

export async function getMyPendingTeams(uid) {
  if (!uid) return [];
  const q = query(collection(db, TEAMS_COLLECTION), where("admins", "array-contains", uid));
  const snap = await getDocs(q);
  return snap.docs
    .map((d) => ({ id: d.id, ...d.data() }))
    .filter((team) => team.approved === false);
}

export async function getFollowedTeamIds(userId) {
  if (!userId) throw new Error("A signed-in user is required to load followed teams.");

  const snap = await getDocs(collection(db, "users", userId, "followedTeams"));
  return snap.docs.map((followDoc) => followDoc.id);
}

export async function getFollowedTeams(userId) {
  const [teams, followedTeamIds] = await Promise.all([
    getTeams(),
    getFollowedTeamIds(userId),
  ]);
  const followedIds = new Set(followedTeamIds);
  return teams.filter((team) => followedIds.has(team.id));
}

export async function setTeamFollowing(userId, teamId, shouldFollow) {
  if (!userId) throw new Error("A signed-in user is required to follow a team.");

  const teamRef = doc(db, TEAMS_COLLECTION, teamId);
  const followRef = doc(db, "users", userId, "followedTeams", teamId);

  return runTransaction(db, async (transaction) => {
    const [teamSnap, followSnap] = await Promise.all([
      transaction.get(teamRef),
      transaction.get(followRef),
    ]);

    if (!teamSnap.exists()) throw new Error("This team no longer exists.");

    const isFollowing = followSnap.exists();
    const rawFollowers = Number(teamSnap.data().followers);
    const followerCount = Number.isFinite(rawFollowers) ? rawFollowers : 0;

    if (isFollowing === shouldFollow) {
      return { isFollowing, followers: followerCount };
    }

    if (shouldFollow) {
      transaction.set(followRef, { teamId });
    } else {
      transaction.delete(followRef);
    }

    const followers = Math.max(0, followerCount + (shouldFollow ? 1 : -1));
    transaction.update(teamRef, { followers });
    return { isFollowing: shouldFollow, followers };
  });
}

export async function getTeamEvents(id) {
  const q = query(
    collection(db, TEAMS_COLLECTION, id, "events"),
    orderBy("start"),
  );
  const snap = await getDocs(q);
  return snap.docs.map((d) => ({ id: d.id, ...d.data() }));
}

// Get one event
export async function getEvent(teamId, eventId) {
  const snap = await getDoc(doc(db, TEAMS_COLLECTION, teamId, "events", eventId));
  return snap.exists() ? { id: snap.id, ...snap.data() } : null;
}

// Set Member Permissions, for Posting and Admin Priviliges
export async function setMemberPermissions(teamId, uid, { admin, canPost }) {
  const ref = doc(db, TEAMS_COLLECTION, teamId);
  await runTransaction(db, async (tx) => {
    const admins = (await tx.get(ref)).data()?.admins ?? [];
    if (!admin && admins.length === 1 && admins[0] === uid) {
      throw new Error("A team needs at least one admin.");
    }
    tx.update(ref, {
      admins: admin ? arrayUnion(uid) : arrayRemove(uid),
      posters: canPost && !admin ? arrayUnion(uid) : arrayRemove(uid),
    });
  });
}

export const canPostOnTeam = (team, uid) =>
  Boolean(uid && (team?.admins?.includes(uid) || team?.posters?.includes(uid)));

export const isTeamMember = (team, uid) =>
  Boolean(uid && (team?.admins?.includes(uid) || team?.members?.includes(uid)));

const isSiteAdminRole = (role) => role === "admin" || role === "moderator";

// Team admins, coaches (teams/{id}.coaches, kept in sync by Roster.js) and
// site admins/moderators (siteAdmins/{uid}) may edit or delete a team.
async function requireTeamManager(teamId) {
  const user = auth.currentUser;
  if (!user) throw new Error("You must be signed in.");

  const [teamSnap, siteAdminSnap] = await Promise.all([
    getDoc(doc(db, TEAMS_COLLECTION, teamId)),
    getDoc(doc(db, "siteAdmins", user.uid)),
  ]);
  if (!teamSnap.exists()) throw new Error("This team no longer exists.");

  const team = teamSnap.data();
  const allowed =
    isSiteAdminRole(siteAdminSnap.data()?.role) ||
    (team.admins ?? []).includes(user.uid) ||
    (team.coaches ?? []).includes(user.uid);
  if (!allowed) throw new Error("You don't have permission to manage this team.");

  return { user, team };
}

// Edit a team's details and admin list. The document ID (the team's URL) never changes.
export async function editTeam(teamId, fields) {
  await requireTeamManager(teamId);

  const name = (fields.name ?? "").trim();
  const description = (fields.description ?? "").trim();
  const org_cat = (fields.org_cat ?? "").trim();
  const org = (fields.org ?? "").trim();
  const photoUrl = (fields.photoUrl ?? "").trim();

  if (name.length < 3 || name.length > 32) {
    throw new Error("Team name must be between 3 and 32 characters.");
  }
  if (description.length > 2000) throw new Error("Description cannot exceed 2000 characters.");
  if (photoUrl && !/^https?:\/\//i.test(photoUrl)) {
    throw new Error("Team picture must be a link that starts with https://");
  }
  if (!org_cat) throw new Error("Organization category is required.");
  if (!org) throw new Error("Organization is required.");

  const admins = [...new Set(fields.admins ?? [])];
  if (!admins.length) throw new Error("A team must have at least one admin.");
  if (admins.some((uid) => typeof uid !== "string" || !uid.trim())) {
    throw new Error("Invalid team administrator.");
  }

  const rosterSnap = await getDocs(collection(db, TEAMS_COLLECTION, teamId, "roster"));
  const rosterUids = new Set(rosterSnap.docs.map((m) => m.data().uid).filter(Boolean));
  if (admins.some((uid) => !rosterUids.has(uid))) {
    throw new Error("Only linked roster members can be team admins.");
  }

  const ref = doc(db, TEAMS_COLLECTION, teamId);
  await runTransaction(db, async (tx) => {
    const snap = await tx.get(ref);
    if (!snap.exists()) throw new Error("This team no longer exists.");
    const posters = (snap.data().posters ?? []).filter((uid) => !admins.includes(uid));
    tx.update(ref, { name, description, org_cat, org, photoUrl, admins, posters });
  });
}

// Firestore batches allow 500 writes; 450 leaves headroom.
async function deleteRefs(refs) {
  for (let i = 0; i < refs.length; i += 450) {
    const batch = writeBatch(db);
    refs.slice(i, i + 450).forEach((ref) => batch.delete(ref));
    await batch.commit();
  }
}

async function deleteCollection(collectionRef) {
  const snap = await getDocs(collectionRef);
  await deleteRefs(snap.docs.map((d) => d.ref));
}

// Delete a team and everything under it. The team doc goes last, so a failed
// delete can simply be retried by a manager.
export async function deleteTeam(teamId) {
  await requireTeamManager(teamId);

  const ref = doc(db, TEAMS_COLLECTION, teamId);

  const postsSnap = await getDocs(collection(ref, "posts"));
  for (const post of postsSnap.docs) {
    await deleteCollection(collection(post.ref, "reactions"));
  }
  await deleteRefs(postsSnap.docs.map((post) => post.ref));

  await deleteCollection(collection(ref, "announcements"));
  await deleteCollection(collection(ref, "events"));
  await deleteCollection(collection(ref, "roster"));

  const chatRef = doc(db, CONV_COLLECTION, teamChatId(teamId));
  if ((await getDoc(chatRef)).exists()) {
    await deleteCollection(collection(chatRef, "messages"));
    await deleteRefs([chatRef]);
  }

  await deleteRefs([ref]);
}

export async function createTeam({
  name,
  description = "",
  org_cat = "",
  org = "",
  events = [],
  roster = [],
  admins = [],
  posters = [],
}) {
  if (!admins.length) throw new Error("A team needs at least one admin.");

  const cleanName = (name ?? "").trim();
  if (!cleanName) throw new Error("Team name is required.");

  const id = teamIdFromName(cleanName);
  if (!id) throw new Error("Team name must include letters or numbers.");

  const teamRef = doc(db, TEAMS_COLLECTION, id);
  const cleanRoster = roster.map((member) => ({
    ...cleanMember(member),
    uid: member.uid ?? null,
    username: (member.username ?? "").trim() || null,
  }));
  const coaches = [
    ...new Set(cleanRoster.filter((m) => m.role === "coach" && m.uid).map((m) => m.uid)),
  ];
  const maxWrites = 498;
  if (events.length + cleanRoster.length > maxWrites) {
    throw new Error(`Too many calendar events and roster members (maximum ${maxWrites} combined).`);
  }

  await runTransaction(db, async (tx) => {
    const snap = await tx.get(teamRef);
    if (snap.exists()) throw new Error("A team with that name already exists.");

    tx.set(teamRef, {
      name: cleanName,
      description: description.trim(),
      org_cat,
      org,
      admins,
      posters,
      coaches,
      members: [...new Set(cleanRoster.map((m) => m.uid).filter(Boolean))],
      followers: 0,
      pinnedAnnouncementsCount: 0,
      pinnedPostsCount: 0,
      approved: false,
    });

    for (const event of events) {
      tx.set(doc(collection(db, TEAMS_COLLECTION, id, "events")), event);
    }

    for (const member of cleanRoster) {
      tx.set(doc(collection(db, TEAMS_COLLECTION, id, "roster")), {
        ...member,
        addedAt: serverTimestamp(),
      });
    }
  });

  return id;
}

export async function getAllTeamEvents() {
  const teams = await getTeams();
  const perTeam = await Promise.all(
    teams.map(async (team) =>
      (await getTeamEvents(team.id)).map((event) => ({
        ...event,
        teamId: team.id,
        teamName: team.name,
      })),
    ),
  );
  return perTeam.flat().sort((a, b) => new Date(a.start) - new Date(b.start));
}
