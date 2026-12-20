import sharp from 'sharp';

sharp.cache(false);
sharp.concurrency(1);

export const IMAGE_ENCODERS = {
  jpg: (pipeline) => pipeline.jpeg({ quality: 82, mozjpeg: true }),
  jpeg: (pipeline) => pipeline.jpeg({ quality: 82, mozjpeg: true }),
  png: (pipeline) => pipeline.png({ compressionLevel: 9 }),
  webp: (pipeline) => pipeline.webp({ quality: 80 }),
  avif: (pipeline) => pipeline.avif({ quality: 55, effort: 4 }),
};
