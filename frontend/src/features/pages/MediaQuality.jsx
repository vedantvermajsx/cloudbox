/**
 * Settings section for choosing default background image and video conversion sizes for new uploads.
 */

import { useState } from "react";
import { api } from "../../services";
import { useAuth } from "../../context/AuthContext";
import { Note, Spinner, useBusy } from "../../components/ui";

// Predefined sizes the backend can generate; keep in sync with transformationService presets.
const IMAGE_PRESETS = [640, 1280, 1920];
const VIDEO_PRESETS = [360, 480, 720, 1080];

export function MediaQuality() {
  const { user, setUser } = useAuth(),
    [busy, run] = useBusy(),
    [msg, setMsg] = useState({});
  const [sel, setSel] = useState(() => ({
    image: user.settings?.image ?? [IMAGE_PRESETS[0]],
    video: user.settings?.video ?? [VIDEO_PRESETS[0]],
  }));
  const toggle = (cat, n) =>
    setSel((s) => ({
      ...s,
      [cat]: s[cat].includes(n)
        ? s[cat].filter((x) => x !== n)
        : [...s[cat], n].sort((a, b) => a - b),
    }));
  const save = () =>
    run("quality", async () => {
      try {
        const d = await api("/users/me/settings", {
          method: "PATCH",
          body: sel,
        });
        setUser({ ...user, settings: d.settings });
        setMsg({ text: "Quality settings saved" });
      } catch (e) {
        setMsg({ error: e.message });
      }
    });
  const group = (cat, legend, options, unit) => (
    <fieldset>
      <legend className="mb-2 text-sm font-semibold">{legend}</legend>
      <div className="flex flex-wrap gap-2">
        {options.map((n) => (
          <button
            key={n}
            type="button"
            aria-pressed={sel[cat].includes(n)}
            onClick={() => toggle(cat, n)}
            className={`rounded-lg border px-3 py-2 text-sm font-medium tabular-nums transition-colors ${sel[cat].includes(n) ? "border-brand bg-blue-50 text-brand" : "border-slate-200 text-slate-600 hover:border-slate-300 hover:bg-slate-50"}`}
          >
            {n}
            {unit}
          </button>
        ))}
      </div>
    </fieldset>
  );
  return (
    <div className="max-w-md space-y-6">
      <p className="text-sm text-slate-500">
        Pick the sizes generated for every new upload. Micro and thumbnail
        previews are always created first; the sizes you pick are built in the
        background.
      </p>
      {group("image", "Image sizes", IMAGE_PRESETS, "px")}
      {group("video", "Video sizes", VIDEO_PRESETS, "p")}
      <button className="btn" disabled={!!busy} onClick={save}>
        {busy && <Spinner />}Save quality settings
      </button>
      <Note error={msg.error}>{msg.text}</Note>
    </div>
  );
}
