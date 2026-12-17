export const rotated = v => Math.abs(Number(v.side_data_list?.find(d => 'rotation' in d)?.rotation ?? v.tags?.rotate ?? 0)) % 180 === 90;
