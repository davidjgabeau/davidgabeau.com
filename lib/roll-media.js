import { createCipheriv, createDecipheriv, randomBytes } from 'node:crypto';

// Files in the public repository contain only the nonce, tag and ciphertext.
// Keep this independent of the rotating session secret.
function mediaKey() {
  const hex = process.env.ROLL_MEDIA_KEY?.trim();
  if (!/^[a-f0-9]{64}$/.test(hex ?? '')) throw new Error('Missing camera roll media key');
  return Buffer.from(hex, 'hex');
}

export function sealPhoto(name, webp) {
  const nonce = randomBytes(12);
  const cipher = createCipheriv('aes-256-gcm', mediaKey(), nonce);
  cipher.setAAD(Buffer.from(name));
  const body = Buffer.concat([cipher.update(webp), cipher.final()]);
  return Buffer.concat([nonce, cipher.getAuthTag(), body]);
}

export function openPhoto(name, bytes) {
  const cipher = createDecipheriv('aes-256-gcm', mediaKey(), bytes.subarray(0, 12));
  cipher.setAAD(Buffer.from(name));
  cipher.setAuthTag(bytes.subarray(12, 28));
  return Buffer.concat([cipher.update(bytes.subarray(28)), cipher.final()]);
}
