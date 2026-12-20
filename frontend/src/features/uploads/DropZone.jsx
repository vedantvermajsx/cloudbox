/**
 * Drag-and-drop and click-to-browse file upload target.
 * Accepts loose files and folders and navigates to `/upload` when dropped from another page.
 */

import { useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { TYPES } from "../../utils";
import { stageFiles } from "./engine";
import { takeDropped } from "./folderPack";

export function DropZone({ className = "", children }) {
  const [over, setOver] = useState(false);
  const nav = useNavigate(),
    { pathname } = useLocation();
  const pick = (files) => {
    if (!files?.length) return;
    stageFiles(files);
    if (pathname !== "/upload") nav("/upload");
  };
  return (
    <label
      className={`drop relative block cursor-pointer overflow-hidden rounded-lg outline-none transition-colors ${over ? "over" : ""} ${className}`}
      onDragOver={(e) => {
        e.preventDefault();
        setOver(true);
      }}
      onDragLeave={() => setOver(false)}
      onDrop={(e) => {
        e.preventDefault();
        setOver(false);
        if (pathname !== "/upload") nav("/upload");
        takeDropped(e.dataTransfer);
      }}
    >
      <svg className="dash" aria-hidden>
        <rect width="100%" height="100%" rx="8" />
      </svg>
      {children}
      <input
        type="file"
        multiple
        className="sr-only"
        accept={Object.values(TYPES)
          .join(" ")
          .split(" ")
          .map((e) => "." + e)
          .join()}
        onChange={(e) => {
          pick(e.target.files);
          e.target.value = "";
        }}
      />
    </label>
  );
}
