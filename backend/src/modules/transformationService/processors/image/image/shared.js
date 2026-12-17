import sharp from 'sharp';

sharp.cache(false); // temp files are per job; do not keep decoded data around
sharp.concurrency(1);
export const ENCODERS = {
  jpg: p => p.jpeg({ quality: 82, mozjpeg: true }), jpeg: p => p.jpeg({ quality: 82, mozjpeg: true }),
  png: p => p.png({ compressionLevel: 9 }), webp: p => p.webp({ quality: 80 }), avif: p => p.avif({ quality: 55, effort: 4 }),
};
