import recordings from '../assets/recordings.json' with { type: 'json' };
import { ASSETS, STYLES, chart } from '../shared/rules.js';
import {
  ALBUMS,
  action,
  esc,
  icon,
  tool,
  pad,
  skin,
  sleeve,
  renameSleeve,
  turntable,
  marketIcon,
  excerpt,
  dollars,
} from './ui.js';
import { submit } from './pieces.js';
import { marketPlot } from './market.js';

const mixes = [
  { desc: 'Picked guitar and four-on-the-floor drums.', bars: [6, 12, 8, 19, 15, 7, 16, 10, 6] },
  { desc: 'Rhodes, syncopated bass and alto sax.', bars: [11, 5, 16, 8, 18, 12, 9, 15, 6] },
  { desc: 'Soft piano and strings over a half-time beat.', bars: [5, 9, 13, 17, 18, 14, 10, 7, 5] },
];
const first = [
  'Midnight',
  'Liquid',
  'Golden',
  'Late',
  'Palm',
  'Wild',
  'Neon',
  'Silver',
  'Electric',
  'Quiet',
  'Slow',
  'Sunday',
  'Paper',
  'Secret',
  'Last',
  'Velvet',
  'Pacific',
  'Radio',
  'Solar',
  'Crystal',
];
const second = [
  'Express',
  'Safari',
  'Radio',
  'Taxi',
  'Echo',
  'Break',
  'Street',
  'Sunset',
  'Window',
  'Lights',
  'Signal',
  'Dawn',
  'Motion',
  'Garden',
  'Coast',
  'Stereo',
  'Drive',
  'Parade',
  'Lounge',
  'Hour',
];
const random = (items) => items[Math.floor(Math.random() * items.length)];
const option = (cmd, name, index, title, active, classes = '') =>
  action(
    cmd,
    title,
    'deck-button ' + classes,
    `data-${name}="${index}" aria-pressed="${active === index}"`,
  );

function bars(mix) {
  return `<span class="mix-bars" aria-hidden="true">${mixes[mix].bars.map((n) => `<i style="height:${n}px"></i>`).join('')}</span>`;
}
function sourceTabs(mode, count, ready, disabled) {
  return `<div class="source-tabs segmented" role="group" aria-label="Price source">
    ${action(
      'choose-source',
      `<span class="fresh"></span>Live<span data-progress>${ready ? '' : count + '/32'}</span>`,
      'live-tab',
      `data-source="live" aria-pressed="${mode === 'live'}" ${disabled ? 'disabled' : ''}`,
    )}
    ${action('choose-source', icon('stack', 16) + 'Archive', 'archive-tab', `data-source="archive" aria-pressed="${mode === 'archive'}"`)}
  </div>`;
}
function titleInput(title) {
  return `<div class="title-line">
    <div class="row-between"><label for="new-title">Record title</label><span class="char-count"><span data-characters>${title.length}</span>/24</span></div>
    <div class="copybox"><input type="text" id="new-title" class="text-input" name="title" maxlength="24" value="${esc(title)}" required autocomplete="off" autocapitalize="words" placeholder="Name your record">
      ${tool('new-name', 'sparkle', 'Suggest a title', 'round', 20)}
    </div>
  </div>`;
}

