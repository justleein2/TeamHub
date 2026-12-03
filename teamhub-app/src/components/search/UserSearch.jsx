import { useState } from "react";
import Icon from "../ui/Icon";
import { inputClass } from "../ui/Field";
import { cx, fullName } from "../../lib/format";
import useUserSearch from "../../hooks/useUserSearch";

// Search User 
export default function UserSearch({ id, onSelect, excludeIds = [], onlyUids = null, placeholder = "Search by name or username", invalid, autoFocus = false }) {
  const [term, setTerm] = useState("");
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const { results, loading } = useUserSearch(term);
  
  // Returns users who should be in the user's dropdown
  const visible = results.filter(
    // Dropes users in Exclude list 
    (u) => !excludeIds.includes(u.id) && 
    // Checks Allow List 
    (!onlyUids || onlyUids.includes(u.uid))
  );
  
  // Handle selected user from drop down
  const pick = (u) => {
    onSelect(u);
    setTerm("");
    setActive(0);
  };

  // Allows for key actions 
  const onKeyDown = (e) => {
    // If emplty retun blank 
    if (!visible.length) return;
    // Scroll down using keys 
    if (e.key === "ArrowDown") { e.preventDefault(); setOpen(true); setActive((i) => (i + 1) % visible.length); }
    // Scroll up using keys 
    else if (e.key === "ArrowUp") { e.preventDefault(); setActive((i) => (i - 1 + visible.length) % visible.length); }
    // Select name 
    else if (e.key === "Enter") { e.preventDefault(); pick(visible[active]); }
    // Exit Search
    else if (e.key === "Escape") setOpen(false);
  };

  // Display Search Results if true 
  const showList = open && term.trim().length >= 2;

  return (
    <div className="relative">
      <Icon name="search" size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted" />
      <input
        id={id}
        value={term}
        onChange={(e) => { setTerm(e.target.value); setOpen(true); setActive(0); }}
        onFocus={() => setOpen(true)}
        onBlur={() => setTimeout(() => setOpen(false), 120)} // let clicks land first
        onKeyDown={onKeyDown}
        placeholder={placeholder}
        autoFocus={autoFocus}
        autoComplete="off"
        role="combobox"
        aria-expanded={showList}
        aria-controls={`${id}-list`}
        className={cx(inputClass(invalid), "pl-9")}
      />
      {showList && (
        <ul id={`${id}-list`} role="listbox" className="absolute z-20 mt-1 max-h-72 w-full overflow-auto rounded-lg border border-line bg-surface py-1 shadow-lg">
          {loading && <li className="px-3.5 py-2 text-sm text-muted">Searching…</li>}
          {!loading && !visible.length && <li className="px-3.5 py-2 text-sm text-muted">No users found</li>}
          {!loading && visible.map((u, i) => (
            <li
              key={u.id}
              role="option"
              aria-selected={i === active}
              onMouseDown={(e) => { e.preventDefault(); pick(u); }}
              onMouseEnter={() => setActive(i)}
              className={cx("flex cursor-pointer flex-col px-3.5 py-2", i === active && "bg-surface-sunk")}
            >
              <span className="text-[15px] text-ink">{fullName(u) || u.id}</span>
              <span className="text-[13px] text-muted">@{u.id} · {u.email}</span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}