# Media processing (resolution conversion) - changes

Install: `npm i sharp` and make sure the host has `ffmpeg` + `ffprobe` with libx264 (optional env: FFMPEG_PATH, FFPROBE_PATH).

API (auth required):
- POST /api/processing        { assetId, resolution }  -> 202 job. Images: longest side 640|1280|1920. Videos: short side 360|480|720|1080.
- GET  /api/processing        recent jobs
- GET  /api/processing/:id    status, progress, error, outputAssetId when done

Behaviour: output is a new asset (video -> H.264/AAC mp4, images keep their format), counted against the user's storage quota.
No upscaling. One job at a time, max 3 active per user, 30 requests/hour. Jobs are kept 7 days. Unfinished jobs are re-queued on restart.

NOT TESTED: nothing here was run (no Mongo, real Filebase, sharp or ffmpeg).
