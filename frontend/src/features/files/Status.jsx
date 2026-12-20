/**
 * Status badge showing an asset's processing state (e.g., "Ready").
 */

import { Check } from "lucide-react";

export const Status = ({ s }) => (
  <span
    className={`badge capitalize ${s === "ready" ? "!bg-emerald-50 !text-emerald-600" : ""}`}
  >
    {s === "ready" && <Check className="size-3.5" />}
    {s === "ready" ? "Ready" : s}
  </span>
);
