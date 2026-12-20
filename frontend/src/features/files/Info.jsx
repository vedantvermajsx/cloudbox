/**
 * Definition list displaying key asset metadata (type, size, upload date, owner).
 */

import { CAT } from "../../components/ui";
import { date, size } from "../../utils";

export const Info = ({ a, shared }) => (
  <dl className="space-y-3 text-sm">
    {[
      [
        "Type",
        a.category === "application"
          ? "Application (APK)"
          : a.category === "archive"
            ? "ZIP Archive"
            : CAT[a.category]?.label,
      ],
      ["Size", size(a.size)],
      ["Uploaded", date(a.createdAt)],
      ...(shared ? [] : [["Owner", "You"]]),
    ].map(([k, v]) => (
      <div key={k} className="grid grid-cols-[6rem_1fr] gap-2">
        <dt className="text-slate-500">{k}</dt>
        <dd className="font-medium">{v}</dd>
      </div>
    ))}
  </dl>
);
