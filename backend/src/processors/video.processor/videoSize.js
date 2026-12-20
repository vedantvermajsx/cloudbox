const toEven = (value) => Math.max(2, Math.round(value / 2) * 2);

export function videoSize(inputWidth, inputHeight, { w: width, h: height, c: cropMode = 'limit' } = {}) {
  let targetWidth = inputWidth;
  let targetHeight = inputHeight;

  if (width || height) {
    if (cropMode === 'scale') {
      targetWidth = width ?? inputWidth * (height / inputHeight);
      targetHeight = height ?? inputHeight * (width / inputWidth);
    } else {
      let scale = Math.min(width ? width / inputWidth : Infinity, height ? height / inputHeight : Infinity);
      if (cropMode === 'limit') scale = Math.min(scale, 1);
      targetWidth = inputWidth * scale;
      targetHeight = inputHeight * scale;
    }
  }

  return { width: toEven(targetWidth), height: toEven(targetHeight) };
}
