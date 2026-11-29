import { useState } from "react";
import Button from "../ui/Button";
import { FormAlert, TextAreaField, TextField } from "../ui/Field";
import Icon from "../ui/Icon";

export default function AnnouncementComposer({ onPost }) {
  const [open, setOpen] = useState(false);
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    if (!title.trim() || !body.trim()) {
      setError("Add a title and a message before posting.");
      return;
    }

    setError("");
    setBusy(true);

    try {
      await onPost({ title, body });

      setTitle("");
      setBody("");
      setOpen(false);
    } catch (err) {
      console.error(err);
      setError("Couldn't post the announcement. Please try again.");
    } finally {
      setBusy(false);
    }
  };

  if (!open)
    return (
      <button
        onClick={() => setOpen(true)}
        className="flex items-center gap-3 rounded-xl border border-line bg-surface px-4 py-3.5 text-left text-muted hover:border-crimson"
      >
        <Icon name="megaphone" className="text-crimson-ink" />
        Post an announcement to the team
      </button>
    );

  return (
    <form
      onSubmit={submit}
      className="flex flex-col gap-4 rounded-xl border border-crimson/40 bg-surface p-5"
    >
      <TextField
        label="Title"
        value={title}
        onChange={(e) => setTitle(e.target.value)}
        maxLength={120}
        autoFocus
      />

      <TextAreaField
        label="Message"
        value={body}
        onChange={(e) => setBody(e.target.value)}
        maxLength={2000}
        rows={4}
      />

      {error && <FormAlert>{error}</FormAlert>}

      <div className="flex justify-end gap-2">
        <Button
          type="button"
          variant="ghost"
          onClick={() => setOpen(false)}
          disabled={busy}
        >
          Cancel
        </Button>

        <Button type="submit" loading={busy}>
          Post announcement
        </Button>
      </div>
    </form>
  );
}
