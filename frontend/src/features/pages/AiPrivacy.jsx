/**
 * Settings section for opting in/out of AI content analysis ("Search by meaning").
 * Off by default; disabling removes stored tags, embeddings, and extracted text without deleting files.
 */

import { useState } from "react";
import { api } from "../../services";
import { useAuth } from "../../context/AuthContext";
import { Note, useBusy } from "../../components/ui";

export function AiPrivacy() {
  const { user, setUser } = useAuth(),
    [busy, run] = useBusy(),
    [msg, setMsg] = useState({});
  const on = user.settings?.aiContentAccess === true;
  const flip = () =>
    run("ai", async () => {
      try {
        const d = await api("/users/me/settings", {
          method: "PATCH",
          body: { aiContentAccess: !on },
        });
        setUser({ ...user, settings: d.settings });
        setMsg({
          text: !on
            ? "On. New files will be tagged as they upload."
            : "Off. Stored tags and search data were removed.",
        });
      } catch (e) {
        setMsg({ error: e.message });
      }
    });
  return (
    <div className="max-w-md space-y-5">
      <p className="text-sm text-slate-500">
        Search your files by what’s in them, not just their name.
      </p>
      <label className="flex items-start gap-3 rounded-lg border border-slate-200 p-3 text-sm">
        <input
          type="checkbox"
          className="mt-0.5 size-4 accent-brand"
          checked={on}
          disabled={!!busy}
          onChange={flip}
        />
        <span>
          <b className="block">Search by meaning</b>
          <span className="text-slate-500">
            Analyse images, videos and documents on this device to add tags, so
            you can describe what you’re looking for. Off by default.
          </span>
        </span>
      </label>
      <ul className="space-y-1.5 text-xs text-slate-500">
        <li>
          • Only your own files are analysed, and only while this is on.
        </li>
        <li>
          • Turning it off deletes the stored tags, embeddings and text. Your
          files are never deleted.
        </li>
        <li>
          • Safety scanning always runs and can’t be turned off: flagged files
          ask you to review before sharing.
        </li>
      </ul>
      <Note error={msg.error}>{msg.text}</Note>
    </div>
  );
}
