const at = (b, o, s) => b.toString('latin1', o, o + s.length) === s;

const jpg = b => at(b, 0, '\xff\xd8\xff');

const ftyp = b => at(b, 4, 'ftyp');

const ebml = b => at(b, 0, '\x1a\x45\xdf\xa3');

const id3 = b => at(b, 0, 'ID3') || (b[0] === 0xff && (b[1] & 0xe0) === 0xe0);

const ogg = b => at(b, 0, 'OggS');

const zip = b => at(b, 0, 'PK\x03\x04');

// extension: [category, canonical MIME type, magic-byte check]
export const TYPES = {
  jpg: ['image', 'image/jpeg', jpg], jpeg: ['image', 'image/jpeg', jpg],
  png: ['image', 'image/png', b => at(b, 0, '\x89PNG')], gif: ['image', 'image/gif', b => at(b, 0, 'GIF8')],
  webp: ['image', 'image/webp', b => at(b, 0, 'RIFF') && at(b, 8, 'WEBP')], avif: ['image', 'image/avif', ftyp],
  svg: ['image', 'image/svg+xml', b => /^(\uFEFF|\xef\xbb\xbf)?\s*</.test(b.toString('latin1'))],
  mp4: ['video', 'video/mp4', ftyp], mov: ['video', 'video/quicktime', b => ftyp(b) || at(b, 4, 'moov') || at(b, 4, 'mdat') || at(b, 4, 'wide')],
  webm: ['video', 'video/webm', ebml], mkv: ['video', 'video/x-matroska', ebml], avi: ['video', 'video/x-msvideo', b => at(b, 0, 'RIFF') && at(b, 8, 'AVI ')],
  mp3: ['audio', 'audio/mpeg', id3], aac: ['audio', 'audio/aac', id3], wav: ['audio', 'audio/wav', b => at(b, 0, 'RIFF') && at(b, 8, 'WAVE')],
  flac: ['audio', 'audio/flac', b => at(b, 0, 'fLaC')], ogg: ['audio', 'audio/ogg', ogg], opus: ['audio', 'audio/ogg', ogg], m4a: ['audio', 'audio/mp4', ftyp],
  apk: ['application', 'application/vnd.android.package-archive', zip], zip: ['archive', 'application/zip', zip],
};

export const extensionOf = name => name.split('.').pop().toLowerCase();

export const typeOf = name => Object.hasOwn(TYPES, extensionOf(name)) ? TYPES[extensionOf(name)] : null;
