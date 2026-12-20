/**
 * Standard icon button used to dismiss modals and panels.
 */

import { X } from "lucide-react";

export const CloseBtn = ({ onClick }) => (
  <button className="icon-btn" aria-label="Close" onClick={onClick}>
    <X className="size-5" />
  </button>
);
