import { mkdir, unlink } from 'node:fs/promises';
import { join } from 'node:path';
import { randomUUID } from 'node:crypto';
import { config } from '../config/env.js';
import { ALLOWED, ANALYZABLE } from '../constants/analysisTypes.js';
import { assetRepository } from '../repositories/asset.repository.js';
import { aiIndexRepository } from '../repositories/aiIndex.repository.js';
import { frameKeyOf } from '../utils/assetFrame.js';
import { clock } from '../utils/clock.js';
import { extractDocumentText } from './documents.service.js';
import { extractArchiveText } from './archives.service.js';
import { embedImage } from './embedding.service.js';
import { downloadObjectToFile } from './storage.service.js';
import { tagsForImage, tagsForText } from './tagging.service.js';

const mb = (bytes) => `${Math.round(bytes / 1024 / 1024)} MB`;
const normaliseExt = (extension) => String(extension || '').toLowerCase().replace(/^\./, '');

/** Why this asset must not be analysed, or null when it is safe to read. */
function skipReason(asset) {
  const ext = normaliseExt(asset.extension);
  const extensions = ALLOWED[asset.category];
  if (!extensions) return `unsupported type "${asset.category}"`;
  if (!extensions.includes(ext)) return `unsupported .${ext || 'unknown'} file`;
  // Videos are analysed from the frame the API already extracted, not from the video itself, so the size
  // of the original does not count against the cap.
  if (asset.category !== 'video' && Number(asset.size) > config.content.maxBytes) {
    return `larger than ${mb(config.content.maxBytes)}`;
  }
  return null;
}

/** Downloads the asset's readable object to a temp file; the caller must delete it. */
async function fetchToTemp(key) {
  await mkdir(config.workDir, { recursive: true });
  const path = join(config.workDir, `analyze-${randomUUID()}`);
  try {
    await downloadObjectToFile(key, path);
  } catch (error) {
    await unlink(path).catch((cleanup) => console.warn(`[tag] temp cleanup failed for ${key}: ${cleanup.message}`));
    throw error;
  }
  return path;
}

/**
 * Opt-in content analysis for one asset: produces tags, the text used for search, and (for images and
 * videos) a CLIP embedding, then records the tags on the asset and the tags/text/embedding in the flat
 * `ai_index` row the query server reads. Idempotent: `ai.isProcessed` marks it done, videos wait until
 * their frame exists, and re-running simply overwrites the same values.
 *
 * Assets that uploads created before the owner opted in are picked up by the same sweep, so switching
 * the setting on backfills the whole library without any extra trigger.
 */
export async function runAnalysis(assetId) {
  const t = clock();
  const a = await assetRepository.findReadyById(assetId);
  if (!a || !ANALYZABLE.includes(a.category)) return console.log(`[tag] ${assetId} skipped: not an analyzable asset`);
  if (a.ai?.isProcessed) return console.log(`[tag] ${assetId} skipped: already processed`);
  console.log(`[tag] ${assetId} loaded (${a.category}) in ${t.mark('find')}ms`);

  const skip = skipReason(a);
  // Anything permanently unreadable is marked done, so the sweep stops downloading the same broken file
  // every 30 seconds. The asset itself is untouched.
  if (skip) {
    console.warn(`[tag] ${assetId} skipped: ${skip}`);
    return assetRepository.markProcessed(assetId);
  }
  const key = frameKeyOf(a);
  if (!key) return console.log(`[tag] ${assetId} waiting for frame, will retry`);

  // Fetching is the one step worth retrying: a timeout or a connection reset is the network, not the
  // file, so the error is left to bubble up and the next sweep queues it again.
  console.log(`[tag] ${assetId} downloading ${key}`);
  const path = await fetchToTemp(key);
  console.log(`[tag] ${assetId} downloaded in ${t.mark('download')}ms`);

  let tags = [];
  let embedding;
  let text;
  try {
    if (a.category === 'document' || a.category === 'archive') {
      const raw = a.category === 'archive'
        ? await extractArchiveText(path)
        : await extractDocumentText(path, a.mimeType, a.extension);
      text = raw.replace(/\s+/g, ' ').trim().slice(0, config.content.textLimit);
      console.log(`[tag] ${assetId} ${a.category} text extracted in ${t.mark('embed')}ms`);
      tags = tagsForText(text);
    } else {
      embedding = await embedImage(path);
      console.log(`[tag] ${assetId} image embedded in ${t.mark('embed')}ms`);
      tags = await tagsForImage(embedding);
    }
    console.log(`[tag] ${assetId} tags found in ${t.mark('tags')}ms -> ${JSON.stringify(tags)}`);
  } catch (error) {
    // The model could not be loaded (weights missing, CDN unreachable): the file is fine, only this run
    // is broken. Rethrow so the queue retries and the next sweep picks the asset up again — marking it
    // processed here would leave a healthy file out of the index forever.
    if (error.retryable) throw error;
    // A corrupt or unreadable object is not going to parse on the next pass either: index it with no
    // tags rather than failing forever.
    console.error(`[tag] ${assetId} analysis failed, marking processed with no tags: ${error.message}`);
    return assetRepository.markProcessed(assetId);
  } finally {
    await unlink(path).catch((cleanup) => console.warn(`[tag] ${assetId} temp cleanup failed: ${cleanup.message}`));
  }

  // Order matters: write the index row FIRST, then flag the asset processed. If the process dies between
  // the two, the asset is still unprocessed and the sweep retries it; the reverse order would leave it
  // flagged with no `ai_index` row, so it would never be searched for and never be retried. The asset only
  // gets the flag — the tags, text and embedding live solely in `ai_index`.
  await aiIndexRepository.upsert(assetId, {
    ownerId: String(a.ownerId),
    type: a.category,
    tags,
    ...(embedding && { embedding }),
    ...(text !== undefined && { text }),
  });
  await assetRepository.markProcessed(assetId);
  console.log(`[tag] ${assetId} inserted into index in ${t.mark('persist')}ms`);

  console.log(`[tag] ${assetId} done ${t.summary()} total=${t.elapsed()}ms`);
}

/**
 * Removes everything the opt-in analysis produced for an owner, run when they switch `aiContentAccess`
 * off. Only the analysis fields are cleared — the safety fields, the file and every variant stay. Safe to
 * re-run: the sweep stops queuing it once the owner has no `ai_index` rows left.
 */
export async function clearAiData(ownerId) {
  await assetRepository.unsetAnalysis(ownerId);
  await aiIndexRepository.deleteByOwner(ownerId);
}
