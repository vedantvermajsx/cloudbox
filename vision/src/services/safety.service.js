import { mkdir, unlink } from "node:fs/promises";
import { join } from "node:path";
import { randomUUID } from "node:crypto";
import { pipeline } from "@huggingface/transformers";
import { config } from "../config/env.js";
import { UNSAFE } from "../constants/safetyLabels.js";
import { assetRepository } from "../repositories/asset.repository.js";
import { frameKeyOf } from "../utils/assetFrame.js";
import { downloadObjectToFile } from "./storage.service.js";

let classifier;

/**
 * Loads the NSFW image classifier once and reuses it for the life of the process. Loading per job would
 * re-read hundreds of MB from disk every time, so startup calls this to warm the cache.
 */
export function loadNsfw() {
  if (!classifier) {
    console.log(`[safety] loading NSFW model ${config.nsfw.model}`);
    classifier = pipeline("image-classification", config.nsfw.model, {
      dtype: "q8",
    });
    classifier
      .then(() => console.log("[safety] NSFW model loaded"))
      .catch((error) =>
        console.error(`[safety] NSFW model load failed: ${error.message}`),
      );
  }
  return classifier;
}

/**
 * Runs the NSFW classifier over one decoded image file. Returns { nsfwScore, flagged } — that is all the
 * safety scan ever stores (never tags, embeddings or text).
 */
export async function scanImage(path) {
  const pipe = await loadNsfw();
  const results = await pipe(path, { top_k: null });
  const unsafe = results.filter((r) => UNSAFE.test(r.label));
  const nsfwScore = unsafe.length
    ? unsafe.reduce((sum, r) => sum + r.score, 0)
    : 0;
  return { nsfwScore, flagged: nsfwScore >= config.nsfw.threshold };
}

/**
 * The NSFW check. Writes ONLY ai.nsfwScore, ai.flagged and ai.analyzedAt — never tags, embeddings or
 * text. Idempotent and safe to re-run:
 *   - skips assets already scanned (ai.analyzedAt set);
 *   - skips videos whose extracted frame does not exist yet (the sweep retries later);
 *   - if the owner already dismissed the flag, a re-scan never flags it again.
 */
export async function runSafetyScan(assetId) {
  const a = await assetRepository.findReadyById(assetId);
  if (!a || !["image", "video"].includes(a.category)) return;
  if (a.ai?.analyzedAt) return;
  const key = frameKeyOf(a);
  if (!key) return; // nothing to scan yet

  await mkdir(config.workDir, { recursive: true });
  const path = join(config.workDir, `nsfw-${randomUUID()}`);
  const t = Date.now();
  try {
    await downloadObjectToFile(key, path);
    const { nsfwScore, flagged } = await scanImage(path);
    const dismissed = !!a.ai?.flagDismissedAt;
    await assetRepository.setSafetyScan(assetId, {
      nsfwScore,
      flagged: dismissed ? false : flagged,
    });
    console.log(
      `[safety] ${assetId} scanned score=${nsfwScore.toFixed(3)} flagged=${flagged} in ${Date.now() - t}ms`,
    );
  } finally {
    await unlink(path).catch(() => {});
  }
}
