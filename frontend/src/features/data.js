import { Film, Folder, Image as ImageIcon, KeyRound, Fingerprint, ScanSearch, ScrollText, ShieldCheck, Smartphone, Zap } from 'lucide-react';

export const FEATURES = [
  [ShieldCheck, 'Private by default', 'Objects live in private S3 storage and open only via short-lived signed URLs.'],
  [Zap, 'Direct & fast', 'Uploads stream straight to object storage with automatic micro & thumbnail variants.'],
  [Smartphone, 'Ready anywhere', 'Preview images, transcode video resolutions, stream audio, or share expiring links.'],
];

export const SECURITY_ITEMS = [
  ['Argon2id + Rotating Sessions', 'Passwords use Argon2id; refresh cookies rotate on every request with replay detection.', KeyRound],
  ['Self-hosted PoW CAPTCHA + OTP', 'Auth endpoints are protected by a self-hosted proof-of-work check, rate limits, and 5-minute OTPs.', Fingerprint],
  ['Content & Demuxer Checks', 'Uploads verify magic bytes; video transcoding enforces file-only demuxers and size caps.', ScanSearch],
  ['Audit Trail & Health', 'Logins, sharing, and deletions are recorded in capped MongoDB audit logs.', ScrollText],
];

export const SAMPLE_OBJECTS = [
  ['design-system.png', 'Image', '1.4 MB', 'Private', ImageIcon],
  ['product-demo.mp4', 'Video · 720p', '18.2 MB', 'Link (24h)', Film],
  ['release-v1.zip', 'Archive', '6.8 MB', 'Private', Folder],
];
