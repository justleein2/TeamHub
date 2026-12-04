import { useId } from "react";
import FormControl from "@mui/material/FormControl";
import InputLabel from "@mui/material/InputLabel";
import MenuItem from "@mui/material/MenuItem";
import MuiSelect from "@mui/material/Select";

// MUI dropdown styled with the app's CSS variables, so it follows light/dark mode
export default function Select({ label, value, options, onChange, fullWidth = true }) {
  const id = useId();
  const labelId = `${id}-label`;

  return (
    <FormControl
      fullWidth={fullWidth}
      size="small"
      sx={{
        "& .MuiInputLabel-root": { color: "var(--muted)" },
        "& .MuiInputLabel-root.Mui-focused": { color: "var(--crimson-ink)" },
        "& .MuiOutlinedInput-root": {
          color: "var(--ink)",
          backgroundColor: "var(--surface)",
          borderRadius: "8px",
          fontSize: "14px",
        },
        "& .MuiOutlinedInput-notchedOutline": { borderColor: "var(--line)" },
        "& .MuiOutlinedInput-root:hover .MuiOutlinedInput-notchedOutline": { borderColor: "var(--muted)" },
        "& .MuiOutlinedInput-root.Mui-focused .MuiOutlinedInput-notchedOutline": {
          borderColor: "var(--crimson)",
        },
        "& .MuiSelect-icon": { color: "var(--muted)" },
      }}
    >
      <InputLabel id={labelId}>{label}</InputLabel>
      <MuiSelect
        labelId={labelId}
        id={id}
        value={value}
        label={label}
        onChange={(e) => onChange(e.target.value)}
        MenuProps={{
          slotProps: {
            paper: {
              sx: {
                mt: 0.5,
                color: "var(--ink)",
                backgroundColor: "var(--surface)",
                border: "1px solid var(--line)",
                "& .MuiMenuItem-root": { fontSize: "14px" },
                "& .MuiMenuItem-root:hover": { backgroundColor: "var(--surface-sunk)" },
                "& .MuiMenuItem-root.Mui-selected, & .MuiMenuItem-root.Mui-selected:hover": {
                  backgroundColor: "var(--surface-sunk)",
                  color: "var(--crimson-ink)",
                  fontWeight: 600,
                },
              },
            },
          },
        }}
      >
        {options.map((o) => (
          <MenuItem key={o.value} value={o.value}>
            {o.label}
          </MenuItem>
        ))}
      </MuiSelect>
    </FormControl>
  );
}