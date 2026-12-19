// Monotonic millisecond clock for latency logs. Each mark() reports the ms since the previous mark;
// elapsed() reports the ms since the clock was created; summary() renders every mark in order.
export function clock() {
  const start = process.hrtime.bigint();
  let last = start;
  const marks = [];
  return {
    mark(label) {
      const at = process.hrtime.bigint();
      const ms = Math.round(Number(at - last) / 1e6);
      marks.push(`${label}=${ms}ms`);
      last = at;
      return ms;
    },
    elapsed() {
      return Math.round(Number(process.hrtime.bigint() - start) / 1e6);
    },
    summary() {
      return marks.join(' ');
    },
  };
}
