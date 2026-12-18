const scene = (sky, land) => new Blob([`<svg xmlns="http://www.w3.org/2000/svg" width="800" height="500"><rect width="800" height="500" fill="${sky}"/><path d="M0 360 220 120 380 300 540 90 800 340V500H0Z" fill="${land}"/><rect y="370" width="800" height="130" fill="#2b7a99"/></svg>`], { type: 'image/svg+xml' });
function beep() {
  const n = 24000, v = new DataView(new ArrayBuffer(44 + n));
  const str = (o, s) => [...s].forEach((c, i) => v.setUint8(o + i, c.charCodeAt(0)));
  str(0, 'RIFF'); v.setUint32(4, 36 + n, true); str(8, 'WAVEfmt '); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true);
  v.setUint32(24, 8000, true); v.setUint32(28, 8000, true); v.setUint16(32, 1, true); v.setUint16(34, 8, true); str(36, 'data'); v.setUint32(40, n, true);
  for (let i = 0; i < n; i++) v.setUint8(44 + i, 128 + 40 * Math.sin(i / 3));
  return new Blob([v], { type: 'audio/wav' });
}
export const clip = () => new Promise(done => {
  const c = Object.assign(document.createElement('canvas'), { width: 480, height: 270 }), g = c.getContext('2d');
  const rec = new MediaRecorder(c.captureStream(25)), parts = []; let i = 0;
  rec.ondataavailable = e => parts.push(e.data);
  rec.onstop = () => done(new Blob(parts, { type: rec.mimeType }));
  const t = setInterval(() => { g.fillStyle = '#0b3d91'; g.fillRect(0, 0, 480, 270); g.fillStyle = '#fff'; g.beginPath(); g.arc(20 + i * 6, 135, 25, 0, 7); g.fill(); if (++i > 75) { clearInterval(t); rec.stop(); } }, 40);
  rec.start();
});
export const seed = () => ({
  user: { name: 'Alex Johnson', email: 'alex@example.com' }, session: false, links: [], day: '', daily: 0,
  assets: [
    ['vacation.jpg', 'image', scene('#8ec9f5', '#2f5d46'), ['beach', 'sea', 'mountains', 'sky', 'landscape', 'holiday']],
    ['birthday.mp4', 'video', null, ['party', 'celebration', 'cake', 'friends', 'birthday']],
    ['song.mp3', 'audio', beep(), ['music', 'song', 'audio', 'sound']],
    ['app.apk', 'application', new Blob(['demo apk']), ['android', 'app', 'mobile', 'software']],
    ['archive.zip', 'archive', new Blob(['demo zip']), ['archive', 'zip', 'compressed', 'backup']],
  ].map(([originalName, category, blob, tags], i) => ({ _id: String(i + 1), originalName, category, blob, size: [2400000, 48700000, 4200000, 18700000, 12100000][i], visibility: 'private', status: 'ready', createdAt: new Date(Date.now() - (i + 1) * 72e5).toISOString(), ai: { tags, flagged: false } })),
});
