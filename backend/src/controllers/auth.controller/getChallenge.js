import { takeChallenge } from '../../services/altcha.service.js';

export async function getChallenge(request, response) {
  response.set('Cache-Control', 'no-store').json(await takeChallenge());
}
