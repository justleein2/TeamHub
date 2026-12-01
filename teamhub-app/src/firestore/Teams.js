import {
  collection,
  getDocs,
  getDoc,
  doc,
  query,
  orderBy,
  runTransaction,
  serverTimestamp,
} from "firebase/firestore";
import { db } from "../firebase";
import { cleanMember } from "./Roster";
import { CONV_COLLECTION, teamChatId, teamChatMembers } from "./Messages";

export const TEAMS_COLLECTION = "teams";

export const normalizeName = (name) => (name ?? "").trim().toLowerCase();

// Cleans Team Name for DB ID
export const teamIdFromName = (name) =>
  normalizeName(name)
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");

// Checks to see if Team name exists before adding Team
export async function teamNameExists(name) {
  const id = teamIdFromName(name);
  if (!id) return false;
  const snap = await getDoc(doc(db, TEAMS_COLLECTION, id));
  return snap.exists();
}

// Get Team info
export async function getTeam(id) {
  const snap = await getDoc(doc(db, TEAMS_COLLECTION, id));
  return snap.exists() ? { id: snap.id, ...snap.data() } : null;
}

export async function getTeams() {
  const snap = await getDocs(collection(db, TEAMS_COLLECTION));
  return snap.docs.map((d) => ({ id: d.id, ...d.data() }));
}

// Get Team Calendar
export async function getTeamEvents(id) {
  const q = query(
    collection(db, TEAMS_COLLECTION, id, "events"),
    orderBy("start")
  );
  const snap = await getDocs(q);
  return snap.docs.map((d) => ({ id: d.id, ...d.data() }));
}

export async function createTeam({ name, description = "", org_cat = "",
  org = "", events = [], roster = [], admins = [], adminNames = {} }) {

  if (!admins.length) throw new Error("A team needs at least one admin.");

  const cleanName = (name ?? "").trim();
  if (!cleanName) throw new Error("Team name is required.");

  const id = teamIdFromName(cleanName);
  if (!id) throw new Error("Team name must include letters or numbers.");

  const teamRef = doc(db, TEAMS_COLLECTION, id);

  // Build roster entries in the same shape addRosterMember uses.
  const cleanRoster = roster.map((r) => ({
    ...cleanMember(r),                // name, email, role, customRole, position, number
    uid: r.uid ?? null,
    username: (r.username ?? "").trim() || null,
  }));

  // 500 writes max per transaction: 1 team doc + events + roster entries.
  const MAX_WRITES = 498; // 1 team doc + 1 team chat + events + roster
  if (events.length + cleanRoster.length > MAX_WRITES) {
    throw new Error(`Too many calendar events and roster members (maximum ${MAX_WRITES} combined).`);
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
    });

    for (const ev of events) {
      tx.set(doc(collection(db, TEAMS_COLLECTION, id, "events")), ev);
    }

    for (const member of cleanRoster) {
      tx.set(doc(collection(db, TEAMS_COLLECTION, id, "roster")), {
        ...member,
        addedAt: serverTimestamp(),
      });
    }

    const { participants, participantNames } = teamChatMembers(admins, cleanRoster, adminNames);
    tx.set(doc(db, CONV_COLLECTION, teamChatId(id)), {
      type: "team",
      teamId: id,
      title: cleanName,
      participants,
      participantNames,
      lastMessage: "",
      updatedAt: serverTimestamp(),
    });

  });

  return id;
}

// Get All Team Events for Calendar 
export async function getAllTeamEvents() {
  const teams = await getTeams();
  const perTeam = await Promise.all(
    teams.map(async (t) =>
      (await getTeamEvents(t.id)).map((e) => ({ ...e, teamId: t.id, teamName: t.name }))
    )
  );
  // each team's list is sorted, but the combined list isn't, so sort again
  return perTeam.flat().sort((a, b) => new Date(a.start) - new Date(b.start));
}
