/**
 * Modal dialog for toggling an asset's public/private visibility and creating or revoking expiring share links.
 */

import { useState } from "react";
import { Globe, Lock } from "lucide-react";
import { api } from "../../services";
import {
  CloseBtn,
  Modal,
  Note,
  Spinner,
  Thumb,
  useBusy,
  useLoad,
} from "../../components/ui";
import { size, until } from "../../utils";
import { CopyBtn } from "./CopyBtn";

export function ShareModal({ a, onBack }) {
  const links = useLoad("/links"),
    [hours, setHours] = useState(24),
    [vis, setVis] = useState(a.visibility),
    [pubUrl, setPubUrl] = useState(a.publicUrl),
    [msg, setMsg] = useState({});
  const [busy, run] = useBusy();
  const call = (key, path, method, body) =>
    run(key, async () => {
      setMsg({});
      try {
        const res = await api(path, { method, body });
        if (body?.visibility) {
          setVis(body.visibility);
          setPubUrl(res?.publicUrl);
        }
        await links.reload();
      } catch (e) {
        setMsg({ error: e.message });
      }
    });
  const mine = links.data?.items.filter((l) => l.assetId === a._id) || [];
  return (
    <Modal onClose={onBack} label="Share link">
      <div className="space-y-6 p-5 sm:space-y-5 sm:p-6">
        <div className="flex items-start">
          <div>
            <h1 className="text-lg font-semibold">Share Link</h1>
            <p className="text-sm text-slate-500">
              {vis === "public"
                ? "Anyone with the public link can open this file."
                : "Create a temporary link to share this file."}
            </p>
          </div>
          <span className="ml-auto">
            <CloseBtn onClick={onBack} />
          </span>
        </div>
        <div className="flex items-center gap-3 rounded-xl bg-slate-50 p-3">
          <Thumb a={a} />
          <div className="min-w-0">
            <p className="truncate text-sm font-semibold">{a.originalName}</p>
            <p className="text-xs text-slate-500">{size(a.size)}</p>
          </div>
        </div>
        <div>
          <p className="mb-2 text-sm font-semibold">Visibility</p>
          <div
            className="grid grid-cols-2 gap-2"
            role="group"
            aria-label="Visibility"
          >
            {[
              ["public", Globe],
              ["private", Lock],
            ].map(([v, I]) => (
              <button
                key={v}
                aria-pressed={vis === v}
                disabled={!!busy}
                onClick={() =>
                  call(v, `/assets/${a._id}`, "PATCH", { visibility: v })
                }
                className={`flex items-center justify-center gap-2 rounded-lg border px-3 py-2 text-sm font-medium capitalize transition-colors ${vis === v ? "border-blue-200 bg-blue-50 text-brand" : "border-slate-200 text-slate-600 hover:bg-slate-50"}`}
              >
                {busy === v ? <Spinner /> : <I className="size-4" />}
                {v}
              </button>
            ))}
          </div>
        </div>
        {vis === "private" && (
          <>
          <label className="block text-sm font-semibold">
            Expiration
            <select
              className="field mt-2 font-normal"
              value={hours}
              onChange={(e) => setHours(+e.target.value)}
            >
              <option value={1}>1 hour</option>
              <option value={24}>1 day</option>
              <option value={168}>7 days</option>
            </select>
          </label>
          <button
            className="btn w-full"
            disabled={!!busy}
            onClick={() =>
              call("create", `/assets/${a._id}/links`, "POST", {
                expiresIn: hours * 3600,
              })
            }
          >
            {busy === "create" && <Spinner />}Create link
          </button>
          </>
        )}
        <div>
          <p className="mb-2 text-sm font-semibold">Active links</p>
          <Note error={msg.error} />
          <ul className="space-y-2 text-xs">
            {vis === "public" && (
              <li className="flex items-center gap-2 rounded-lg border border-slate-100 p-2.5">
                <div className="min-w-0 flex-1">
                  <a
                    className="block truncate text-brand"
                    href={pubUrl}
                    target="_blank"
                    rel="noreferrer"
                  >
                    {pubUrl}
                  </a>
                  <span className="text-slate-500">Public, never expires</span>
                </div>
                {pubUrl && <CopyBtn text={pubUrl} />}
              </li>
            )}
            {mine.map((l) => (
              <li
                key={l._id}
                className="flex items-center gap-2 rounded-lg border border-slate-100 p-2.5"
              >
                <div className="min-w-0 flex-1">
                  <a
                    className="block truncate text-brand"
                    href={l.url}
                    target="_blank"
                    rel="noreferrer"
                  >
                    {l.url || "Address shown only when created"}
                  </a>
                  <span className="text-slate-500">{until(l.expiresAt)}</span>
                </div>
                {l.url && <CopyBtn text={l.url} />}
                <button
                  className="inline-flex items-center gap-1 font-medium text-red-500 hover:underline disabled:opacity-50"
                  disabled={!!busy}
                  onClick={() => call(l._id, `/links/${l._id}`, "DELETE")}
                >
                  {busy === l._id && <Spinner className="size-3" />}Revoke
                </button>
              </li>
            ))}
            {!mine.length && vis !== "public" && (
              <li className="text-slate-500">No active links yet.</li>
            )}
          </ul>
        </div>
      </div>
    </Modal>
  );
}