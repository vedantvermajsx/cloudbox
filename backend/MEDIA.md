# Media variants (images and videos)

Only the `micro` and `thumb` previews are generated **eagerly on upload** by the `transformationService`, so grids and
lists have something to show right away. Every other size — the ones picked in Settings and the manual conversions — is
produced on demand by the conversion workers (see *Manual conversion*). Each file is stored in the object store
(S3/Filebase) and its URL is recorded on the file document in MongoDB. There is no on-demand transform URL: a variant
either exists on the document or it does not.

## Pipeline

1. **Upload finishes.** `uploads/services/upload/complete.js` enqueues a variant job (`queueVariants`) on the in-process
   queue, and queues one conversion job per size the owner picked in Settings (`queueSettings`) on the conversion queue.
2. **`runVariants`** (in `transformationService/services/runner/runVariants.js`) downloads the original to a temp dir and builds only:
   * `micro` — 64×64 square cover crop (for tiny square blocks);
   * `thumb` — 320 px longest side, fit inside, never enlarged.
   For a **video**, both come from a single extracted frame.
3. **Persistence queue.** Each output is handed to the upload queue (`queue/jobs/uploadVariant.job.js`), which uploads it to
   the bucket, then hands the URL record to the index queue.
4. **Index queue** (`queue/jobs/indexVariant.job.js`) writes the URL onto the file document — the micro/thumb key, or a
   `qualities` entry — **updating the existing object if it is already there**.

Both queues are memory-only on purpose: a job lost to a restart just means the variant is regenerated on the next run.
The sizes picked in Settings follow the same path as a manual conversion (step 1 above): one worker job per size, each
building a separate child file and accounting for quota — so the previews appear first and the heavier sizes arrive in
the background.

## What a file carries

`assets/services/asset/view.js` builds the public shape straight from the document, so no work happens on a read:

* `microUrl`, `thumbUrl` — from `variants.micro` / `variants.thumb`;
* `qualities` — `[{ label, size, url, downloadUrl }]`, labels like `640px` (image) or `720p` (video);
* `conversions` — the child files a user asked the converter to make (each is its own document with
  `sourceId` + `variant`), images and videos alike, listed only on the source file's view.

## Sizes the user picks (Settings)

Presets, defined in `transformationService/presets/shared.js`:

| Category | Presets |
|---|---|
| image | `640`, `1280`, `1920` px (longest side) |
| video | `360`, `480`, `720`, `1080` p (shorter side) |

A **new user gets the smallest of each kind** (image `640px`, video `360p`); everything else is opt-in. The choice is stored
on the user document and applied to every new upload — each selected size is queued as its own worker job, producing a
separate child file and accounting for quota, exactly like a manual conversion:

```
PATCH /api/users/me/settings   { "image": [640, 1280], "video": [360] }   ->   { "settings": { … } }
```

Values are filtered to the known presets and de-duplicated (`presets/sanitizeSettings`); a category left out is unchanged.

## Manual conversion (opt-in, on demand)

A user can also ask for more sizes of an existing file — one or several at a time:

```
POST /api/processing   { "assetId": "<id>", "resolutions": [640, 1280] }   ->   202 processing jobs
GET  /api/processing/:id
```

Each requested size becomes a **separate child file** (its own document with `sourceId` + `variant`), accounting for
storage quota — exactly like a size chosen in Settings. A size already converted is skipped, a size already queued is
returned as-is, and the whole batch counts against the active-job limit. Only the sizes in the table above are
accepted; only images and videos that the processors handle can be converted.

## Reliability

* Deleting a file removes its original, its micro/thumb keys and every `qualities` key from the bucket.
* At startup `reconcileVariants()` re-queues generation for any image/video still missing its `micro`/`thumb`
  (the variant queue is memory-only, so a restart can otherwise drop the work).
* A source the processors cannot read (animated image, damaged bytes, unsupported type) is skipped, not retried.

## Code layout

* Presets and quality scales — `transformationService/presets/`.
* Image work (sharp) — `processors/image/`; video work (ffmpeg) — `processors/video/`.
* Generation — `services/runner/runVariants.js`; the manual converter — `services/processing/` + `services/runner/`.
* Startup reconciliation — `services/reconciliation.service.js`.
* Persistence — `queue/jobs/processAsset.job.js`, `queue/jobs/uploadVariant.job.js`, `queue/jobs/indexVariant.job.js`.
* Read shape — `assets/services/asset/view.js`.

Tests: `npm test` (video tests are skipped if `ffmpeg` is not installed).
