import { icon } from './ui.js';

// A listening copy is handled in the no-network player document. File
// objects cross the same-origin frame boundary with structured clone. No
// upload, mutation of the shop or decoding of arbitrary artwork is needed.
export class RecordDrop {
  constructor({ game, listener, sheet }) {
    Object.assign(this, { game, listener, sheet });
    const dialog = (this.dialog = document.querySelector('#record-drop'));
    const hint = (this.hint = document.querySelector('#drop-hint'));
    hint.innerHTML =
      icon('record', 54) + '<b>Drop a playable PNG sleeve</b><span>Opened on this device</span>';
    dialog.addEventListener('close', () => {
      this.pending = null;
      this.frame = null;
      this.loaded = false;
      dialog.replaceChildren();
    });
    window.addEventListener('message', (ev) => {
      if (!this.frame || ev.origin !== location.origin || ev.source !== this.frame.contentWindow)
        return;
      if (ev.data?.type === 'player-ready') {
        this.loaded = true;
        this.deliver();
      } else if (ev.data?.type === 'player-leave') dialog.close();
    });
    const done = () => {
      hint.hidden = true;
    };
    document.addEventListener('dragover', (e) => {
      if (!e.dataTransfer?.types.includes('Files')) return;
      e.preventDefault();
      const disabled = this.blocked();
      e.dataTransfer.dropEffect = disabled ? 'none' : 'copy';
      if (disabled || dialog.open || sheet.open) return;
      hint.hidden = false;
      clearTimeout(this.timer);
      this.timer = setTimeout(done, 1100);
    });
    document.addEventListener('dragleave', (e) => {
      if (!e.relatedTarget) done();
    });
    document.addEventListener('dragend', done);
    document.addEventListener('drop', (e) => {
      if (!e.dataTransfer?.types.includes('Files')) return;
      e.preventDefault();
      done();
      const file = e.dataTransfer.files[0];
      if (!file || this.blocked() || sheet.open) return;
      this.open(file);
    });
  }
  blocked() {
    return this.game.active || this.sheet.locked || !!document.querySelector('.album-sheet[open]');
  }
  deliver() {
    if (!this.loaded || !this.pending) return;
    this.frame.contentWindow.postMessage(this.pending, location.origin);
    this.pending = null;
  }
  open(file = null, example = false, recording = null, asSold = false) {
    if (this.blocked()) return;
    this.pending = recording
      ? { type: 'sale-copy', recording }
      : file
        ? { type: 'record-file', file }
        : null;
    if (this.dialog.open) return this.deliver();
    this.sheet.close(true);
    this.listener.close();
    const panel = this.dialog;
    const devnet = example === 'devnet';
    const sample = devnet
      ? '/devnet.html'
      : example === 'race'
        ? '/example.html#challenge'
        : '/example.html';
    // These four local playback settings are read synchronously by the
    // embedded copy. No preference, guest ID or key is added to the URL.
    const { silent, volume, reduce, captions } = this.game.prefs;
    panel.innerHTML = `<div class="drop-top"><button type="button" class="btn outline" data-return-store>
      ${icon('back', 17)} Back to store
     </button>
     <span>${devnet ? 'Devnet replay · Test credits' : example ? 'Sample duet · Local validators' : asSold ? 'As sold · Listening copy' : 'Listening copy'}</span></div>
     <iframe src="${example ? sample : '/turntable.html'}" title="${example ? 'Example duet' : 'Record file player'}"
       data-silent="${!!silent}" data-volume="${Number(volume)}" data-reduce="${!!reduce}" data-captions="${!!captions}"
       allow="autoplay; fullscreen" referrerpolicy="no-referrer"></iframe>`;
    panel.querySelector('button').addEventListener('click', () => panel.close());
    this.frame = panel.querySelector('iframe');
    panel.showModal();
  }
}
