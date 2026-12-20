import { flushLogs } from './requestLogger/flushLogs.js';

export { requestLogger } from './requestLogger/requestLogger.js';
export { flushLogs };

setInterval(flushLogs, 2000).unref();
