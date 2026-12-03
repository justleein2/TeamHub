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
} from "firebase/firestore";
import { db } from "../firebase";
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

export async function createTeam({
  name,
  description = "",
  org_cat = "",
  org = "",
  events = [],
  roster = [],
  admins = [],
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
