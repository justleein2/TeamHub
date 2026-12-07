import { collection, doc, getDocs, limit, query, updateDoc, where, writeBatch } from "firebase/firestore";
import { db } from "../firebase";
import { buildSearchTokens, MAX_PREFIX } from "../lib/search";

export const USERS_COLLECTION = "users";

// Search users by first/last name, username or email (prefix match).
export async function searchUsers(term, { max = 8 } = {}) {
  const words = term.trim().toLowerCase().split(/\s+/).filter(Boolean);
  if (!words.length || words[0].length < 2) return [];

  const q = query(
    collection(db, USERS_COLLECTION),
    where("searchTokens", "array-contains", words[0].slice(0, MAX_PREFIX)),
    limit(max * 3),
  );
  const snap = await getDocs(q);

  // Firestore allows only one array-contains, so extra words are filtered here.
  return snap.docs
    .map((d) => ({ id: d.id, ...d.data() }))
    .filter((u) => words.slice(1).every((w) => u.searchTokens?.includes(w.slice(0, MAX_PREFIX))))
    .slice(0, max);
}

// Update user profile 
export async function updateProfile(username, { firstName, lastName, photoUrl, email }) {
  const cleanPhoto = (photoUrl ?? "").trim();
  if (cleanPhoto && !/^https?:\/\//i.test(cleanPhoto)) {
    throw new Error("Profile picture must be a link that starts with https://");
  }

  const fields = {
    firstName: firstName.trim(),
    lastName: lastName.trim(),
    photoUrl: cleanPhoto || null,
    // Keep people search working when names change (same as sign-up)
    searchTokens: buildSearchTokens(firstName, lastName, username, (email ?? "").split("@")[0]),
  };
  await updateDoc(doc(db, USERS_COLLECTION, username), fields);
  return fields;
}


// Profile pictures for a list of uids
export async function getUserPhotos(uids) {
  const unique = [...new Set(uids.filter(Boolean))];
  const photos = {};

  for (let i = 0; i < unique.length; i += 30) {
    const snap = await getDocs(
      query(collection(db, USERS_COLLECTION), where("uid", "in", unique.slice(i, i + 30))),
    );
    snap.docs.forEach((d) => {
      const u = d.data();
      if (u.photoUrl) photos[u.uid] = u.photoUrl;
    });
  }
  return photos;
}