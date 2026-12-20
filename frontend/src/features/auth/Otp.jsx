/**
 * Five single-digit OTP input boxes supporting typing, backspace navigation, and paste.
 */

import { useRef } from "react";

export function Otp({ value = "", onChange, verifying = false }) {
  const refs = useRef([]);
  const set = (i, ch) => {
    const d = value.padEnd(5, " ").split("");
    d[i] = ch || " ";
    onChange(d.join("").replace(/ +$/, "").replace(/ /g, ""));
  };
  return (
    <div
      className="flex justify-center gap-2.5"
      role="group"
      aria-label="5-digit code"
    >
      {[0, 1, 2, 3, 4].map((i) => (
        <input
          key={i}
          ref={(el) => (refs.current[i] = el)}
          inputMode="numeric"
          autoComplete={i ? "off" : "one-time-code"}
          maxLength={1}
          aria-label={`Digit ${i + 1}`}
          aria-busy={verifying}
          className={`field !size-12 !p-0 text-center !text-xl font-semibold ${
            verifying
              ? "!border-emerald-500 !bg-emerald-50 !text-emerald-600"
              : ""
          }`}
          value={value[i] || ""}
          onChange={(e) => {
            const ch = e.target.value.replace(/\D/g, "").slice(-1);
            set(i, ch);
            if (ch) refs.current[i + 1]?.focus();
          }}
          onKeyDown={(e) => {
            if (e.key === "Backspace" && !value[i])
              refs.current[i - 1]?.focus();
          }}
          onPaste={(e) => {
            const t = e.clipboardData
              .getData("text")
              .replace(/\D/g, "")
              .slice(0, 5);
            if (t) {
              e.preventDefault();
              onChange(t);
              refs.current[Math.min(t.length, 4)]?.focus();
            }
          }}
        />
      ))}
    </div>
  );
}
