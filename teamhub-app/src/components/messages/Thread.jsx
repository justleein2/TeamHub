import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import Button from "../ui/Button";
import Icon from "../ui/Icon";
import { Avatar } from "../ui/misc";
import { cx } from "../../lib/format";
import { TeamCrest } from "../team/TeamBits";
import { dmPartner, titleFor } from "./conversationTitle";

// Open Convesation selected in messages or team page 
export default function Thread({ conversation, messages, onSend, uid, showBack = true, photos = {} }) {
  const [draft, setDraft] = useState("");
  const endRef = useRef(null);

  // Show Newest message without reloading page
  useEffect(() => {
    endRef.current?.scrollIntoView({ block: "end" });
  }, [messages]);

  // Add Message to Thread
  const submit = (e) => {

    // Stop full page submit
    e.preventDefault();

    // Exclude blank messages 
    if (!draft.trim()) return;

    onSend(draft);
    setDraft("");
  };

  // Conversation Title ( DMs Names, GC Team Names )
  const title = titleFor(conversation, uid);

  return (
    <>
      <header className="flex items-center gap-3 border-b border-line bg-surface px-4 py-3">
        {showBack && (
          <Link to="/Messages" className="rounded-md p-1 text-muted hover:text-ink lg:hidden" aria-label="Back to conversations">
            <Icon name="chevronLeft" />
          </Link>
        )}
        {conversation.type === "team" ? (
          <TeamCrest name={conversation.teamName ?? title} url={conversation.photoUrl} size={36} />
        ) : (
          <Avatar name={title} url={photos[dmPartner(conversation, uid)]} size={36} />
        )}
        <p className="truncate font-semibold">{title}</p>
      </header>

      {/* Message list */}
      <div className="min-h-0 flex-1 overflow-y-auto px-4 py-5">
        {messages.length ? (
          <ol className="flex flex-col gap-2">
            {messages.map((m, i) => {
              const mine = m.senderId === uid;
              const showName = !mine && messages[i - 1]?.senderId !== m.senderId;
              return (
                <li key={m.id} className={cx("flex max-w-[80%] flex-col", mine ? "items-end self-end" : "items-start")}>
                  {showName && <span className="mb-0.5 px-1 text-xs font-semibold text-muted">{m.senderName}</span>}
                  <p
                    className={cx(
                      // pre-line keeps the line breaks typed with Shift+Enter
                      "whitespace-pre-line rounded-2xl px-3.5 py-2 text-[15px]",
                      mine ? "rounded-br-md bg-crimson text-white" : "rounded-bl-md border border-line bg-surface lg:bg-surface-sunk lg:border-transparent",
                    )}
                  >
                    {m.text}
                  </p>
                </li>
              );
            })}
          </ol>
        ) : (
          <p className="pt-10 text-center text-muted">Say hello. Messages here are only visible to people in this conversation.</p>
        )}
        <div ref={endRef} />
      </div>

      <form onSubmit={submit} className="flex items-end gap-2 border-t border-line bg-surface p-3">
        <label className="sr-only" htmlFor="draft">
          Message
        </label>
        <textarea
          id="draft"
          rows={1}
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => {
            // If Enter Send Message 
            if (e.key === "Enter" && !e.shiftKey) {
              e.preventDefault();
              e.currentTarget.form?.requestSubmit();
            }
          }}
          placeholder="Write a message"
          className="max-h-32 min-h-10 flex-1 resize-none rounded-lg border border-line bg-surface px-3.5 py-2 text-[15px] focus:border-crimson focus:outline-none focus:ring-2 focus:ring-crimson/25"
        />
        <Button type="submit" disabled={!draft.trim()} aria-label="Send message" className="h-10 w-10 px-0">
          <Icon name="send" size={18} />
        </Button>
      </form>
    </>
  );
}
