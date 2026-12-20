/**
 * Trigger a browser file download from a URL using a temporary anchor element.
 */

export const saveFile = (url, name) =>
  Object.assign(document.createElement("a"), {
    href: url,
    download: name,
  }).click();
