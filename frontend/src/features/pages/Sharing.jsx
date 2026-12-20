/**
 * Shared links management page listing active temporary links with copy and revoke actions.
 */

import { useState } from "react";
import { Copy, Share2 } from "lucide-react";
import { api } from "../../services";
import {
  ConfirmDialog,
  Note,
  SkeletonRows,
  Spinner,
  useBusy,
  useLoad,
} from "../../components/ui";
import { copy, refreshUsage, until } from "../../utils";
import { PageHead } from "./PageHead";

export function Sharing() {
  const { data, error, reload } = useLoad("/links"),
    [fail, setFail] = useState("");
  const [busy, run] = useBusy(),
    [ask, setAsk] = useState(null);
  const revoke = (id) => setAsk(id);
  const doRevoke = () => {
    const id = ask;
    setAsk(null);
    run(id, async () => {
      try {
        await api(`/links/${id}`, { method: "DELETE" });
        await reload();
        refreshUsage();
      } catch (e) {
        setFail(e.message);
      }
    });
  };
  return (
    <>
      <PageHead
        title="Shared links"
        sub="Temporary links you’ve created to share files."
      />
      <Note error={error || fail}>
        {data &&
          !data.items.length &&
          "No links yet. Open a file and choose Share to create one."}
      </Note>
      {ask && (
        <ConfirmDialog
          title="Revoke this link?"
          message="Anyone using it will lose access to the file."
          confirmLabel="Revoke link"
          onConfirm={doRevoke}
          onCancel={() => setAsk(null)}
        />
      )}
      {!data && !error && <SkeletonRows n={3} />}
      {data?.items.map((l) => (
        <div
          key={l._id}
          className="card card-hover flex flex-wrap items-center gap-3 !py-4"
        >
          <span className="grid size-10 place-items-center rounded-lg bg-blue-50 text-brand">
            <Share2 className="size-5" />
          </span>
          <div className="min-w-0 flex-1">
            <p className="truncate font-medium">{l.assetName}</p>
            <p className="truncate text-sm text-brand">
              {l.url || "Address shown only when created"}
            </p>
            <p className="text-xs text-slate-500">{until(l.expiresAt)}</p>
          </div>
          {l.url && (
            <button className="btn2 !px-3" onClick={() => copy(l.url)}>
              <Copy className="size-4" />
              Copy
            </button>
          )}
          <button
            className="btn-danger"
            disabled={!!busy}
            onClick={() => revoke(l._id)}
          >
            {busy === l._id && <Spinner />}Revoke
          </button>
        </div>
      ))}
    </>
  );
}
