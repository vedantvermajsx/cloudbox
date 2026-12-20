export function report(name, sink, startedAt) {
  if (process.env.TIMING !== '1') return;
  const totalMs = Math.round(performance.now() - startedAt);
  console.log(`[timing] ${name} total=${totalMs}ms ${sink.join(' ')}`);
}
