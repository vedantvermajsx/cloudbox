import { auditLogRepository } from '../../repositories/auditLog.repository.js';
import { logState } from './logState.js';

export async function flushLogs() {
  logState.rateLimitedIps.clear();
  if (!logState.entries.length) return;

  const batch = logState.entries;
  logState.entries = [];

  await auditLogRepository.insertMany(batch).catch((error) => {
    console.error('Log write failed:', error.message);
  });
}
