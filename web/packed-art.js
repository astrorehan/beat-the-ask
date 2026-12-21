// Offline CSS carries its own artwork. Resolve each WebP to a small URL
// once, so a change to a score or key doesn't expand kilobytes of data
// during style recalculation. The source file stays fully self-contained.
const pictures = new Set();
const embedded = /^url\(\s*["']?data:image\/webp;base64,([\w+/=]+)["']?\s*\)$/;

export function decodeArt(text) {
  if (Uint8Array.fromBase64) return Uint8Array.fromBase64(text);
  const raw = atob(text);
  const bytes = new Uint8Array(raw.length);
  for (let i = 0; i < raw.length; i++) bytes[i] = raw.charCodeAt(i);
  return bytes;
}

export function loadPackedArt(link) {
  if (!link?.sheet || typeof URL.createObjectURL !== 'function') return;
  try {
    const rule = link.sheet.cssRules[0];
    if (rule?.selectorText !== ':root') return;
    const props = rule.style;
    for (const name of Array.from(props)) {
      if (!name.startsWith('--packed-')) continue;
      const match = embedded.exec(props.getPropertyValue(name).trim());
      if (!match) continue;
      const file = new Blob([decodeArt(match[1])], { type: 'image/webp' });
      const url = URL.createObjectURL(file);
      // Every cover and background can be used until this document closes.
      // The browser releases all its object URLs when the document unloads.
      pictures.add(url);
      props.setProperty(name, 'url("' + url + '")');
    }
  } catch {
    // A restricted file viewer may deny stylesheet access. Any untouched
    // entries are still valid data URLs and require no network access.
  }
}

// The print renderer only accepts the original embedded WebP or a URL we
// created from it. Never follow an arbitrary URL supplied by a record.
export function packedImage(value) {
  const source = embedded.exec(value);
  if (source) return 'data:image/webp;base64,' + source[1];
  const url = /^url\(\s*["']?(blob:[^'")\s]+)["']?\s*\)$/.exec(value)?.[1];
  return pictures.has(url) ? url : null;
}
