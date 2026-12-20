/**
 * Media preview dispatcher rendering zoomable images, VideoPlayer, or AudioPlayer.
 */

import { FadeImg } from "../../components/ui";
import { AudioPlayer } from "./AudioPlayer";
import { VideoPlayer } from "./VideoPlayer";

export function Preview({ a, zoom = 1 }) {
  if (a.url && a.category === "image")
    return (
      <div className="max-h-[60vh] overflow-auto rounded-xl bg-slate-100">
        <FadeImg
          src={a.url}
          alt={a.originalName}
          wrapClass="min-h-40"
          style={{ width: `${zoom * 100}%`, maxWidth: "none" }}
          className="block"
        />
      </div>
    );
  if (a.url && a.category === "video") return <VideoPlayer a={a} />;
  if (a.url && a.category === "audio") return <AudioPlayer a={a} />;
  return null;
}
