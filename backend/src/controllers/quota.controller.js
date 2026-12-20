import { usageSummary } from '../services/quota.service.js';

export async function getUsage(request, response) {
  response.json(await usageSummary(request.userId));
}
