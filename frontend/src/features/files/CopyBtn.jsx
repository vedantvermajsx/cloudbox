/**
 * Small button that copies text to the clipboard and briefly displays a checkmark.
 */

import { useState } from "react";
import { Check, Copy } from "lucide-react";
import { copy } from "../../utils";

export function CopyBtn({ text }) {
  const [ok, setOk] = useState(false);
  return (
    <button
      className="icon-btn !size-7 shrink-0"
      aria-label="Copy link"
      onClick={() => {
        copy(text);
        setOk(true);
        setTimeout(() => setOk(false), 1500);
      }}
    >
      {ok ? (
        <Check className="size-4 text-emerald-500" />
      ) : (
        <Copy className="size-4" />
      )}
    </button>
  );
}
