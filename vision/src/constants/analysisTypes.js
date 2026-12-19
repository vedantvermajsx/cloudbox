// The only object types the analysis knows how to read. Everything else — archives, installers,
// executables, unknown binaries — is skipped before it is downloaded: the parsers would either extract
// nothing useful or expand a hostile container in memory (the "zip bomb" case). The list is deliberately
// an allow-list, so a new or unrecognised type is skipped by default rather than fed to a parser.
export const ALLOWED = {
  image: ['jpg', 'jpeg', 'png', 'webp', 'gif', 'bmp', 'avif'],
  video: ['mp4', 'mov', 'webm', 'mkv', 'avi', 'm4v'],
  document: ['pdf', 'docx', 'txt', 'md', 'markdown', 'csv', 'json', 'log'],
};

// Images and videos are embedded from a single frame (the original image / the extracted video thumb);
// documents are indexed by their extracted text. Anything else has nothing useful to analyse.
export const ANALYZABLE = ['image', 'video', 'document'];
