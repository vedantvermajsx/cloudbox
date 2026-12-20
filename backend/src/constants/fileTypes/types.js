const startsWithAt = (buffer, offset, signature) =>
  buffer.toString('latin1', offset, offset + signature.length) === signature;

const isJpeg = (buffer) => startsWithAt(buffer, 0, '\xff\xd8\xff');
const isFtyp = (buffer) => startsWithAt(buffer, 4, 'ftyp');
const isEbml = (buffer) => startsWithAt(buffer, 0, '\x1a\x45\xdf\xa3');
const isId3 = (buffer) => startsWithAt(buffer, 0, 'ID3') || (buffer[0] === 0xff && (buffer[1] & 0xe0) === 0xe0);
const isOgg = (buffer) => startsWithAt(buffer, 0, 'OggS');
const isZip = (buffer) => startsWithAt(buffer, 0, 'PK\x03\x04');

export const TYPES = {
  jpg: ['image', 'image/jpeg', isJpeg],
  jpeg: ['image', 'image/jpeg', isJpeg],
  png: ['image', 'image/png', (buffer) => startsWithAt(buffer, 0, '\x89PNG')],
  gif: ['image', 'image/gif', (buffer) => startsWithAt(buffer, 0, 'GIF8')],
  webp: ['image', 'image/webp', (buffer) => startsWithAt(buffer, 0, 'RIFF') && startsWithAt(buffer, 8, 'WEBP')],
  avif: ['image', 'image/avif', isFtyp],
  svg: ['image', 'image/svg+xml', (buffer) => /^(\uFEFF|\xef\xbb\xbf)?\s*</.test(buffer.toString('latin1'))],
  mp4: ['video', 'video/mp4', isFtyp],
  mov: [
    'video',
    'video/quicktime',
    (buffer) => isFtyp(buffer) || startsWithAt(buffer, 4, 'moov') || startsWithAt(buffer, 4, 'mdat') || startsWithAt(buffer, 4, 'wide'),
  ],
  webm: ['video', 'video/webm', isEbml],
  mkv: ['video', 'video/x-matroska', isEbml],
  avi: ['video', 'video/x-msvideo', (buffer) => startsWithAt(buffer, 0, 'RIFF') && startsWithAt(buffer, 8, 'AVI ')],
  mp3: ['audio', 'audio/mpeg', isId3],
  aac: ['audio', 'audio/aac', isId3],
  wav: ['audio', 'audio/wav', (buffer) => startsWithAt(buffer, 0, 'RIFF') && startsWithAt(buffer, 8, 'WAVE')],
  flac: ['audio', 'audio/flac', (buffer) => startsWithAt(buffer, 0, 'fLaC')],
  ogg: ['audio', 'audio/ogg', isOgg],
  opus: ['audio', 'audio/ogg', isOgg],
  m4a: ['audio', 'audio/mp4', isFtyp],
  apk: ['application', 'application/vnd.android.package-archive', isZip],
  zip: ['archive', 'application/zip', isZip],
};
