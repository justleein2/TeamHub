// Light / Dark / System switch. Frontend only (see lib/theme.js).
//   <ThemeToggle />          three buttons, for the desktop sidebar
//   <ThemeToggle compact />  one icon button that cycles, for the mobile top bar
import { cx } from "../../lib/format";
import { useTheme } from "../../lib/theme";
import Icon from "./Icon";

const OPTIONS = [
  { value: "light", label: "Light", icon: "sun" },
  { value: "dark", label: "Dark", icon: "moon" },
  { value: "system", label: "System", icon: "monitor" },
];

export default function ThemeToggle({ compact = false }) {
  const [theme, setTheme] = useTheme();
  const current = OPTIONS.find((o) => o.value === theme) ?? OPTIONS[2];

  if (compact) {
    const next = OPTIONS[(OPTIONS.indexOf(current) + 1) % OPTIONS.length];
    return (
      <button
        type="button"
        onClick={() => setTheme(next.value)}
        className="rounded-lg p-2 text-white/70 hover:bg-white/10 hover:text-white"
        aria-label={`Theme: ${current.label}. Switch to ${next.label}`}
        title={`Theme: ${current.label}`}
      >
        <Icon name={current.icon} size={18} />
      </button>
    );
  }

  return (
    <div role="radiogroup" aria-label="Theme" className="grid grid-cols-3 gap-1 rounded-lg bg-black/20 p-1">
      {OPTIONS.map((o) => (
        <button
          key={o.value}
          type="button"
          role="radio"
          aria-checked={theme === o.value}
          onClick={() => setTheme(o.value)}
          className={cx(
            "flex items-center justify-center gap-1 rounded-md px-1.5 py-1.5 text-xs font-medium transition-colors",
            theme === o.value ? "bg-white text-crimson" : "text-white/70 hover:bg-white/10 hover:text-white",
          )}
        >
          <Icon name={o.icon} size={14} className="shrink-0" />
          {o.label}
        </button>
      ))}
    </div>
  );
}
