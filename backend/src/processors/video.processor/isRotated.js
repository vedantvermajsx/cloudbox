export function isRotated(stream) {
  const angle = stream.side_data_list?.find((item) => 'rotation' in item)?.rotation ?? stream.tags?.rotate ?? 0;
  return Math.abs(Number(angle)) % 180 === 90;
}
