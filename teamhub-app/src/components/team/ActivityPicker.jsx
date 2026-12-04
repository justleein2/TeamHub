import { useId } from "react";
import { inputClass } from "../ui/Field";
import { SCHOOL_CLUBS, SPORTS_TEAMS } from "../../lib/activities";
import { cx } from "../../lib/format";

const chevron =
  "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='%235b6168' stroke-width='2'%3E%3Cpath d='m6 9 6 6 6-6'/%3E%3C/svg%3E\")";

// Sport / Club toggle plus the matching dropdown. Used by Create Team and Edit Team.
// onChange({ type, value }). Switching type clears value, since the old choice isn't in the new list.
export default function ActivityPicker({ type = "sport", value = "", onChange, error }) {
  const id = useId();
  const options = type === "club" ? SCHOOL_CLUBS : SPORTS_TEAMS;

  return (
    <fieldset className="flex flex-col gap-3">
      <legend className="mb-1.5 text-sm font-medium">Type</legend>
      <div className="flex gap-1 self-start rounded-lg bg-surface-sunk p-1">
        {["sport", "club"].map((t) => (
          <label
            key={t}
            className={cx(
              "cursor-pointer rounded-md px-4 py-1.5 text-sm font-medium has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-crimson/40",
              type === t ? "bg-surface text-ink shadow-sm" : "text-muted",
            )}
          >
            <input
              type="radio"
              name={`${id}-type`}
              className="sr-only"
              checked={type === t}
              onChange={() => onChange({ type: t, value: "" })}
            />
            {t === "sport" ? "Sport" : "Club"}
          </label>
        ))}
      </div>
      <div className="flex flex-col gap-1.5">
        <label htmlFor={`${id}-activity`} className="text-sm font-medium">
          {type === "sport" ? "Sport" : "Club type"}
        </label>
        <select
          id={`${id}-activity`}
          value={value}
          onChange={(e) => onChange({ type, value: e.target.value })}
          className={cx(inputClass(Boolean(error)), "appearance-none bg-[length:16px] bg-[right_12px_center] bg-no-repeat pr-10")}
          style={{ backgroundImage: chevron }}
          aria-invalid={Boolean(error) || undefined}
        >
          <option value="">Select…</option>
          {options.map((o) => (
            <option key={o.id} value={o.id}>
              {o.name}
            </option>
          ))}
        </select>
        {error && <p className="text-[13px] font-medium text-danger">{error}</p>}
      </div>
    </fieldset>
  );
}