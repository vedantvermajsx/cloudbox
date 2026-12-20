// The object types the analysis knows how to read. Everything else — installers, executables, unknown
// binaries, other archive formats — is skipped before it is downloaded: the parsers would either extract
// nothing useful or expand a hostile container in memory (the "zip bomb" case). The list is deliberately
// an allow-list, so a new or unrecognised type is skipped by default rather than fed to a parser.
// `zip` is the one container that IS read: only its text-like entries are extracted (see utils/zipText.js),
// and its declared expanded size is refused past the byte cap, so the bomb case is closed off there.
export const ALLOWED = {
  image: ['jpg', 'jpeg', 'png', 'webp', 'gif', 'bmp', 'avif'],
  video: ['mp4', 'mov', 'webm', 'mkv', 'avi', 'm4v'],
  document: ['pdf', 'docx', 'txt', 'md', 'markdown', 'csv', 'json', 'log'],
  archive: ['zip'],
};

// Images and videos are embedded from a single frame (the original image / the extracted video thumb);
// documents are indexed by their extracted text; archives by the text of the files inside them. Anything
// else (audio, other archives) has nothing useful to analyse.
export const ANALYZABLE = ['image', 'video', 'document', 'archive'];
