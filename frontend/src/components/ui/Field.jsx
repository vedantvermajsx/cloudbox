/**
 * Labeled form input with an optional show/hide toggle for password fields.
 */

import { useState } from "react";
import { Eye, EyeOff } from "lucide-react";

export function Field({ label, type, ...p }) {
  const [show, setShow] = useState(false),
    pw = type === "password";
  return (
    <label className="block text-sm font-semibold">
      {label}
      <span className="relative mt-1.5 block">
        <input
          className={`field font-normal ${pw ? "pr-10" : ""}`}
          required
          type={pw && show ? "text" : type}
          {...p}
        />
        {pw && (
          <button
            type="button"
            aria-label={show ? "Hide password" : "Show password"}
            onClick={() => setShow(!show)}
            className="absolute inset-y-0 right-2 grid w-8 place-items-center text-slate-400 hover:text-ink"
          >
            {show ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
          </button>
        )}
      </span>
    </label>
  );
}
