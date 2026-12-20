/**
 * Supported file extension mappings and helper to classify a filename by category.
 */

export const TYPES = {
  image: "jpg jpeg png webp gif svg avif",
  video: "mp4 mov webm mkv avi",
  audio: "mp3 wav aac flac ogg m4a opus",
  application: "apk",
  archive: "zip",
};

export const categoryOf = (name) => {
  const ext = name.split(".").pop().toLowerCase();
  return Object.keys(TYPES).find((k) => TYPES[k].split(" ").includes(ext));
};
