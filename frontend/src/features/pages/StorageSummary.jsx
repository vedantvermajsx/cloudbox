/**
 * Compact storage usage summary shown inside the Settings → Storage tab.
 */

import { Link } from "react-router-dom";
import { useLoad } from "../../components/ui";
import { size } from "../../utils";
import { StorageBar } from "./StorageBar";

export function StorageSummary() {
  const { data: u } = useLoad("/usage");
  if (!u) return null;
  return (
    <div className="max-w-md space-y-3 text-sm">
      <p>
        <b>{size(u.storedBytes)}</b> of {size(u.totalBytes).replace(".00", "")}{" "}
        used
      </p>
      <StorageBar value={u.storedBytes} max={u.totalBytes} />
      <Link className="link inline-block" to="/storage">
        See full breakdown
      </Link>
    </div>
  );
}
