import { useMemo, useEffect, useState } from "react";
import { Link, useLocation, useParams } from "react-router-dom";
import Button from "../../components/ui/Button";
import Icon from "../../components/ui/Icon";
import { cx } from "../../lib/format";
import Thread from "../../components/messages/Thread";
import NewConversation from "../../components/messages/NewConversation";
import ConversationList from "../../components/messages/ConversationList";
import { Avatar, EmptyState, PageHeader } from "../../components/ui/misc";

import {
  watchConversations,
  watchMessages,
  sendMessage,
  sendFirstMessage,
  deleteExpiredConversations,
} from "../../firestore/Messages";
import { useAuth } from "../../context/AuthContext";

const FILTERS = [
  { id: "all", label: "All" },
  { id: "direct", label: "Direct Messages" },
  { id: "team", label: "Team Chats" },
];

const isGroup = (c) => c.type === "team" || (c.participants?.length ?? 0) > 2;

export default function Messages() {
  const { conversationId } = useParams();
  const { user, displayName } = useAuth();
  const uid = user?.uid;
  const [conversations, setConversations] = useState([]);
  const [messages, setMessages] = useState([]);
  const [composing, setComposing] = useState(false);
  const [filter, setFilter] = useState("all");

  // People I share a team with 
  const contactUids = useMemo(
    () => [...new Set(
      conversations.filter((c) => c.type === "team").flatMap((c) => c.participants ?? [])
    )].filter((id) => id !== uid),
    [conversations, uid]
  );

  const shown = conversations.filter((c) =>
    filter === "all" ? true : filter === "team" ? isGroup(c) : !isGroup(c)
  );

  const location = useLocation();
  const draftWith = location.state?.draftWith;

  // Use the real conversation if it exists; otherwise show a draft for the person just picked
  const found = conversations.find((c) => c.id === conversationId) ?? null;
  const active =
    found ??
    (draftWith
      ? {
          id: conversationId,
          title: "",
          participants: [uid, draftWith.uid],
          participantNames: { [uid]: displayName, [draftWith.uid]: draftWith.name },
          draft: true,
        }
      : null);

  // Delete my expired conversations when the page opens
  useEffect(() => {
    if (!uid) return;
    deleteExpiredConversations(uid).catch((err) => console.error("Cleanup failed:", err));
  }, [uid]);

  // Live list of my conversations
  useEffect(() => {
    if (!uid) return;
    return watchConversations(uid, setConversations);
  }, [uid]);

  // Only listen for messages once the conversation really exists
  const exists = !!found;
  useEffect(() => {
    if (!conversationId || !exists) {
      setMessages([]);
      return;
    }
    return watchMessages(conversationId, setMessages);
  }, [conversationId, exists]);

  const handleSend = async (convId, text) => {
    const trimmed = text.trim();
    if (!trimmed) return;
    const me = { uid, name: displayName };
    try {
      if (active?.draft) {
        await sendFirstMessage(me, draftWith, trimmed);
      } else {
        await sendMessage(convId, me, trimmed);
      }
    } catch (err) {
      console.error("Couldn't send message:", err);
    }
  };

  return (
    <div className="flex h-[calc(100dvh-3.5rem-4rem-1.5rem)] min-h-[28rem] flex-col lg:h-[calc(100dvh-5.5rem)] lg:min-h-[32rem]">
      <div className="shrink-0">
        <PageHeader
          title="Messages"
          description="Chat with your teammates and coaches."
        />
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            {/* Right: new message */}
            <Button onClick={() => setComposing((v) => !v)}>
              <Icon name="plus" size={16} /> New message
            </Button>
            {/* Left: filters */}
            <div role="tablist" aria-label="Filter messages" className="inline-flex gap-1 rounded-lg bg-surface-sunk p-1">
              {FILTERS.map((f) => (
                <button
                  key={f.id}
                  role="tab"
                  aria-selected={filter === f.id}
                  onClick={() => setFilter(f.id)}
                  className={cx(
                    "rounded-md px-3 py-1.5 text-sm font-medium",
                    filter === f.id ? "bg-surface text-ink shadow-sm" : "text-muted hover:text-ink",
                  )}
                >
                  {f.label}
                </button>
              ))}
            </div>
          </div>
        </div>
      <div className="-mx-4 grid min-h-0 flex-1 border-line sm:-mx-6 lg:mx-0 lg:grid-cols-[320px_1fr] lg:overflow-hidden lg:rounded-2xl lg:border lg:bg-surface">
        {/* Conversation list */}
        <div className="min-h-0 flex-1 overflow-y-auto border-line lg:border-r">
          {composing && (
            <NewConversation contactUids={contactUids} onClose={() => setComposing(false)} />
          )}
          <ConversationList
            conversations={shown}
            activeId={conversationId}
            uid={uid}
            emptyTitle={
              filter === "direct" ? "No direct messages yet"
              : filter === "team" ? "No team chats yet"
              : "No conversations yet"
            }
          />
          
        </div>

        {/* Thread */}
        <section className={cx("min-h-0 flex-col bg-page lg:bg-surface", conversationId ? "flex" : "hidden lg:flex")}>
          {conversationId ? (
              active ? (
                <Thread
                  conversation={active}
                  messages={messages}
                  uid={uid}
                  onSend={(text) => handleSend(active.id, text)}
                />
              ) : (
                <div className="p-6">
                  <EmptyState icon="message" title="Conversation not found" action={<Link to="/Messages" className="font-semibold text-crimson-ink">Back to messages</Link>} />
                </div>
              )
            ) : (
              <div className="flex flex-1 flex-col items-center justify-center p-8 text-center text-muted">
                <Icon name="message" size={32} className="mb-3 text-crimson-ink" />
                Pick a conversation to read it.
              </div>
            )}
          </section>
      </div>
    </div>
  );
}