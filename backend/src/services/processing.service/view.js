export function view(job) {
  return {
    _id: job._id,
    assetId: job.assetId,
    category: job.category,
    resolution: job.resolution,
    outputName: job.outputName,
    status: job.status,
    progress: job.progress,
    error: job.error,
    createdAt: job.createdAt,
    finishedAt: job.finishedAt,
  };
}
