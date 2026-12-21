import { esc, icon, artSource } from './ui.js';
import { copyText } from './dialogs.js';
import { filename } from './music-files.js';
import { saveBlob } from './pieces.js';
import { cardData, signedTarget } from './card-data.js';
import { arcadePacket } from './arcade-file.js';
import { newChallenge } from './challenge.js';
import { printSocial } from './card-print.js';

export function arcadeCard(entry, operator) {
  return {
    model: cardData({ entry }),
    art: { operator, source: artSource(entry.record, operator), packet: arcadePacket(entry) },
  };
}
export function recordCard(checked, edition, cover, practice = null) {
  const item = signedTarget(checked, edition.links);
  if (!item)
    throw Error('This recording needs its own signed player. Save the original sleeve PNG instead.');
  const packet = { format: 'bta.png.v1', edition, cover };
  if (practice) packet.challenge = newChallenge(edition, checked, practice.record.run.notes).payload;
  const model = cardData(
    practice ? { entry: practice } : { ...item, cluster: edition.source.cluster },
  );
  return {
    model,
    art: { operator: edition.source.operator, source: 'data:image/webp;base64,' + cover, packet },
  };
}

function links(m) {
  if (!m.target.online) return '';
  const url = encodeURIComponent(m.target.value),
    text = encodeURIComponent(m.sentence);
  const link = (href, label) =>
    `<a href="${esc(href)}" target="_blank" rel="noreferrer noopener">${label} ${icon('diagonal', 14)}</a>`;
  return (
    link('https://twitter.com/intent/tweet?text=' + text + '&url=' + url, 'X') +
    link('https://t.me/share/url?url=' + url + '&text=' + text, 'Telegram')
  );
}

function nativePayload(file, m) {
  if (!navigator.share) return null;
  const title = 'Beat the Ask · ' + m.r.title;
  const text = m.post;
  const options = [{ files: [file], title, text }, { files: [file] }];
  if (m.target.online) options.push({ title, text: m.sentence, url: m.target.value });
  for (const payload of options) {
    try {
      if (navigator.canShare?.(payload) || (!navigator.canShare && payload.url)) return payload;
    } catch {}
  }
  return null;
}

// The first click only prepares a local image. Native sharing always uses
// another explicit gesture after drawing and receipt checks are complete.
export async function shareCard(load) {
  if (document.querySelector('.share-sheet[open]')) return;
  const dialog = document.createElement('dialog');
  dialog.className = 'share-sheet';
  dialog.setAttribute('aria-labelledby', 'card-label');
  dialog.innerHTML = `<div class="card-head"><h2 id="card-label">Playable card</h2>
    <button type="button" class="close-btn deck-button" aria-label="Close card" autofocus>${icon('x', 20)}</button></div>
    <div class="card-content"><p role="status"><span class="loader"></span> Preparing your card…</p></div>`;
  const root = dialog.querySelector('.card-content');
  let url;
  dialog.addEventListener(
    'close',
    () => {
      if (url) URL.revokeObjectURL(url);
      dialog.remove();
    },
    { once: true },
  );
  dialog.addEventListener('keydown', (event) => event.stopPropagation());
  dialog.querySelector('button').addEventListener('click', () => dialog.close());
  document.body.append(dialog);
  dialog.showModal();
  try {
    const { model: m, art } = await load();
    if (!dialog.open) return;
    const png = await printSocial(m, art);
    if (!dialog.open) return;
    const file = new File([png], filename(m.r) + '-Card.png', { type: 'image/png' });
    const send = nativePayload(file, m);
    url = URL.createObjectURL(png);
    const hint = m.target.online
      ? 'Scan for practice, or share the link with a friend.'
      : 'On another device, open the arcade and choose My takes → Open code → Read QR image.';
    const kind = art.packet.format === 'bta.png.v1' ? 'the record player' : 'My takes';
    root.innerHTML = `
      <div class="card-view"><img src="${esc(url)}" width="1080" height="1350" alt="${esc(m.invitation + ' · ' + m.r.title + '. ' + m.prefix + '. ' + hint)}"></div>
      <div class="card-actions">
        <h3>${esc(m.invitation)}</h3>
        <p>${hint} The QR opens unsigned practice.</p>
        <div class="card-options">
          <button type="button" data-card-save class="btn primary">${icon('download', 17)}Save PNG</button>
          ${send ? `<button type="button" data-card-native class="btn outline">${icon('share', 16)}${send.files ? 'Share card' : 'Share link'}</button>` : ''}
        </div>
        <label>Caption for X, Telegram or Discord
          <textarea readonly rows="4">${esc(m.post)}</textarea>
        </label>
        <div class="card-copy"><button type="button" data-copy-post>${icon('copy', 15)}Copy caption</button>${links(m)}</div>
        <p class="card-report" role="status">Open the original PNG in ${kind} to hear it. Attach it as a file to keep the music.</p>
      </div>`;
    const status = root.querySelector('.card-report');
    root.querySelector('[data-card-save]').addEventListener('click', () => {
      saveBlob(file, file.name);
      status.textContent = 'Card ready. Send the original file to keep the playable recording.';
    });
    root.querySelector('[data-copy-post]').addEventListener('click', async () => {
      try {
        await copyText(m.post);
        status.textContent = m.target.online
          ? 'Caption and link copied.'
          : 'Caption copied. Attach the QR image when you post.';
      } catch {
        root.querySelector('textarea').select();
        status.textContent = 'Copy the selected caption.';
      }
    });
    root.querySelector('[data-card-native]')?.addEventListener('click', async (event) => {
      const button = event.currentTarget;
      button.disabled = true;
      try {
        await navigator.share(send);
      } catch (error) {
        if (error.name !== 'AbortError')
          status.textContent = 'Sharing unavailable here. Save the PNG and copy the caption instead.';
      } finally {
        button.disabled = false;
      }
    });
  } catch (error) {
    root.replaceChildren();
    const message = document.createElement('p');
    message.setAttribute('role', 'alert');
    message.textContent = error.message || 'Card unavailable. Try saving the original PNG.';
    root.append(message);
  }
}
