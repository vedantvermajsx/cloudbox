/**
 * Spinning loader icon component.
 */

import { Loader2 } from "lucide-react";

export const Spinner = ({ className = "size-4" }) => (
  <Loader2 className={`${className} animate-spin`} aria-hidden />
);
