import fs from 'fs';
import path from 'path';
import crypto from 'crypto';

const UPLOAD_DIR = path.join(process.cwd(), 'public', 'uploads');
export const MAX_VIDEO_BYTES = 50 * 1024 * 1024; // 50MB
export const MAX_IMAGE_BYTES = 10 * 1024 * 1024; // 10MB

const EXT = {
  'video/mp4': '.mp4',
  'video/webm': '.webm',
  'video/ogg': '.ogv',
  'video/quicktime': '.mov',
  'image/jpeg': '.jpg',
  'image/png': '.png',
  'image/gif': '.gif',
  'image/webp': '.webp',
};

// Lưu file ảnh/video, trả về { url, kind }
export async function saveMedia(file) {
  if (!file || typeof file.arrayBuffer !== 'function') return null;

  const type = file.type || '';
  const isImage = type.startsWith('image/');
  const isVideo = type.startsWith('video/');
  if (!isImage && !isVideo) {
    throw new Error('Chỉ hỗ trợ tệp ảnh hoặc video');
  }
  if (isVideo && file.size > MAX_VIDEO_BYTES) {
    throw new Error('Video vượt quá 50MB');
  }
  if (isImage && file.size > MAX_IMAGE_BYTES) {
    throw new Error('Ảnh vượt quá 10MB');
  }

  fs.mkdirSync(UPLOAD_DIR, { recursive: true });
  const ext = EXT[type] || path.extname(file.name || '') || (isVideo ? '.mp4' : '.jpg');
  const name = `${Date.now()}-${crypto.randomBytes(6).toString('hex')}${ext}`;
  const buffer = Buffer.from(await file.arrayBuffer());
  fs.writeFileSync(path.join(UPLOAD_DIR, name), buffer);

  return { url: `/uploads/${name}`, kind: isVideo ? 'video' : 'image' };
}
