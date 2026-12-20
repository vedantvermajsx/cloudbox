/**
 * Upload a file directly to a presigned URL via XMLHttpRequest,
 * reporting percentage progress and supporting cancellation via AbortSignal.
 */

export const put = (url, file, onProgress, signal) =>
  new Promise((ok, fail) => {
    if (!url) {
      onProgress(100);
      return ok();
    }
    const x = new XMLHttpRequest();
    x.open("PUT", url);
    x.setRequestHeader("Content-Type", file.type || "application/octet-stream");
    x.upload.onprogress = (e) =>
      onProgress(Math.round((e.loaded / e.total) * 100));
    x.onload = () => (x.status < 300 ? ok() : fail(new Error("Upload failed")));
    x.onerror = () => fail(new Error("Network error during upload"));
    x.onabort = () => fail(new Error("Cancelled"));
    signal?.addEventListener("abort", () => x.abort());
    x.send(file);
  });
