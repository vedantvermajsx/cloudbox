/**
 * Dedicated upload page combining the DropZone, FolderPicker, and live UploadList queue.
 */

import { Link } from "react-router-dom";
import { CloudUpload } from "lucide-react";
import { DropZone, FolderPicker, UploadList } from "../uploads";
import { PageHead } from "./PageHead";

export function Upload() {
  return (
    <>
      <PageHead
        title="Upload"
        sub="Images, videos, music, APK and ZIP files. Up to 100 MB per day."
      />
      <DropZone className="bg-slate-50 py-14 text-center text-slate-400 hover:bg-slate-100 hover:text-slate-600 [&>b]:text-ink">
        <CloudUpload className="mx-auto size-16 text-brand" strokeWidth={1.5} />
        <b className="mt-3 block text-xl">Drop files or folders here</b>
        <span className="btn mx-auto mt-5 w-40">Choose files</span>
      </DropZone>
      <FolderPicker className="btn2 mx-auto w-fit" />
      <p className="-mt-2 text-center text-xs text-slate-500">
        Folders are compressed into a single ZIP file before uploading.
      </p>
      <UploadList />
      <p className="text-center text-sm">
        <Link className="link" to="/files">
          View your files
        </Link>
      </p>
    </>
  );
}