export function validTitle(title) {
  return (
    typeof title === 'string' && title === title.trim() && /^[A-Za-z0-9 .!?'-]{1,24}$/.test(title)
  );
}

export function feedCut(feed, asset) {
  const stamps = feed.stamps;
  if (!stamps.length) return null;
  const prices = stamps.map((s) => s.rates[asset]);
  return {
    asset,
    prices,
    lanes: prices.length === 32 ? chart(prices) : [],
    firstMs: stamps[0].ms,
    intervals: stamps.map((s) => s.ms - stamps[0].ms),
    source: 2,
  };
}
export function archiveCut(index) {
  const row = recordings[index];
  return row ? { ...row, lanes: chart(row.prices), source: 1, index } : null;
}

export class Press {
  constructor({ room, main, sheet, shop, listener }) {
    Object.assign(this, { room, main, sheet, shop, listener });
    this.draft = { title: 'Midnight Taxi', asset: 2, artwork: 5, mix: 1 };
    this.mode = null;
    this.index = null;
    this.previewClip = null;
  }
  get root() {
    return this.main.querySelector('.studio');
  }
  $ = (selector) => this.main.querySelector(selector);
  get available() {
    return this.room.state.recordings.filter((row) => row.asset === this.draft.asset);
  }
  get rolling() {
    return this.mode === 'live';
  }
  get auditioning() {
    return this.listener.record?.serial === 0;
  }
  stopPreview() {
    if (this.auditioning) this.listener.close();
  }
  get title() {
    return this.draft.title.trim() || 'Untitled';
  }
  get liveAllowed() {
    return this.room.state.cluster === 'local' && this.room.state.feed.status !== 'offline';
  }

  suggest() {
    const used = new Set(this.room.state.records.map((r) => r.title));
    used.add(this.title);
    for (let i = 0; i < 120; i++) {
      const label = random(first) + ' ' + random(second);
      if (!used.has(label)) return label;
    }
    return 'One more spin';
  }
  sample() {
    const { feed } = this.room.state;
    if (this.rolling) return feedCut(feed, this.draft.asset);
    return this.available.some((v) => v.index === this.index) ? archiveCut(this.index) : null;
  }
  recording() {
    const clip = this.sample();
    if (!clip || clip.lanes.length !== 32 || (this.rolling && !this.room.state.feed.ready))
      return null;
    return {
      ...this.draft,
      ...clip,
      title: this.title,
      serial: 0,
      artist: this.room.actor,
      lead: { points: 0 },
      backing: { points: 0 },
      assist: { points: 0 },
      ask: 0,
      minimum: 0,
    };
  }

  render() {
    if (this.root) {
      this.updatePrices(true);
      return;
    }
    const { state } = this.room;
    const { feed } = state;
    const { title, artwork, asset, mix } = this.draft;
    this.mode ??=
      this.liveAllowed && ['live', 'connecting'].includes(feed.status) ? 'live' : 'archive';
    if (!this.liveAllowed) this.mode = 'archive';
    if (!this.available.some((v) => v.index === this.index))
      this.index = this.available[0]?.index ?? null;
    this.main.innerHTML = `<div class="press-room"><div class="wrap studio" style="${skin(artwork)}">
      <div class="page-head">
        <div><h1>Press vinyl</h1></div>
      </div>
      <form id="press-form" data-form="press">
       <div class="studio-preview">
         <div class="studio-art">
           <div class="on-deck"></div>
           ${action('preview-draft', icon('headphones', 17) + 'Preview mix', 'preview-pill', 'disabled')}
         </div>
         <div class="studio-tape" data-visual></div>
       </div>
       <div class="studio-controls">
        ${titleInput(title)}
        <div class="studio-group">
          <h2>Cover art</h2>
          <div class="swatches" role="group" aria-label="Choose cover art">
            ${ALBUMS.map((label, i) =>
              action(
                'choose-art',
                `<img draggable="false" src="/art/sleeve-${i}-plain-sm.webp" width="96" height="96" alt=""><span>${icon('check', 14)}</span>`,
                'swatch',
                `data-artwork="${i}" aria-label="${esc(label)} art" title="${esc(label)}" aria-pressed="${artwork === i}"`,
              ),
            ).join('')}
          </div>
        </div>
        <div class="studio-group">
         <h2>Sound</h2>
         <div class="mix-select" role="group" aria-label="Pick a sound">
           ${STYLES.map((style, i) => option('choose-mix', 'mix', i, bars(i) + '<span>' + style + '</span>', mix, 'mix-choice')).join('')}
         </div>
         <p class="hint" data-mix-hint>${mixes[mix].desc}</p>
        </div>
        <div class="studio-group">
         <div class="row-between"><h2>Market</h2>
          ${sourceTabs(this.mode, feed.count, feed.ready, !this.liveAllowed)}
         </div>
         <div class="asset-select" role="group" aria-label="Pick a market">
           ${[2, 0, 1].map((i) => option('choose-asset', 'asset', i, marketIcon(i, 20) + ASSETS[i] + '/USD', asset, 'asset-choice')).join('')}
         </div>
         <div class="archive-selection" data-archives></div>
         <p class="hint" data-source-hint></p>
        </div>
        <div class="studio-end">
          <span class="hint">Free to press · 120 BPM</span>
          ${submit('Press my record', 'record')}
        </div>
        <p class="studio-error" role="alert" hidden></p>
       </div>
      </form>
    </div></div>`;
    this.updateArt();
    this.updatePrices(true);
  }
  updateArt() {
    if (!this.root) return;
    const { artwork } = this.draft;
    this.root.setAttribute('style', skin(artwork));
    const record = { ...this.draft, serial: 0, artist: this.room.actor, title: this.title };
    // Keep the platter and moving arm mounted while the draft is edited.
    let plate = this.$('.on-deck');
    if (plate.dataset.asset !== String(record.asset)) {
      plate.outerHTML = turntable(record, this.room.state.operator);
      plate = this.$('.on-deck');
      plate.dataset.asset = record.asset;
      plate.querySelector('.sleeve').dataset.artwork = artwork;
    }
    const jacket = plate.querySelector('.sleeve');
    if (jacket.dataset.artwork !== String(artwork)) {
      jacket.dataset.artwork = artwork;
      jacket.innerHTML = sleeve(record, this.room.state.operator, { hi: true });
    } else renameSleeve(jacket, record.title);
    this.$('[data-characters]').textContent = this.draft.title.length;
    if (this.auditioning) this.listener.labelDraft(record);
  }
  updatePrices(refresh = false) {
    if (!this.root) return;
    const { state } = this.room,
      { feed } = state;
    const { asset } = this.draft;
    const pending = this.rolling;
    const live = this.liveAllowed;
    const group = this.$('[data-archives]');
    const hint = this.$('[data-source-hint]');
    this.$('[data-progress]').textContent = live && !feed.ready ? feed.count + '/32' : '';
    this.$('.live-tab').disabled = !live;
    this.$('.live-tab').classList.toggle('ready', feed.ready);
    this.$('.live-tab').setAttribute('aria-pressed', String(pending));
    this.$('.archive-tab').setAttribute('aria-pressed', String(!pending));
    if (!pending && !refresh) return;
    const sample = this.sample();
    const ready = !!sample && sample.lanes.length === 32 && (!pending || feed.ready);
    const submit = this.$('[data-submit]');
    const preview = this.$('[data-do=preview-draft]');
    preview.disabled = !ready;
    if (!submit.hasAttribute('aria-busy')) submit.disabled = !ready;

    group.hidden = pending;
    if (pending) {
      hint.textContent = feed.ready
        ? 'Pressing captures the latest 32 quotes at confirmation. A live preview can change as new prices arrive.'
        : feed.status === 'live'
          ? `Collecting ${feed.count} of 32 price quotes. Switch to Archive to press right away.`
          : ['stale', 'reconnecting'].includes(feed.status)
            ? 'Prices paused. Your edits are still here. Wait for quotes or choose Archive.'
            : 'Waiting for live prices. Switch to Archive to use a recorded moment.';
    } else {
      const rows = this.available;
      const exists = rows.some((row) => row.index === this.index);
      const options = `<select id="archive-clip" aria-label="Archived market moment" ${!rows.length ? 'disabled' : ''}>
       ${exists ? '' : `<option value="">${rows.length ? 'Choose another moment' : 'No recordings left'}</option>`}
       ${rows.map((row) => `<option value="${row.index}" ${row.index === this.index ? 'selected' : ''}>${excerpt(row.firstMs)}\u3000/\u3000${pad(row.index + 1)}</option>`).join('')}
      </select>${icon('down', 16)}`;
      const signature = rows.map((row) => row.index).join(',') + '|' + this.index;
      if (group.dataset.options !== signature) {
        group.innerHTML = options;
        group.dataset.options = signature;
      }
      hint.textContent = !rows.length
        ? 'Every archive cut for this market has been pressed. Try another market or the live feed.'
        : !exists
          ? 'A guest just pressed that moment. Choose a different one.'
          : 'Each 16-second Pyth Lazer recording can be pressed once.';
    }
    // A running preview keeps its own 16 seconds of notes. The next press
    // in live mode still samples the latest feed at confirmation.
    if (this.previewClip && this.$('[data-preview-head]')) return;
    this.paintSample(this.previewClip ?? sample, ready, pending);
  }
  paintSample(sample, ready, pending) {
    const { asset } = this.draft;
    const latest = sample?.prices.at(-1);
    this.$('[data-visual]').innerHTML = `
       <div class="row-between"><div class="market-pair">${marketIcon(asset, 19)} ${ASSETS[asset]}/USD</div><b>${latest ? dollars(latest, asset) : 'Awaiting quotes'}</b></div>
       <div class="visual-tape">${sample ? marketPlot(sample.prices, sample.lanes, { showLanes: ready }) : '<div class="no-tape">' + icon('waveform', 32) + '</div>'}${this.previewClip ? '<i data-preview-head></i>' : ''}</div>
       <div class="row-between hint"><span>${this.previewClip ? 'Preview' : pending ? 'Live capture' : 'Archive'} · ${sample ? excerpt(sample.firstMs) : '—'}</span>
        <span data-preview-note>${ready ? '32 notes' : (sample?.prices.length ?? 0) + '/32'}</span>
       </div>`;
  }
  follow(record, index) {
    if (!this.root) {
      this.previewClip = null;
      return;
    }
    if (this.previewClip !== record) {
      this.previewClip = record;
      if (record) this.paintSample(record, true, this.rolling);
      else this.updatePrices(true);
    }
    if (!record) return;
    this.$('[data-preview-head]')?.style.setProperty('--note', index);
    this.$('.studio-tape .row-between b').textContent = dollars(record.prices[index], record.asset);
    this.$('[data-preview-note]').textContent = pad(index + 1, 2) + ' / 32';
  }

  error(message = '') {
    const line = this.$('.studio-error');
    if (!line) return;
    line.hidden = !message;
    line.textContent = message;
  }
  field(el) {
    if (el.id === 'new-title') {
      this.draft.title = el.value;
      this.error();
      this.updateArt();
      return;
    }
    if (el.id === 'archive-clip' && el.value !== '') {
      this.index = Number(el.value);
      this.stopPreview();
      this.updatePrices(true);
    }
  }
  async click(cmd, el) {
    if (cmd === 'preview-draft') {
      const recording = this.recording();
      if (recording) await this.listener.play(recording, 'a');
      return;
    }
    this.error();
    const ds = el.dataset;
    if (cmd === 'new-name') {
      const input = this.$('#new-title');
      input.value = this.suggest();
      this.field(input);
      return;
    }
    const remix = cmd === 'choose-mix' && this.auditioning;
    if (!remix && cmd !== 'choose-art') this.stopPreview();
    if (cmd === 'choose-art') this.draft.artwork = Number(ds.artwork);
    if (cmd === 'choose-mix') {
      this.draft.mix = Number(ds.mix);
      this.$('[data-mix-hint]').textContent = mixes[this.draft.mix].desc;
    }
    if (cmd === 'choose-asset' && this.draft.asset !== Number(ds.asset)) {
      this.draft.asset = Number(ds.asset);
      this.index = this.available[0]?.index ?? null;
    }
    if (cmd === 'choose-source') this.mode = ds.source;
    for (const peer of el.parentElement.querySelectorAll('[aria-pressed]')) {
      peer.setAttribute('aria-pressed', String(peer === el));
    }
    this.updateArt();
    this.updatePrices(true);
    if (remix) {
      const next = { ...this.listener.record, mix: this.draft.mix };
      await this.listener.play(next, 'a', { keep: true, force: true });
    }
  }
  async submit(values, button) {
    this.error();
    const { room, sheet } = this;
    const title = String(values.get('title')).trim();
    if (!validTitle(title)) {
      this.error("Use 1–24 letters A–Z, numbers, spaces or - . ! ? '");
      this.$('#new-title').focus();
      return;
    }
    const params = { ...this.draft, title, ask: 0, minimum: 0 };
    const live = this.rolling;
    if (!live) params.index = this.index;
    if (!this.recording()) return this.error('Wait for 32 quotes or choose another archive.');
    this.stopPreview();
    await sheet.write(button, async () => {
      const form = this.$('#press-form');
      form.inert = true;
      try {
        const outcome = await room.act(live ? 'press' : 'press_archive', params);
        this.index = null;
        this.draft.title = this.suggest();
        this.shop.success(outcome.record, outcome.receipt, 'press');
      } catch (e) {
        this.error(e.message);
        await room.refresh().catch(() => {});
      } finally {
        form.inert = false;
      }
    });
    this.updatePrices(true);
  }
}
