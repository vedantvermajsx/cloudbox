import AuditLog from '../models/AuditLog.js';

/** Unordered, so one bad entry cannot drop the rest. */
const insertMany = entries => AuditLog.insertMany(entries, { ordered: false });

export const auditLogRepository = {
  insertMany,
};
