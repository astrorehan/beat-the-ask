import { icon, tool } from './ui.js';

const label = (active) => (active ? 'Exit full screen' : 'Enter full screen');
const glyph = (active) => (active ? 'shrink' : 'expand');
export function screenControl() {
  if (
    typeof document === 'undefined' ||
    !document.fullscreenEnabled ||
    !document.documentElement.requestFullscreen
  )
    return '';
  const active = !!document.fullscreenElement;
  return tool('fullscreen', glyph(active), label(active), 'bare screen-toggle', 20);
}

// Full screen is entered only on a deliberate button click. Keep the whole
// document visible so a notice or confirmation can still sit over the stage.
let owned = false;
function refresh() {
  const active = !!document.fullscreenElement;
  if (!active) owned = false;
  const button = document.querySelector('#stage .screen-toggle');
  if (!button) return;
  button.title = label(active);
  button.setAttribute('aria-label', label(active));
  button.innerHTML = icon(glyph(active), 20);
}
export async function toggleScreen() {
  const stage = document.querySelector('#stage');
  if (stage.hidden) return;
  document.addEventListener('fullscreenchange', refresh);
  try {
    if (document.fullscreenElement) await document.exitFullscreen();
    else {
      await document.documentElement.requestFullscreen();
      owned = true;
      if (stage.hidden) return releaseScreen();
    }
    if (stage.contains(document.activeElement)) stage.focus({ preventScroll: true });
  } catch {
    throw Error('Full screen is unavailable in this browser. You can keep playing here.');
  }
}
export function releaseScreen() {
  if (!owned) return;
  owned = false;
  if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
}

// Native Escape is handled by the browser on most platforms. Environments
// which pass it through should leave presentation mode before leaving a turn.
export function exitOnEscape(event) {
  if (!document.fullscreenElement) return false;
  event.preventDefault();
  if (!event.repeat) document.exitFullscreen().catch(() => {});
  return true;
}
