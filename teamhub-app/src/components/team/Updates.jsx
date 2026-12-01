import { EmptyState } from "../ui/misc";
import { FormAlert } from "../ui/Field";
import { AnnouncementCard } from "./TeamBits";
import AnnouncementComposer from "./AnnouncementComposer";

export default function Updates({
  announcements,
  announcementsLoading,
  announcementsError,
  pinUpdatingId,
  announcementActionId,
  canPost,
  currentUserId,
  onPost,
  onTogglePin,
  onEdit,
  onDelete
}) {
  return (
    <div className="flex max-w-3xl flex-col gap-4">
      {announcementsError && (
        <FormAlert>{announcementsError}</FormAlert>
      )}

      {canPost && <AnnouncementComposer onPost={onPost} />}

      {announcementsLoading ? (
        <p className="text-muted">Loading announcements…</p>
      ) : announcements.length > 0 ? (
        announcements.map((a) => (
          <AnnouncementCard
            key={a.id}
            item={a}
            canPin={canPost}
            canEdit={currentUserId === a.authorId}
            canDelete={currentUserId === a.authorId}
            pinUpdating={pinUpdatingId === a.id}
            pinActionsDisabled={pinUpdatingId !== null || announcementActionId !== null}
            actionsDisabled={announcementActionId !== null}
            onTogglePin={() => onTogglePin(a.id, !a.pinned)}
            onEdit={(fields) => onEdit(a.id, fields)}
            onDelete={() => onDelete(a.id)}
          />
        ))
      ) : (
        <EmptyState icon="megaphone" title="No announcements yet">
          {canPost
            ? "Post the first update above."
            : "Team announcements will show up here."}
        </EmptyState>
      )}
    </div>
  );
}
