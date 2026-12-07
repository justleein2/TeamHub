import {
  addDoc,
  arrayRemove,
  arrayUnion,
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  updateDoc,
  where,
} from "firebase/firestore";
import { auth, db } from "../firebase";
import { cleanText, cleanMember } from "../lib/rosterHelpers.js";
export { ROSTER_ROLES, isContactable, roleLabel, cleanMember } from "../lib/rosterHelpers.js";

const TEAMS_COLLECTION = "teams";
const ROSTER_COLLECTION = "roster";

const rosterRef = (teamId) =>
  collection(db, TEAMS_COLLECTION, teamId, ROSTER_COLLECTION);

const memberRef = (teamId, memberId) =>
  doc(db, TEAMS_COLLECTION, teamId, ROSTER_COLLECTION, memberId);

// Keep teams/{teamId}.members (uid list) in sync with the roster
const teamRef = (teamId) => doc(db, TEAMS_COLLECTION, teamId);
const addToMembers = (teamId, uid) => uid && updateDoc(teamRef(teamId), { members: arrayUnion(uid) });
const removeFromMembers = (teamId, uid) => uid && updateDoc(teamRef(teamId), { members: arrayRemove(uid) });

// Keep teams/{teamId}.coaches (uids of linked coaches) in sync too; team permissions read it.
const addToCoaches = (teamId, uid) => uid && updateDoc(teamRef(teamId), { coaches: arrayUnion(uid) });
const removeFromCoaches = (teamId, uid) => uid && updateDoc(teamRef(teamId), { coaches: arrayRemove(uid) });

const requireUser = () => {
  if (!auth.currentUser) throw new Error("You must be logged in to edit the roster.");
};

// duplicate check
async function assertNotOnRoster(teamId, { uid, username, email }, ignoreId = null) {
  const checks = [
    uid && { field: "uid", value: uid, message: "That person is already on the roster." },
    username && { field: "username", value: username, message: `@${username} is already on the roster.` },
    email && { field: "email", value: email, message: `${email} is already on the roster.` },
  ].filter(Boolean);

  for (const { field, value, message } of checks) {
    const snap = await getDocs(query(rosterRef(teamId), where(field, "==", value), limit(2)));
    if (snap.docs.some((d) => d.id !== ignoreId)) throw new Error(message);
  }
}

// Get Team Roster 
export async function getRoster(teamId) {
  const q = query(rosterRef(teamId), orderBy("addedAt", "asc"));
  const snap = await getDocs(q);

  return snap.docs.map((d) => {
    const data = d.data();
    return {
      id: d.id,
      ...data,
      addedAt: data.addedAt?.toDate?.() ?? null,
    };
  });
}

// Add to roster
export async function addRosterMember(teamId, input) {
  requireUser();

  const member = cleanMember(input);
  const uid = input.uid ?? null;
  const username = cleanText(input.username);

  await assertNotOnRoster(teamId, { uid, username, email: member.email });

  const ref = await addDoc(rosterRef(teamId), {
    ...member,
    uid,
    username,
    addedAt: serverTimestamp(),
  });

  await addToMembers(teamId, uid);
  if (member.role === "coach") await addToCoaches(teamId, uid);
  return ref.id;
}

// Edit Roster Entry
export async function updateRosterMember(teamId, memberId, input) {
  requireUser();

  const member = cleanMember(input);
  const link =
    input.uid !== undefined
      ? { uid: input.uid ?? null, username: cleanText(input.username) }
      : {};

  await assertNotOnRoster(teamId, { ...link, email: member.email }, memberId);

  const oldSnap = await getDoc(memberRef(teamId, memberId));
  if (!oldSnap.exists()) throw new Error("Roster entry not found.");
  const oldMember = oldSnap.data();
  const oldUid = oldMember.uid ?? null;
  const newUid = link.uid !== undefined ? link.uid : oldUid;

  await updateDoc(memberRef(teamId, memberId), {
    ...member,
    ...link,
    editedAt: serverTimestamp(),
  });

  if (newUid !== oldUid) {
    await removeFromMembers(teamId, oldUid);
    await addToMembers(teamId, newUid);
  }

  const wasCoach = oldMember.role === "coach";
  const isCoach = member.role === "coach";
  if (wasCoach && (!isCoach || newUid !== oldUid)) await removeFromCoaches(teamId, oldUid);
  if (isCoach && (!wasCoach || newUid !== oldUid)) await addToCoaches(teamId, newUid);
}


// Remove from roster.
export async function removeRosterMember(teamId, memberId) {
  requireUser();
  const member = (await getDoc(memberRef(teamId, memberId))).data();
  const uid = member?.uid ?? null;
  await deleteDoc(memberRef(teamId, memberId));
  await removeFromMembers(teamId, uid);
  if (member?.role === "coach") await removeFromCoaches(teamId, uid);
}