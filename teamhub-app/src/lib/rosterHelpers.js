// Team roles. "other" lets the admin type a custom role name.
export const ROSTER_ROLES = [
  { value: "admin", label: "Admin" },
  { value: "coach", label: "Coach" },
  { value: "captain", label: "Captain" },
  { value: "leader", label: "Team Leader" },
  { value: "player", label: "Player" },
  { value: "member", label: "Member" },
  { value: "other", label: "Other" },
];

// Can people outside the team message this member? Set by an admin with the switch.
export const isContactable = (member) => member.contactable === true;

// Display label for a roster entry's role.
export function roleLabel(member) {
  if (member.role === "other") return member.customRole || "Other";
  return ROSTER_ROLES.find((r) => r.value === member.role)?.label ?? "Member";
}

// Trim a string; return null if empty.
export const cleanText = (value) => {
  const text = (value ?? "").toString().trim();
  return text || null;
};

// Validate and normalize roster form input. Shared by add and update.
export function cleanMember({ name, email, role, customRole, position, number, contactable }) {
  const cleanName = cleanText(name);
  if (!cleanName) throw new Error("Name is required.");

  if (!ROSTER_ROLES.some((r) => r.value === role)) {
    throw new Error("Please choose a role.");
  }

  const cleanCustomRole = role === "other" ? cleanText(customRole) : null;
  if (role === "other" && !cleanCustomRole) {
    throw new Error("Please enter a role name.");
  }

  let cleanNumber = null;
  if (number !== undefined && number !== null && `${number}`.trim() !== "") {
    cleanNumber = Number(number);
    if (!Number.isInteger(cleanNumber) || cleanNumber < 0) {
      throw new Error("Number must be a whole number.");
    }
  }

  return {
    name: cleanName,
    email: cleanText(email)?.toLowerCase() ?? null,
    role,
    customRole: cleanCustomRole,
    position: cleanText(position),
    number: cleanNumber,
    contactable: contactable === true,
  };
}

