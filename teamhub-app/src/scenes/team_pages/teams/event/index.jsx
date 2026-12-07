import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import Icon from "../../../../components/ui/Icon";
import { FormAlert } from "../../../../components/ui/Field";
import NotFound from "../../../not_found";
import { useAuth } from "../../../../context/AuthContext";
import { eventFullDate, eventTime, mapsUrl } from "../../../../lib/format";
import { getEvent, getTeam, isApproved, isTeamMember } from "../../../../firestore/Teams";

export default function EventPage() {
  const { teamId, eventId } = useParams();
  const { user } = useAuth();
  const [team, setTeam] = useState(null);
  const [event, setEvent] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    Promise.all([getTeam(teamId), getEvent(teamId, eventId)])
      .then(([t, e]) => {
        if (cancelled) return;
        setTeam(t);
        setEvent(e);
      })
      .catch((err) => {
        console.error(err);
        if (!cancelled && err.code !== "permission-denied") setError("Couldn't load this event.");
      })
      .finally(() => !cancelled && setLoading(false));
    return () => { cancelled = true; };
  }, [teamId, eventId]);

  if (loading) return <p className="text-muted">Loading…</p>;
  if (error) return <FormAlert>{error}</FormAlert>;

  // Missing event, or a pending team that this user isn't an admin of
  const isAdmin = Boolean(user && team?.admins?.includes(user.uid));
  if (!team || !event || (!isApproved(team) && !isAdmin)) return <NotFound />;
  if (event.visibility === "team" && !isTeamMember(team, user?.uid)) return <NotFound />;

  return (
    <div className="max-w-2xl">
      <Link
        to={`/teams/${teamId}`}
        className="mb-4 inline-flex items-center gap-1.5 text-sm font-medium text-muted hover:text-ink"
      >
        <Icon name="arrowLeft" size={16} /> {team.name}
      </Link>

      <article className="overflow-hidden rounded-2xl border border-line bg-surface">
        <header className="border-b border-line bg-crimson-soft px-6 py-5">
          <Link to={`/teams/${teamId}`} className="text-sm font-semibold text-crimson-ink hover:underline">
            {team.name}
          </Link>
          <h1 className="mt-1 font-serif text-[28px] leading-tight font-semibold sm:text-[34px]">
            {event.title}
          </h1>
        </header>

        <dl className="flex flex-col gap-4 px-6 py-5">
          <div className="flex gap-3">
            <Icon name="calendar" size={20} className="mt-0.5 shrink-0 text-crimson-ink" />
            <div>
              <dt className="sr-only">Date</dt>
              <dd className="font-medium">{eventFullDate(event.start, event.end, event.allDay)}</dd>
              <dd className="text-sm text-muted">
                {eventTime(event.start, event.end, event.allDay)}
                {event.recurring && " · Repeats"}
              </dd>
            </div>
          </div>

          {event.location && (
            <div className="flex gap-3">
              <Icon name="mapPin" size={20} className="mt-0.5 shrink-0 text-crimson-ink" />
              <div>
                <dt className="sr-only">Location</dt>
                <dd>
                  <a
                    href={mapsUrl(event.location)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="font-medium text-crimson-ink hover:underline"
                  >
                    {event.location}
                  </a>
                </dd>
                <dd className="text-sm text-muted">Open in Maps</dd>
              </div>
            </div>
          )}
        </dl>

        {event.description && (
          <section className="border-t border-line px-6 py-5">
            <h2 className="mb-2 text-sm font-semibold uppercase tracking-wide text-muted">About this event</h2>
            <p className="whitespace-pre-line">{event.description}</p>
          </section>
        )}
      </article>
    </div>
  );
}