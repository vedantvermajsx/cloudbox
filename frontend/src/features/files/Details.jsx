/**
 * Asset detail modal displaying media previews (with zoom/quality switching and conversion),
 * metadata, inline rename, download, sharing, and delete confirmation.
 */

import { useState } from "react";
import {
  useNavigate,
  useOutletContext,
  useParams,
  useSearchParams,
} from "react-router-dom";
import { Download, Pencil, Share2, Trash2, ZoomIn, ZoomOut } from "lucide-react";
import { api } from "../../services";
import {
  CAT,
  CloseBtn,
  ConfirmDialog,
  Menu,
  Modal,
  Note,
  SkeletonRows,
  Spinner,
  Thumb,
  useBusy,
  useLoad,
} from "../../components/ui";
import { refreshUsage, size } from "../../utils";
import { Convert } from "./Convert";
import { Info } from "./Info";
import { Preview } from "./Preview";
import { ShareModal } from "./ShareModal";
import { Status } from "./Status";
import { saveFile } from "./saveFile";

export function Details() {
  const { id } = useParams(),
    nav = useNavigate(),
    [params, setParams] = useSearchParams(),
    ctx = useOutletContext();
  const { data: a, error, reload } = useLoad(`/assets/${id}`);
  const [busy, lock] = useBusy();
  const [zoom, setZoom] = useState(1),
    [rename, setRename] = useState(false),
    [msg, setMsg] = useState({}),
    [askDel, setAskDel] = useState(false),
    [imgQ, setImgQ] = useState(null);
  const close = () => {
    const next = new URLSearchParams();
    if (params.get("q")) next.set("q", params.get("q"));
    if (params.get("semantic") === "1") next.set("semantic", "1");
    const qs = next.toString();
    nav("/files" + (qs ? `?${qs}` : ""));
  };
  if (!a)
    return (
      <Modal onClose={close} label="File">
        <div className="p-8">
          {error ? <Note error={error} /> : <SkeletonRows n={2} />}
        </div>
      </Modal>
    );
  if (params.get("share"))
    return (
      <ShareModal
        a={a}
        onBack={() => {
          params.delete("share");
          setParams(params);
          reload();
        }}
      />
    );
  const run = (key, fn) =>
    lock(key, async () => {
      setMsg({});
      try {
        await fn();
      } catch (e) {
        setMsg({ error: e.message });
      }
    });
  const del = () => setAskDel(true);
  const confirmDel = () => {
    setAskDel(false);
    run("delete", async () => {
      await api(`/assets/${id}`, { method: "DELETE" });
      ctx.reload();
      refreshUsage();
      close();
    });
  };
  const confirmEl = askDel && (
    <ConfirmDialog
      title="Delete this file?"
      message={`"${a.originalName}" will be permanently deleted and its sharing links will stop working.`}
      onConfirm={confirmDel}
      onCancel={() => setAskDel(false)}
    />
  );
  const dl = () =>
    run("download", async () => {
      saveFile((await api(`/assets/${id}/download`)).url, a.originalName);
    });
  const imgQuality =
    a.category === "image" && a.qualities?.length
      ? [{ label: "Original", url: a.url }, ...a.qualities]
      : null;
  const chosen = imgQuality?.find((o) => o.label === imgQ);
  const displayAsset = chosen ? { ...a, url: chosen.url } : a;
  const media = ["image", "video", "audio"].includes(a.category) && a.url,
    c = CAT[a.category];
  const title = rename ? (
    <form
      className="flex min-w-0 flex-1 gap-2"
      onSubmit={(e) => {
        e.preventDefault();
        const name = new FormData(e.target).get("name");
        run("rename", async () => {
          await api(`/assets/${id}`, {
            method: "PATCH",
            body: { originalName: name },
          });
          await reload();
          ctx.reload();
          setRename(false);
        });
      }}
    >
      <input
        name="name"
        autoFocus
        aria-label="Filename"
        className="field !py-1.5"
        defaultValue={a.originalName}
        required
      />
      <button className="btn !py-1.5" disabled={!!busy}>
        {busy === "rename" && <Spinner />}Save
      </button>
    </form>
  ) : (
    <h1 className="min-w-0 flex-1 truncate font-semibold">{a.originalName}</h1>
  );
  const menu = (
    <Menu label="More actions">
      <button onClick={() => setParams({ share: 1 })}>
        <Share2 className="size-4" />
        Share
      </button>
      <button onClick={() => setRename(true)}>
        <Pencil className="size-4" />
        Rename
      </button>
      <hr />
      <button className="text-red-600" onClick={del}>
        <Trash2 className="size-4" />
        Delete
      </button>
    </Menu>
  );
  if (media)
    return (
      <Modal onClose={close} wide label={a.originalName}>
        <div className="flex items-center gap-3 px-5 pt-4 pb-3">
          <Thumb a={a} />
          {title}
          <span className="text-xs font-medium text-brand max-sm:hidden">
            {size(displayAsset.size)}
          </span>
          {menu}
          <CloseBtn onClick={close} />
        </div>
        <div className="px-5">
          <Preview a={displayAsset} zoom={zoom} />
        </div>
        {imgQuality && (
          <div className="flex flex-wrap items-center gap-1.5 px-5 pt-3 text-xs">
            <span className="font-medium text-slate-500">Quality:</span>
            {imgQuality.map((o) => (
              <button
                key={o.label}
                type="button"
                onClick={() => setImgQ(o.label)}
                className={`rounded-md border px-2 py-1 font-medium transition-colors ${
                  (o.label === "Original" && !imgQ) || o.label === imgQ
                    ? "border-brand bg-blue-50 text-brand"
                    : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
                }`}
              >
                {o.label}
              </button>
            ))}
          </div>
        )}
        <div className="flex items-center gap-2 px-5 py-4">
          <span className="badge">
            <c.Icon className="size-3.5" />
            {c.label}
          </span>
          {a.category === "image" && (
            <div className="ml-auto flex gap-1">
              {[
                [ZoomOut, "Zoom out", -0.5],
                [ZoomIn, "Zoom in", 0.5],
              ].map(([I, l, dz]) => (
                <button
                  key={l}
                  className="icon-btn"
                  aria-label={l}
                  onClick={() =>
                    setZoom((z) => Math.min(3, Math.max(1, z + dz)))
                  }
                >
                  <I className="size-[18px]" />
                </button>
              ))}
            </div>
          )}
          <button
            className={`btn2 ${a.category === "image" ? "" : "ml-auto"}`}
            disabled={!!busy}
            onClick={dl}
          >
            {busy === "download" ? (
              <Spinner />
            ) : (
              <Download className="size-4" />
            )}
            Download
          </button>
        </div>
        {(a.category === "image" || a.category === "video") && (
          <Convert
            assetId={a._id}
            category={a.category}
            existing={(a.qualities || []).map((q) => q.label)}
          />
        )}
        <div className="px-5 pb-4">
          <Note error={msg.error} />
        </div>
        {confirmEl}
      </Modal>
    );
  return (
    <Modal onClose={close} label={a.originalName}>
      <div className="flex items-start gap-4 p-5 sm:p-6">
        <Thumb a={a} big />
        <div className="min-w-0 flex-1 pt-1">
          {title}
          <p className="mt-0.5 text-sm text-slate-500">{size(a.size)}</p>
        </div>
        {menu}
        <CloseBtn onClick={close} />
      </div>
      <div className="space-y-6 border-t border-slate-100 p-5 sm:space-y-5 sm:p-6">
        <Info a={a} />
        <Status s={a.status} />
        <div className="grid grid-cols-2 gap-3">
          <button className="btn" disabled={!!busy} onClick={dl}>
            {busy === "download" ? (
              <Spinner />
            ) : (
              <Download className="size-4" />
            )}
            Download
          </button>
          <button className="btn-danger" disabled={!!busy} onClick={del}>
            {busy === "delete" && <Spinner />}Delete
          </button>
        </div>
        <Note error={msg.error} />
      </div>
      {confirmEl}
    </Modal>
  );
}
