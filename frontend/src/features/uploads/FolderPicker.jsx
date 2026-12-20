/**
 * Button-style label wrapping a webkitdirectory file input to pick and compress a folder.
 */

import { useLocation, useNavigate } from "react-router-dom";
import { FolderUp } from "lucide-react";
import { pickFolder } from "./folderPack";

export function FolderPicker({
  className = "btn2",
  label = "Upload a folder",
}) {
  const nav = useNavigate(),
    { pathname } = useLocation();
  return (
    <label className={`${className} cursor-pointer`}>
      <FolderUp className="size-4" />
      {label}
      <input
        type="file"
        className="sr-only"
        multiple
        webkitdirectory=""
        directory=""
        onChange={(e) => {
          const list = [...e.target.files];
          e.target.value = "";
          if (!list.length) return;
          pickFolder(list);
          if (pathname !== "/upload") nav("/upload");
        }}
      />
    </label>
  );
}
