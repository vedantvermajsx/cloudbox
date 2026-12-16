import Asset from '../../models/Asset.js';

export const existsVariant = async (sourceId, variant) => Boolean(await Asset.exists({ sourceId: String(sourceId), variant, status: 'ready' }));
