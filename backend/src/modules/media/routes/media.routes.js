import { Router } from 'express';
import { deliver } from '../services/media.service.js';
import { mediaLimit } from '../../gateway/middleware/rateLimit.js';

// Public delivery URLs, no login: /api/media/<publicId or share token>[/<options>][/<name.ext>][?options]
export default Router().get('/:key{/*rest}', mediaLimit, deliver);
