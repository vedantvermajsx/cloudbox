# Media processing (resolution conversion) - changes

Install: `npm i sharp` and make sure the host has `ffmpeg` + `ffprobe` with libx264 (optional env: FFMPEG_PATH, FFPROBE_PATH).

API (auth required):
- POST /api/processing        { assetId, resolutions: [640, 1280] }  -> 202 jobs (one child file per size). Images: longest side 640|1280|1920. Videos: short side 360|480|720|1080.
- GET  /api/processing        recent jobs
- GET  /api/processing/:id    status, progress, error, outputAssetId when done

Behaviour: output is a new asset (video -> H.264/AAC mp4, images keep their format), counted against the user's storage quota.
On upload only the micro/thumb previews are built eagerly; every size picked in Settings is queued here as a job, so the other sizes are produced by the same workers as a manual conversion.
No upscaling. One job at a time, max 4 active per user (enough for every size of one file at once), 30 requests/hour. Jobs are kept 7 days. Unfinished jobs are re-queued on restart.

NOT TESTED: nothing here was run (no Mongo, real Filebase, sharp or ffmpeg).
