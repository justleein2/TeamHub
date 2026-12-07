import { useEffect, useState } from "react";
import { FormAlert } from "../ui/Field";
import Thread from "../messages/Thread";
import { teamChatId, watchMessages, sendMessage } from "../../firestore/Messages";

export default function TeamChat({ teamId, teamName, teamPhotoUrl, me }) {
  const id = teamChatId(teamId);
  const [messages, setMessages] = useState([]);
  const [error, setError] = useState("");

  useEffect(() => watchMessages(id, setMessages), [id]);

  const send = async (text) => {
    const trimmed = text.trim();
    if (!trimmed) return;
    setError("");
    try {
      await sendMessage(id, me, trimmed);
    } catch (err) {
      console.error(err);
      setError("Couldn't send. Please try again.");
    }
  };

  return (
<div className="flex h-[70dvh] flex-col overflow-hidden rounded-xl border border-line bg-surface">
      {error && <FormAlert>{error}</FormAlert>}
      <Thread
        conversation={{ id, type: "team", teamName, photoUrl: teamPhotoUrl, title: `${teamName} chat`, participants: [], participantNames: {} }}
        messages={messages}
        uid={me.uid}
        onSend={send}
        showBack={false}
      />
    </div>
  );
}
