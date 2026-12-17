import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import sharp from 'sharp';
import { generateImageVariants } from '../../src/modules/transformationService/processors/image/image.processor.js';
import { AUTO_IMAGE_VARIANTS } from '../../src/modules/transformationService/presets.js';

test('generateImageVariants creates 64x64 micro and 320px thumb', async t => {
  const dir = await mkdtemp(join(tmpdir(), 'cloudbox-variants-test-'));
  t.after(() => rm(dir, { recursive: true, force: true }));

  const input = join(dir, 'source.png');
  await sharp({ create: { width: 1600, height: 900, channels: 3, background: { r: 11, g: 99, b: 246 } } }).png().toFile(input);

  const outputs = {
    micro: join(dir, 'micro.png'),
    thumb: join(dir, 'thumb.png'),
  };
  await generateImageVariants(input, outputs, { ext: 'png', sizes: AUTO_IMAGE_VARIANTS });

  const micro = await sharp(outputs.micro).metadata();
  assert.equal(micro.width, 64);
  assert.equal(micro.height, 64);

  const thumb = await sharp(outputs.thumb).metadata();
  assert.equal(Math.max(thumb.width, thumb.height), 320);
});
