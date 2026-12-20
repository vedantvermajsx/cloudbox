import { quotaRepository } from '../../repositories/quota.repository.js';

export function settle(reservation, used) {
  return quotaRepository.adjust(reservation.userId, reservation.day, {
    reserved: -reservation.size,
    used: used ? reservation.size : 0,
  });
}
