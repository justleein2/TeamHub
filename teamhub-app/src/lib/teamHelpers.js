export const normalizeName = (name) => (name ?? "").trim().toLowerCase();

export const teamIdFromName = (name) =>
  normalizeName(name)
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");

export const canPostOnTeam = (team, uid) =>
  Boolean(uid && (team?.admins?.includes(uid) || team?.posters?.includes(uid)));

export const isTeamMember = (team, uid) =>
  Boolean(uid && (team?.admins?.includes(uid) || team?.members?.includes(uid)));

