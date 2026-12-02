// Title shown for a conversation
export function titleFor(c, myUid) {
  if (c.title) return c.title;
  const others = (c.participants ?? [])
    .filter((p) => p !== myUid)
    .map((p) => c.participantNames?.[p] ?? "Unknown");
  return others.join(", ") || "Just you";
}
