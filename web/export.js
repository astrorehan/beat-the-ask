import { panel, recordBar, menu, menuItem, tip, attr, full, dataID, saveBlob } from './pieces.js';
import { songButton, tool, action } from './ui.js';
import { downloadMusic, filename } from './music-files.js';
import { portableDocument } from './portable-document.js';
import { printSleeve } from './press-print.js';

function musicOption(r, side, title, copy) {
  const data = dataID(r) + attr('side', side);
  return `<div class="music-file">
    <div>
      <b>${title}</b><span>${copy}</span>
    </div>
    ${tool('listen', 'play', 'Listen to ' + title, 'round', 15, data)}
    ${action('save-wav', 'WAV', 'file-option', data + ' aria-label="Download ' + title + ' WAV"')}
    ${action('save-midi', 'MIDI', 'file-option', data + ' aria-label="Download ' + title + ' MIDI"')}
   </div>`;
}
export function exportPanel(room, r, back) {
  const a = musicOption(r, 'a', 'Side A', 'Original');
  const b = r.lead.points ? musicOption(r, 'b', 'Side B', r.backing.points ? 'Duet' : 'Solo') : '';
  const assist = r.assist.points ? musicOption(r, 'assist', 'Assist', 'Shared take') : '';
  return panel(
    'Download music',
    `${recordBar(room, r, { cmd: null })}
    <section class="save-player">
      <div class="row-between"><h3>Offline record</h3><span class="file-label">HTML</span></div>
      <p>Listen, play along and check the signatures in one file. Open it in a browser without an internet connection.</p>
      ${full('save-player', 'Download playable record', 'download', 'primary', dataID(r))}
    </section>
    <section class="audio-downloads">
      <h3>Audio &amp; notes</h3>
      ${songButton(r, { wide: true })}
      <div class="file-choices">${a}${b}${assist}</div>
      <p class="hint">WAV keeps the stereo sound at 48 kHz. MIDI gives you editable notes and a backing guide for your own instruments.</p>
    </section>
    <div class="export-art">
     ${menu(
       menuItem(
         'save-png',
         'record',
         'Playable sleeve · PNG',
         'Open the original image in Beat the Ask to hear it.',
         dataID(r),
         'download',
       ),
     )}
     <p class="hint">Send the PNG as a file. Apps that resize images can remove the music and public receipts.</p>
    </div>
    ${tip('Share a listening copy freely. The original token stays with its owner.', 'secure')}`,
    { back, art: r.artwork, classes: 'export-panel' },
  );
}

export class Exporter {
  constructor({ room, sheet, deck }) {
    Object.assign(this, { room, sheet, deck });
  }
  click(cmd, el, serial) {
    const { room, sheet, deck } = this;
    if (cmd === 'export') {
      this.picked = room.record(serial);
      if (!this.picked) throw Error('Record unavailable.');
      const pick = this.picked;
      return sheet.show((back) => exportPanel(room, pick, back), { push: true });
    }
    const r = cmd === 'save-art' ? room.record(serial) : this.picked;
    if (!r || r.serial !== serial) throw Error('Open the current record again.');
    if (cmd === 'save-art' && (!el.dataset.proof || r.proof.latest !== el.dataset.proof))
      throw Error('The recording has changed. Open its current sleeve in My records.');
    return sheet.write(el, async () => {
      const side = el.dataset.side;
      if (cmd === 'save-player') {
        const file = await portableDocument(room, r);
        saveBlob(new Blob([file], { type: 'text/html;charset=utf-8' }), filename(r) + '.html');
      } else if (cmd === 'save-png' || cmd === 'save-art') {
        const blob = await printSleeve(room, r);
        saveBlob(blob, filename(r) + '.png');
      } else {
        if (!['a', 'b', 'assist'].includes(side)) throw Error('Choose an available side.');
        await downloadMusic(deck, r, side, cmd === 'save-wav' ? 'wav' : 'mid');
      }
      sheet.message(
        cmd === 'save-player'
          ? 'Playable record ready. Open the HTML file in your browser.'
          : cmd === 'save-art'
            ? 'Playable sleeve ready. Share the original PNG to keep the music and receipts.'
            : 'Your download is ready.',
      );
    });
  }
}
