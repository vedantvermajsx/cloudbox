// Barrel: each function lives in its own file under ./auditLog/ . Import from here to keep existing paths working.
import { insertMany } from './auditLog/insertMany.js';

export const auditLogRepository = {
  insertMany,
};
