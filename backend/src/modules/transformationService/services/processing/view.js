export const view = j => ({ _id: j._id, assetId: j.assetId, outputAssetId: j.status === 'done' ? j.outputAssetId : undefined, category: j.category,
  resolution: j.resolution, outputName: j.outputName, status: j.status, progress: j.progress, error: j.error, createdAt: j.createdAt, finishedAt: j.finishedAt });
