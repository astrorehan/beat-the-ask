import qrcode from 'qrcode-generator';
import { arcadeAddress } from './arcade-link.js';

// A scannable image can outlive a forwarding session. Keep file paths,
// private hosts, ports of local preview servers and guest IDs out of it.
export function shareTarget(code, here = location) {
  const { href, local } = arcadeAddress(code, here);
  const host = here.hostname.toLowerCase().replace(/\.$/, '');
  const privateHost =
    local ||
    !host.includes('.') ||
    /^(?:[\d.]+|.*\.(?:local|localhost|internal|test|invalid|lan|home|example|localdomain))$/.test(
      host,
    );
  const online =
    !!href &&
    !privateHost &&
    here.protocol === 'https:' &&
    !here.username &&
    !here.password &&
    href.length <= 676 &&
    /^[\x21-\x7e]+$/.test(href);
  return { online, code, value: online ? href : code };
}

// Fixed colors, integer modules and a four-module white quiet zone survive
// recompression. No redirect, network request, tracking pixel or shortener.
export function matrix(value) {
  const qr = qrcode(0, value.length <= 180 ? 'Q' : 'M');
  qr.addData(value, 'Byte');
  qr.make();
  return qr;
}
export function drawCode(ctx, value, x, y, space) {
  const qr = matrix(value);
  const n = qr.getModuleCount();
  const cell = Math.floor(space / (n + 8));
  const offset = Math.floor((space - n * cell) / 2);
  ctx.fillStyle = '#fff';
  ctx.fillRect(x, y, space, space);
  ctx.fillStyle = '#10101a';
  for (let row = 0; row < n; row++)
    for (let col = 0; col < n; col++)
      if (qr.isDark(row, col))
        ctx.fillRect(x + offset + col * cell, y + offset + row * cell, cell, cell);
}
