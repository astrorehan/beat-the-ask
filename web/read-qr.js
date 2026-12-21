import jsQR from 'jsqr';

// A URL is just a carrier for a practice fragment. Never navigate to,
// fetch, or open content from the scanned origin.
export function inviteCode(text) {
  if (typeof text !== 'string' || text.length > 768)
    throw Error('Use the full practice link or code.');
  const raw = text.trim();
  let code = raw;
  if (!raw.startsWith('#')) {
    const url = new URL(raw);
    if (!/^https?:$/.test(url.protocol)) throw Error('Unsupported link.');
    code = url.hash;
  }
  if (!/^#(?:race|duet|press)=/.test(code) && !/^#play=[1-8]$/.test(code))
    throw Error('No Beat the Ask practice code.');
  return code;
}

export async function readQrImage(file) {
  if (!file || !file.size || file.size > 10_000_000) throw Error('Choose a QR image under 10 MB.');
  const head = new Uint8Array(await file.slice(0, 12).arrayBuffer());
  const isPng = head[0] === 137 && head[1] === 80 && head[2] === 78 && head[3] === 71;
  const isJpg = head[0] === 255 && head[1] === 216 && head[2] === 255;
  const isWebp =
    String.fromCharCode(...head.slice(0, 4)) === 'RIFF' &&
    String.fromCharCode(...head.slice(8)) === 'WEBP';
  if (!isPng && !isJpg && !isWebp) throw Error('Choose a PNG, JPEG or WebP image.');
  const image = new Image();
  const url = URL.createObjectURL(file);
  try {
    image.src = url;
    await image.decode();
    const w = image.naturalWidth,
      h = image.naturalHeight;
    if (!w || !h || w * h > 25_000_000)
      throw Error('Crop the picture around the QR code and try again.');
    const canvas = document.createElement('canvas');
    const context = canvas.getContext('2d', { willReadFrequently: true });
    const scan = (x, y, width, height, limit) => {
      const scale = Math.min(limit / Math.max(width, height), 2);
      const cols = (canvas.width = Math.max(1, Math.round(width * scale)));
      const rows = (canvas.height = Math.max(1, Math.round(height * scale)));
      context.fillStyle = '#fff';
      context.fillRect(0, 0, cols, rows);
      context.drawImage(image, x, y, width, height, 0, 0, cols, rows);
      const result = jsQR(context.getImageData(0, 0, cols, rows).data, cols, rows, {
        inversionAttempts: 'dontInvert',
      });
      return result?.data;
    };
    // Try the ticket area first on a 4:5 card. For screenshots, camera
    // photos and cropped codes, look across the full frame as well.
    const data =
      (Math.abs(w / h - 0.8) < 0.02 && scan(0.54 * w, 0.47 * h, 0.46 * w, 0.46 * h, 720)) ||
      scan(0, 0, w, h, 1440);
    if (!data) throw Error('No readable QR. Try the original picture or crop closer to the code.');
    try {
      return inviteCode(data);
    } catch {
      throw Error('Use a Beat the Ask practice QR. No links were opened.');
    }
  } finally {
    URL.revokeObjectURL(url);
  }
}
