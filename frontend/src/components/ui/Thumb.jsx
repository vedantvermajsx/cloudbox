/**
 * Asset thumbnail component displaying a preview image when available,
 * or a category-colored icon tile otherwise.
 */

import { CAT } from "./cat";
import { FadeImg } from "./FadeImg";

export const Thumb = ({ a, big }) => {
  const c = CAT[a.category] || CAT.archive,
    s = big ? "size-14 rounded-lg" : "size-10 rounded-lg";
  const src =
    (big ? a.thumbUrl : a.microUrl) ||
    a.thumbUrl ||
    (a.category === "image" ? a.url : "");
  return (a.category === "image" || a.category === "video") && src ? (
    <FadeImg
      src={src}
      alt=""
      loading="lazy"
      decoding="async"
      wrapClass={`${s} shrink-0 overflow-hidden`}
      className="size-full object-cover"
    />
  ) : (
    <span className={`grid ${s} shrink-0 place-items-center ${c.tile}`}>
      <c.Icon className={big ? "size-8" : "size-5"} />
    </span>
  );
};
