/**
 * Circular user avatar displaying a micro profile photo when set,
 * falling back to an initial badge generated from the display name.
 */

import { useEffect, useState } from "react";

export function Avatar({ name = "?", src, className = "size-9 text-sm" }) {
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    setFailed(false);
  }, [src]);

  if (src && !failed) {
    return (
      <img
        src={src}
        alt=""
        onError={() => setFailed(true)}
        className={`shrink-0 rounded-full bg-blue-100 object-cover ${className}`}
      />
    );
  }
  return (
    <span
      aria-hidden
      className={`grid shrink-0 place-items-center rounded-full bg-blue-100 font-semibold text-brand ${className}`}
    >
      {name[0]?.toUpperCase()}
    </span>
  );
}
