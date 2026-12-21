import { credits, price, review } from '../shared/rules.js';
import { INSTRUMENTS } from '../audio/catalog.js';
import { responseAt, responsePart } from './harmony.js';
import { esc, icon } from './ui.js';

export function mixName({ lead, backing }) {
  if (lead && backing) return 'Duet';
  if (backing) return 'First part';
  return lead ? 'Solo' : 'Side A';
}

// Only show an actual sale when the two parts have been linked to that
// sale by openEdition. A direct purchase or later owner recording may
// contain the very same instruments without either guest being the buyer.
export function mixStory(score, { story, practice, terms, resold }) {
  if (!score.backing || !score.lead) return null;
  if (practice ? !terms?.ask : !story?.first) return null;
  const { ask, minimum } = practice ? terms : story;
  const lead = review(score.lead).points;
  const help = review(score.backing).points;
  const quote = practice ? price(ask, minimum, help, lead) : story.quote;
  const solo = price(ask, minimum, 0, lead).total;
  const amount = (value) => credits(value) + ' cr';
  if (practice)
    return {
      'Side A': 'Practice · Ask ' + amount(ask),
      'First part': 'Practice · Passed at ' + amount(quote.publicPrice),
      Solo: 'Practice · If solo ' + amount(solo),
      Duet: 'Practice · Duet ' + amount(quote.total),
    };
  return {
    'Side A': 'Market · Asked ' + amount(ask),
    'First part': 'Pass · Next ask ' + amount(quote.publicPrice),
    Solo: 'If solo · Would pay ' + amount(solo),
    Duet:
      (resold ? 'Original duet · Paid ' : 'Duet · Paid ') +
      amount(quote.total) +
      (quote.helper ? ' · Helper earned ' + amount(quote.helper) : ''),
  };
}

export function musicianRows(track, score, labels) {
  if (!score.lead && !score.backing)
    return '<p class="album-story">Play a round to add your notes to this record.</p>';
  const row = (key, instrument) => {
    if (!score[key]) return '';
    const events = responsePart(score, score[key], key === 'backing');
    const count = events.filter(Boolean).length;
    const notes = count + ' note' + (count === 1 ? '' : 's');
    const label = esc(labels[key]),
      name = INSTRUMENTS[instrument];
    const bars = events
      .map((event) =>
        event ? '<i style="--pitch:' + (4 + event.lane * 2 + event.grade) + 'px"></i>' : '<i></i>',
      )
      .join('');
    return `<button type="button" class="album-musician" data-musician="${key}" disabled
      aria-label="${label} · ${name} · ${notes}" aria-pressed="true">
      <span class="album-speaker">${icon('volume', 15)}</span>
      <span class="album-player">${label}</span><b>${name}</b>
      <span class="album-points">${notes}</span>
      <span class="album-notes" aria-hidden="true">${bars}</span>
    </button>`;
  };
  return `<div class="album-cast" role="group" aria-label="Switch each player on or off">
      ${row('backing', track.parts[2])}${row('lead', track.parts[1])}
    </div>`;
}

// The player markers follow the same sub-beat timing as the instrument,
// including silent notes. No CSS timers, so pauses and seeks stay in sync.
export function mixer(panel, score, metadata) {
  const { practice } = metadata;
  let prices = mixStory(score, metadata);
  const master = panel.querySelector('[data-lp="parts"]');
  const liner = panel.querySelector('.album-version');
  const active = { backing: !!score.backing, lead: !!score.lead };
  const players = [...panel.querySelectorAll('[data-musician]')].map((button) => {
    const key = button.dataset.musician;
    const first = key === 'backing';
    return {
      button,
      key,
      first,
      events: responsePart(score, score[key], first),
      bars: [...button.querySelectorAll('.album-notes i')],
      last: -1,
    };
  });
  function paint() {
    const name = mixName(active);
    liner.textContent = prices?.[name] ?? (practice ? 'Practice · ' : '') + name + ' · 120 BPM';
    panel.querySelector('[data-disc-side]').textContent = active.lead || active.backing ? 'B' : 'A';
    if (!master) return;
    const count = players.filter(({ key }) => active[key]).length;
    const all = count === players.length;
    master.setAttribute('aria-pressed', count && !all ? 'mixed' : String(all));
    master.querySelector('span').textContent = all
      ? 'Players on'
      : count
        ? '1 of 2 on'
        : 'Players off';
    for (const { key, button } of players) {
      button.setAttribute('aria-pressed', String(active[key]));
      button.title = (active[key] ? 'Mute ' : 'Unmute ') + button.querySelector('b').textContent;
      button.querySelector('.album-speaker').innerHTML = icon(active[key] ? 'volume' : 'muted', 15);
    }
  }
  paint();
  return {
    active,
    link(story) {
      prices = mixStory(score, { story });
      paint();
    },
    enable() {
      if (master) master.disabled = false;
      for (const { button } of players) button.disabled = false;
    },
    toggle(key) {
      if (key) {
        if (score[key] && Object.hasOwn(active, key)) active[key] = !active[key];
      } else {
        const on = players.some(({ key }) => !active[key]);
        for (const { key } of players) active[key] = on;
      }
      paint();
    },
    follow(scene, t) {
      for (const row of players) {
        const relevant = active[row.key] && (scene === 6 || scene === (row.first ? 3 : 5));
        const index = relevant ? responseAt(row.events, (t - scene * 16) * 1000, row.first) : -1;
        if (index === row.last) continue;
        row.bars[row.last]?.classList.remove('sounding');
        row.last = index;
        if (row.events[index]) row.bars[index].classList.add('sounding');
      }
    },
  };
}
