export async function step(label, action, sink) {
  const start = performance.now();
  try {
    return await action();
  } finally {
    const durationMs = Math.round(performance.now() - start);
    if (sink) sink.push(`${label}=${durationMs}ms`);
  }
}
