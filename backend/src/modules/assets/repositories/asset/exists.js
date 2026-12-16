import Asset from '../../models/Asset.js';

export const exists = async id => Boolean(await Asset.exists({ _id: id }));
