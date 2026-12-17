export const size = (b = 0) => b < 1024 ? `${b} B` : b < 1048576 ? `${(b/1024).toFixed(1)} KB` : b < 1073741824 ? `${(b/1048576).toFixed(1)} MB` : `${(b/1073741824).toFixed(2)} GB`;
export const date = d => new Date(d).toLocaleString();
export const ago = d => {
  const s = Math.max(0, (Date.now() - new Date(d)) / 1000);
  if (s < 60) return 'Just now';
  if (s < 3600) return `${Math.floor(s / 60)} min ago`;
  if (s < 86400) { const h = Math.floor(s / 3600); return `${h} hour${h > 1 ? 's' : ''} ago`; }
  if (s < 172800) return 'Yesterday';
  return `${Math.floor(s / 86400)} days ago`;
};
export const until = d => {
  if (!d) return 'No limit · never expires';
  const s = (new Date(d) - Date.now()) / 1000;
  if (s <= 0) return 'Expired';
  if (s < 3600) return `Expires in ${Math.max(1, Math.round(s / 60))} min`;
  if (s < 86400) { const h = Math.round(s / 3600); return `Expires in ${h} hour${h > 1 ? 's' : ''}`; }
  const n = Math.round(s / 86400); return `Expires in ${n} day${n > 1 ? 's' : ''}`;
};
export const TYPES = { image:'jpg jpeg png webp gif svg avif', video:'mp4 mov webm mkv avi', audio:'mp3 wav aac flac ogg m4a opus', application:'apk', archive:'zip' };
export const categoryOf = name => { const ext = name.split('.').pop().toLowerCase(); return Object.keys(TYPES).find(k => TYPES[k].split(' ').includes(ext)); };
export const copy = text => navigator.clipboard?.writeText(text).catch(() => {});
export const refreshUsage = () => dispatchEvent(new Event('cloudbox:usage'));
