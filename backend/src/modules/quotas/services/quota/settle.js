import { quotaRepository } from '../../repositories/quota.repository.js';

export const settle = (r, used) => quotaRepository.adjust(r.userId, r.day, { reserved: -r.size, used: used ? r.size : 0 });
