/**
 * Appearance theme selector allowing users to switch between Light, Dark, and System modes.
 */

import { Monitor, Moon, Sun } from "lucide-react";
import { setTheme, useTheme } from "../../theme";

export function ThemePicker() {
  const { mode } = useTheme();
  return (
    <fieldset>
      <legend className="mb-2 text-sm font-semibold">Theme</legend>
      <div className="grid max-w-md grid-cols-3 gap-2">
        {[
          ["light", "Light", Sun],
          ["dark", "Dark", Moon],
          ["system", "System", Monitor],
        ].map(([m, label, I]) => (
          <button
            key={m}
            type="button"
            aria-pressed={mode === m}
            onClick={() => setTheme(m)}
            className={`flex flex-col items-center gap-2 rounded-lg border px-3 py-3 text-sm font-medium transition-colors ${mode === m ? "border-brand bg-blue-50 text-brand" : "border-slate-200 text-slate-600 hover:border-slate-300 hover:bg-slate-50"}`}
          >
            <I className="size-5" />
            {label}
          </button>
        ))}
      </div>
    </fieldset>
  );
}
