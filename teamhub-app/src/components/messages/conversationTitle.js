// Title shown for a conversation
export function titleFor(c, myUid) {
  if (c.title) return c.title;
  const others = (c.participants ?? [])
    .filter((p) => p !== myUid)
    .map((p) => c.participantNames?.[p] ?? "Unknown");
  return others.join(", ") || "Just you";
}

// The other person in a one-on-one chat 
export function dmPartner(c, myUid) {
  if (c.type === "team" || (c.participants?.length ?? 0) !== 2) return null;
  return c.participants.find((p) => p !== myUid) ?? null;
}