import MuiSwitch from "@mui/material/Switch";
import FormControlLabel from "@mui/material/FormControlLabel";

export default function Switch({ label, hint, checked, disabled, onChange }) {
  return (
    <FormControlLabel
      labelPlacement="start"
      disabled={disabled}
      disableTypography
      sx={{ m: 0, width: "100%", justifyContent: "space-between", gap: 2 }}
      label={
        <span className="flex flex-col">
          <span className="text-sm font-medium text-ink">{label}</span>
          {hint && <span className="text-xs text-muted">{hint}</span>}
        </span>
      }
      control={
        <MuiSwitch
          checked={checked}
          onChange={(e) => onChange(e.target.checked)}
          sx={{
            "& .MuiSwitch-switchBase.Mui-checked": { color: "var(--crimson)" },
            "& .MuiSwitch-switchBase.Mui-checked + .MuiSwitch-track": { backgroundColor: "var(--crimson)" },
          }}
        />
      }
    />
  );
}