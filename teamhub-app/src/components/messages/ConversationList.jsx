import { Link } from "react-router-dom";
import { Avatar, EmptyState } from "../ui/misc";
import { cx, relativeTime } from "../../lib/format";
import { dmPartner, titleFor } from "./conversationTitle";
import { TeamCrest } from "../team/TeamBits";

// Displays current conversations user is in
export default function ConversationList({ conversations, activeId, uid, emptyTitle = "No conversations yet", photos = {} }) {

  // If DB returns 0 conversations
  if (!conversations.length) {
    return (
      <div className="p-4">
        <EmptyState icon="message" title="No conversations yet">
          Start one with New, or use Message on a team roster.
        </EmptyState>
      </div>
    );
  }

  // Else load conversations
  return (
    <ul>
      {conversations.map((c) => {
        const title = titleFor(c, uid);
        return (
          // Open selected conversation
          <li key={c.id}>
            <Link
              to={`/Messages/${c.id}`}
              className={cx(
                "flex items-center gap-3 border-b border-line px-4 py-3",
                c.id === activeId ? "bg-crimson-soft" : "hover:bg-surface-sunk",
              )}
            >
              {c.type === "team" ? (
                <TeamCrest name={title} url={c.photoUrl} size={40} />
              ) : (
                <Avatar name={title} url={photos[dmPartner(c, uid)]} size={40} />
              )}
              <div className="min-w-0 flex-1">
                <div className="flex items-baseline justify-between gap-2">
                  <p className="truncate font-semibold">
                    {title}
                    {c.type === "team" && <span className="ml-2 text-xs font-normal text-muted">Team</span>}
                  </p>
                  <span className="shrink-0 text-xs text-muted">{relativeTime(c.updatedAt)}</span>
                </div>
                <p className="truncate text-sm text-muted">{c.lastMessage || "No messages yet"}</p>
              </div>
            </Link>
          </li>
        );
      })}
    </ul>
  );
}
