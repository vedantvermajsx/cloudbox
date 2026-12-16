import { plain } from '../../../../shared/repository/helpers.js';
import RefreshSession from '../../models/RefreshSession.js';

/** Swaps jti if `oldJti` is still current. Returns the session as it was ({ userId, remember }) or null on a replayed token. */
export const rotateSession = async (sid, oldJti, newJti, expiresAt) =>
    plain(await RefreshSession.findOneAndUpdate({ _id: sid, jti: oldJti }, { jti: newJti, expiresAt }).lean());
