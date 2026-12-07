import { cx } from "../../lib/format";

// Pill style filter
export default function FilterTabs({ options, value, onChange, label, className }) {
  return (
    <div
      role="tablist"
      aria-label={label}
      className={cx("inline-flex gap-1 rounded-lg bg-surface-sunk p-1", className)}
    >
      {options.map((o) => (
        <button
          key={o.id}
          type="button"
          role="tab"
          aria-selected={value === o.id}
          onClick={() => onChange(o.id)}
          className={cx(
            "rounded-md px-3 py-1.5 text-sm font-medium",
            value === o.id ? "bg-surface text-ink shadow-sm" : "text-muted hover:text-ink",
          )}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}