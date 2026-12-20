import { owned } from '../../services/asset.service.js';
import { generateDownloadUrl } from '../../storage/filebase.adapter.js';

export async function downloadAsset(request, response) {
  const asset = await owned(request.userId, request.params.id);
  response.json({ url: await generateDownloadUrl(asset, true) });
}
