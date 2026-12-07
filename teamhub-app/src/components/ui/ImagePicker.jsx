// Round/square picture with a "Change …" button that opens a URL dialog.
// Only stores a URL string (no uploads), per the team's storage plan.
import { useState } from "react";
import { cx, initials } from "../../lib/format";
import Button from "./Button";
import Dialog from "./Dialog";
import { TextField } from "./Field";
import Icon from "./Icon";
import { toDirectImageUrl } from "../../lib/images";

/** Shows the image at `url`, or initials if there is no URL or it fails to load. */
export function PictureFrame({ url, name, shape = "circle", size = 112 }) {
  const [failedUrl, setFailedUrl] = useState("");
  const showImage = url && failedUrl !== url;
  return (
    <span
      className={cx(
        "flex shrink-0 items-center justify-center overflow-hidden bg-crimson font-serif font-semibold text-white ring-4 ring-surface",
        shape === "circle" ? "rounded-full" : "rounded-2xl",
      )}
      style={{ width: size, height: size, fontSize: Math.round(size * 0.36) }}
    >
      {showImage ? (
        <img src={url} alt="" className="size-full object-cover" onError={() => setFailedUrl(url)} referrerPolicy="no-referrer"/>
      ) : (
        <span aria-hidden="true">{initials(name || "?")}</span>
      )}
    </span>
  );
}

const isHttpUrl = (s) => {
  try {
    const u = new URL(s);
    return u.protocol === "http:" || u.protocol === "https:";
  } catch {
    return false;
  }
};

/**
 * Props:
 *   url          current image URL ("" = none)
 *   name         used for the initials fallback
 *   onChange     called with the new URL ("" when removed)
 *   buttonLabel  e.g. "Change profile picture"
 *   dialogTitle  title of the URL dialog
 *   shape        "circle" (people) or "square" (teams)
 */
export default function ImagePicker({ url, name, onChange, buttonLabel, dialogTitle, shape = "circle" }) {
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState(url);
  const [error, setError] = useState("");
  const [previewFailed, setPreviewFailed] = useState(false);

  const openDialog = () => {
    setDraft(url);
    setError("");
    setPreviewFailed(false);
    setOpen(true);
  };

  const apply = () => {
    let clean;
    try {
      clean = toDirectImageUrl(draft);
    } catch (err) {
      setError(err.message);
      return;
    }
    if (clean && !isHttpUrl(clean)) {
      setError("Enter a full link that starts with https://");
      return;
    }
    onChange(clean);
    setOpen(false);
  };

// Preview what will actually be saved 
  let previewUrl = "";
  try {
    previewUrl = toDirectImageUrl(draft);
  } catch {
    previewUrl = ""; 
  }
  const validDraft = isHttpUrl(previewUrl);

  return (
    <div className="flex flex-col items-center gap-3">
      <PictureFrame url={url} name={name} shape={shape} referrerPolicy="no-referrer"/>
      <Button variant="secondary" size="sm" onClick={openDialog}>
        <Icon name="camera" size={16} /> {buttonLabel}
      </Button>

      <Dialog
        open={open}
        onClose={() => setOpen(false)}
        title={dialogTitle}
        footer={
          <>
            {url && (
              <Button
                variant="ghost"
                className="mr-auto text-danger hover:text-danger"
                onClick={() => {
                  onChange("");
                  setOpen(false);
                }}
              >
                Remove picture
              </Button>
            )}
            <Button variant="ghost" onClick={() => setOpen(false)}>
              Cancel
            </Button>
            <Button onClick={apply}>Use this picture</Button>
          </>
        }
      >
        <p className="mb-4 text-sm text-muted">
          Paste a link to an image that's already online, like a photo on the SJU athletics site or a shared Google Drive image.
        </p>
        <TextField
          label="Image URL"
          type="url"
          inputMode="url"
          placeholder="https://"
          value={draft}
          autoFocus
          onChange={(e) => {
            setDraft(e.target.value);
            setError("");
            setPreviewFailed(false);
          }}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              apply();
            }
          }}
          error={error}
        />
        <div className="mt-4 flex items-center gap-4 rounded-xl bg-surface-sunk p-3">
          <span className={cx("flex size-16 shrink-0 items-center justify-center overflow-hidden bg-line", shape === "circle" ? "rounded-full" : "rounded-xl")}>
            {validDraft && !previewFailed ? (
              <img src={previewUrl} alt="Preview" className="size-full object-cover" onError={() => setPreviewFailed(true)} referrerPolicy="no-referrer"/>
            ) : (
              <Icon name="camera" className="text-muted" />
            )}
          </span>
          <p className="text-sm text-muted">
            {!draft.trim()
              ? "A preview shows here once you paste a link."
              : previewFailed
                ? "That link didn't load as an image. Check that it points straight to a .jpg, .png or .webp file."
                : validDraft
                  ? "Preview"
                  : "Links need to start with https://"}
          </p>
        </div>
      </Dialog>
    </div>
  );
}
