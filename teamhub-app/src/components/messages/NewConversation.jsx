import { useNavigate } from "react-router-dom";
import Icon from "../ui/Icon";
import UserSearch from "../search/UserSearch";
import { useAuth } from "../../context/AuthContext";
import { fullName } from "../../lib/format";
import { directConversationId } from "../../firestore/Messages";

export default function NewConversation({ onClose }) {
  const { user, profile } = useAuth();
  const navigate = useNavigate();

  // Open a draft; the conversation is only created when the first message is sent.
  const start = (p) => {
    if (!user || !p.uid) return;
    const id = directConversationId(user.uid, p.uid);
    onClose();
    navigate(`/Messages/${id}`, { state: { draftWith: { uid: p.uid, name: fullName(p) || p.id } } });
  };

  return (
    <div className="border-b border-line bg-surface-sunk p-3">
      <div className="flex items-center gap-2">
        <div className="flex-1">
          <label htmlFor="dm-search" className="sr-only">Search people</label>
          <UserSearch
            id="dm-search"
            autoFocus
            excludeIds={profile?.username ? [profile.username] : []}
            onSelect={start}
          />
        </div>
        <button onClick={onClose} className="rounded-md p-1.5 text-muted hover:text-ink" aria-label="Close search">
          <Icon name="x" size={18} />
        </button>
      </div>
    </div>
  );
}
