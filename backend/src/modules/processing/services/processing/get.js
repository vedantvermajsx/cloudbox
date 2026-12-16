import { view } from './view.js';
import { processingJobRepository as jobs } from '../../repositories/processingJob.repository.js';
import { fail } from '../../../../shared/errors/AppError.js';

export async function get(userId, id) { return view(await jobs.findOwned(userId, id) || fail(404, 'Conversion not found')); }
