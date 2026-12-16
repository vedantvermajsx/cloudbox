# On-demand image and video delivery

Cloudinary-style URLs: put the transformation in the URL, the first request builds it, later requests are served from a cache.

```
GET /api/media/<key>/<options>/<name.ext>
GET /api/media/<key>/<name.ext>?w=400&q=70
```

`<key>` is a **public file's random ID** (the last part of its `publicUrl`, `…/p/<publicId>`) or a **share-link token**.
No login is needed. Private files are not reachable. Unpublishing a file or revoking a link stops delivery immediately,
even if copies are cached.

## Options

Comma-separated `key_value` pairs in the path (several path segments are merged), or the same keys in the query string
(`width`, `height`, `crop`, `gravity`, `quality`, `format` also work as long names there). The path wins over the query.
Unknown path options are a 400 (typos should not silently serve the wrong thing); unknown query names are ignored (`?v=3`).

| Option | Values | Notes |
|---|---|---|
| `w_`, `h_` | pixels | Images are clamped to 4096, videos to 1920 on a side. Clamped, not rejected. |
| `c_` | `limit` (default), `fit`, `scale`, `fill`, `pad` | `limit`: fit inside, never enlarge. `fit`: fit inside, may enlarge. `scale`: exact size if both given (stretches). `fill`: crop to exactly w x h. `pad`: letterbox to exactly w x h. `fill`/`pad` need both w and h and are images only. |
| `g_` | `auto`, `center`, `north`, `south`, `east`, `west`, `north_east`, … | Which part is kept by `c_fill`. `auto` follows the most eye-catching area. |
| `q_` | `auto`, `auto:eco`, `auto:low`, `auto:good`, `auto:best`, or `1`-`100` | `auto` = `auto:good`. One JPEG-like scale for every format; WebP and AVIF are mapped to their own scales so the same `q_` gives a similar look in each. Ignored for PNG (always lossless). For video it sets the CRF. |
| `f_` | `auto`, `jpg`, `png`, `webp`, `avif`, `mp4`, `webm` | Images: `auto` picks AVIF or WebP from the browser's `Accept` header, else keeps the original format (response has `Vary: Accept`). Videos: `auto` = mp4. A file extension in the URL (`photo.webp`) does the same as `f_`. |
| `dpr_` | `1`-`3` | Multiplies `w_`/`h_`. `w_200,dpr_2` and `w_400` are the same cached file. |
| `a_` | multiple of 90 | Rotate (EXIF orientation is always applied first). Images. |
| `b_` | `white`, `black`, `transparent`, `rgb:ff8800` | Padding colour for `c_pad`; background when flattening to JPEG. Images. |
| `e_` | `grayscale`, `blur[:1-2000]`, `sharpen[:1-400]` | Repeatable: `e_grayscale,e_blur:200`. Images. |
| `so_` | seconds | Videos: start of a clip, or **the moment a still is taken from**. |
| `du_` | seconds (max 300) | Videos: clip length. |

Examples

```
/api/media/ID/w_400,h_300,c_fill,g_auto,q_auto,f_auto/cover.jpg     responsive thumbnail, best format for this browser
/api/media/ID/w_800,q_auto:low,f_webp                                small WebP
/api/media/ID/h_720,q_auto:good                                      video re-encoded to 720p H.264/AAC MP4
/api/media/ID/h_360,f_webm,so_5,du_10                                10 s WebM clip starting at 0:05
/api/media/ID/w_640,f_jpg,so_3                                       poster image taken from a video at 3 s
```

```html
<img srcset="…/w_400,f_auto 400w, …/w_800,f_auto 800w" sizes="(max-width: 600px) 400px, 800px" src="…/w_800,f_auto">
<video src="…/h_720,q_auto" poster="…/w_1280,f_jpg,so_1" controls></video>
```

## What you get back

* Images are re-encoded, orientation applied, **all metadata (GPS etc.) removed**.
* No options (or options that change nothing, e.g. `f_jpg` on a JPEG): `302` to the original's signed URL. `X-Media-Status: original`.
* Responses carry `X-Media-Cache: HIT|MISS`, `Cache-Control: public, max-age=86400` (share links: `private, max-age=300`),
  an ETag (`304`s work), range support (video seeking), and `Cross-Origin-Resource-Policy: cross-origin` so `<img>` works from the web app.
* **Videos take a while.** A first request waits up to 6 s; if the conversion is not done it gets `302` to the original with
  `X-Media-Status: processing` and `Cache-Control: no-store`, and the conversion carries on in the background. The next request gets the converted file.
  The same fallback (`busy`) applies when the video queue is full.
* Errors are JSON: `400` bad option, `404` not found/private/revoked, `415` type cannot be transformed (SVG, GIF, audio…),
  `422` this particular file cannot be converted (damaged, animated image, video too long), `429` too many new variants from your IP,
  `503` image queue full (`Retry-After: 5`). A file that failed is not retried for 5 minutes.

## Protection against abuse

On-demand transformation is CPU work that anyone with a URL can trigger, so it is bounded:

* sizes clamped (4096 px images, 1920 px videos, 300 s clips, 100 MP source images, 10 min source videos);
* two image jobs and one video job at a time, with short waiting lines; beyond that images get `503`, videos fall back to the original;
* identical simultaneous requests share one run;
* per-IP budget of 600 *new* variants per 10 minutes (cache hits are free);
* separate rate limit from the JSON API (3000 requests / 15 min / IP), so an image grid cannot use up API quota;
* derived files are a cache, not user storage: they do not count toward quotas and are evicted least-recently-used.

## Configuration (all optional)

| Variable | Default | |
|---|---|---|
| `MEDIA_CACHE_DIR` | `<tmp>/cloudbox-media-cache` | Where derived files live. |
| `MEDIA_CACHE_MB` | 512 | Cache size limit. |
| `MEDIA_IMAGE_CONCURRENCY` / `MEDIA_IMAGE_QUEUE` | 2 / 40 | |
| `MEDIA_VIDEO_CONCURRENCY` / `MEDIA_VIDEO_QUEUE` | 1 / 4 | Video encoding shares the CPU with the upload converter. |
| `MEDIA_VIDEO_WAIT_MS` | 6000 | How long a request waits before falling back to the original. |
| `MEDIA_MAX_AGE` | 86400 | `max-age` for public responses (seconds). |
| `MEDIA_MISSES_PER_10_MIN` | 600 | Per-IP budget of new variants. |

## Things to know

* The cache is the **local disk of one process**. On an ephemeral host it starts empty after a deploy (this only costs CPU), and with several
  instances each has its own. Put a CDN in front for real traffic: responses are cache-friendly (`Vary: Accept` is only set for `f_auto`).
  A CDN may keep a copy for up to `MEDIA_MAX_AGE` after a file is unpublished.
* Every new variant downloads the original from storage again, so a `srcset` of five widths means five downloads the first time.
* URLs are not signed, so anyone who knows a public ID can request any allowed variant (bounded as above). If that becomes a problem, the next step is signed URLs or an allow-list of sizes.
* Only image types the converter already handles (`jpg`, `png`, `webp`, `avif`) and the video types it already handles. Animated images are refused rather than flattened to one frame.
* Code is in `src/modules/media/`. Options are parsed in `parseTransform.js` and turned into one canonical plan (and cache key) in `buildPlan.js`; the sharp and ffmpeg work is in `processing/processors/image/image/transformImage.js` and `processing/processors/video/video/renderVideo.js`.
* Tests: `npm test` (the video tests are skipped if `ffmpeg` is not installed).
