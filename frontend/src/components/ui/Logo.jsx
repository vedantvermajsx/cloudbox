/**
 * CloudBox brand logo mark and wordmark component.
 */

import { Cloud } from "lucide-react";

export const Logo = ({ className = "" }) => (
  <span
    className={`inline-flex items-center gap-1.5 text-lg font-semibold tracking-tight ${className}`}
  >
    <Cloud className="size-6 fill-brand text-brand" aria-hidden />
    CloudBox
  </span>
);
