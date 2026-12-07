// Turns common image share links into direct image links.
export function toDirectImageUrl(url) {
  const clean = (url ?? "").trim();
  if (!clean) return "";

  let parsed;
  try {
    parsed = new URL(clean);
  } catch {
    return clean; // let the caller's own validation reject it
  }

  const host = parsed.hostname.replace(/^www\.|^m\./, "");
  if (host === "imgur.com") {
    const [first, second] = parsed.pathname.split("/").filter(Boolean);
    if (first === "a" || first === "gallery") {
      throw new Error("That's an Imgur album. Open the image, right-click it and copy the image address.");
    }
    if (first && !second) return `https://i.imgur.com/${first.replace(/\.\w+$/, "")}.jpg`;
  }
  if (host === "i.imgur.com") {
    parsed.protocol = "https:";
    parsed.search = "";
    return parsed.toString();
  }
  return clean;
}