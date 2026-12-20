let queueTail = Promise.resolve();

export function enqueueSend(action) {
  const result = queueTail.then(action);
  queueTail = result.catch(() => {}).then(() => new Promise((resolve) => setTimeout(resolve, 1100)));
  return result;
}
