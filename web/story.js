import { BEAT, KEYS, credits, price } from '../shared/rules.js';
import { priceTrail } from './sale.js';
import { soloOffers } from './duet.js';
import { TapProof } from './tap-proof.js';
import { action, icon, money, portrait, coin } from './ui.js';
import { one } from './pieces.js';

const stamp = (heading, value, aside, kind = '', face = '') => `<div class="story-stamp ${kind}">
  ${face}
  <div><small>${heading}</small><strong>${money(value)}</strong><span>${aside}</span></div>
</div>`;

export function saleActions(story) {
  if (!story) return '';
  return `<div class="story-actions">
    ${one('challenge', challengeLabel(story), 'play', 'challenge-btn primary')}
    ${action('play-sale', replayLabel(story), 'btn story-btn outline')}
  </div>`;
}
const replayLabel = (story) => icon('retry', 18) + 'Replay · ' + (story.first ? '32' : '16') + ' sec';

export function saleView(story, example, purchase = null, devnet = false) {
  if (!story && !purchase) return '';
  const { ask, minimum, sale, quote: q } = story ?? purchase;
  const label = devnet
    ? 'Two scripted guests · Solana devnet'
    : !story
      ? 'Local sale · No buyer performance added'
      : example
        ? 'Two scripted guests · Local validators'
        : 'Local sale · Price and split verified';
  const reduction = q.personal
    ? '−' + credits(q.personal) + ' cr on play'
    : sale.assistance
      ? 'After shared cut'
      : 'At asking price';
  return `<div class="copy-receipt">
    <div class="story-intro">
      <h2 id="story-title">${icon('receipt', 22)} ${story ? 'The sale behind Side B' : 'The recorded purchase'}</h2>
      <small>${label}</small>
    </div>
    <div class="story-stamps">
      ${stamp('Seller’s ask', ask, credits(minimum) + ' cr minimum', 'story-ask')}
      ${sale.assistance ? stamp('After pass', q.publicPrice, '−' + credits(ask - q.publicPrice) + ' cr shared', 'story-shared', portrait(1)) : ''}
      ${stamp('Buyer paid', q.total, reduction, 'story-paid', portrait(2))}
    </div>
    <div class="story-split">
      <span><small>Seller</small><b>${money(q.seller)}</b></span>
      ${sale.helper ? `<span><small>Helper</small><b>${money(q.helper)}</b></span>` : ''}
    </div>
  </div>`;
}

export function challengeLabel(story, goal = story.quote.total) {
  return (goal === story.minimum ? 'Match ' : 'Beat ') + credits(goal) + ' cr';
}

// A reader can take the original buyer's seat. The signed sale sets the
// starting terms even after a gift or resale. Never use today's listing.
export function challengeFor(story, record, practice = null) {
  const { sale, ask, minimum } = story;
  const trail = priceTrail(practice ? { ...story, notes: practice } : story);
  const prices = trail.map((point) => point.amount);
  const goal = prices.at(-1);
  const base = {
    ...record,
    ask,
    minimum,
    owner: sale.seller,
    assist: { player: sale.helper, points: sale.assistance, notes: story.assist },
  };
  const race = { base, prices, goal, label: challengeLabel(story, goal) };
  if (practice)
    Object.assign(race, { rival: 'Friend', notes: practice, points: trail.at(-1).points });
  return race;
}

export function challengeResult(story, points, target) {
  const { ask, minimum, sale, quote } = story;
  const offer = price(ask, minimum, sale.assistance, points).total;
  const difference = (target?.goal ?? quote.total) - offer;
  const other = target?.rival ? 'the challenge' : 'the buyer';
  const delta = credits(Math.abs(difference));
  const verdict =
    difference > 0
      ? 'You beat ' + other + ' by ' + delta + ' cr.'
      : difference < 0
        ? 'You finished ' + delta + ' cr above ' + other + '.'
        : 'You matched ' + other + '.';
  return { offer, difference, verdict };
}

const tip = (story, first, finished) => {
  const { sale, quote: q } = story;
  if (first)
    return finished
      ? 'Shared ' +
          credits(price(story.ask, story.minimum, story.first.points).publicPrice - q.publicPrice) +
          ' cr. Next ask ' +
          credits(q.publicPrice) +
          ' cr.'
      : 'Only the strongest pass stays.';
  if (finished)
    return sale.reward
      ? 'The helper earned ' + credits(sale.reward) + ' cr from the sale.'
      : 'The buyer kept this performance on Side B.';
  return (story.first ? 'The helper plays along. ' : '') + 'Each hit cuts the price.';
};

// Reconstruct the actual signed key even when it was wrong. A silent
// score alone cannot distinguish a wrong key, an offbeat tap and a rest.
export function replayTaps(lanes, beats, road) {
  const inputs = new Map(beats.map((hit) => [hit.beat, hit]));
  return lanes.map((lane, i) => {
    const hit = inputs.get(i + 1);
    const saved = road[i].amount - road[i + 1].amount;
    const wanted = KEYS[lane];
    const grade = !hit
      ? 'No tap'
      : hit.lane !== wanted
        ? 'Wanted ' + wanted
        : ['Miss', 'Good', 'Perfect'][hit.points];
    return {
      time: i * BEAT + (hit?.offset ?? 0),
      pressed: hit?.lane ?? null,
      points: hit?.points ?? 0,
      label: grade + (saved ? ' · −' + credits(saved) + ' cr' : ''),
    };
  });
}

// Walk the stored performance in beat order. Nothing here submits an
// instruction or changes ownership, even inside a live shop.
export class SaleReplay {
  constructor(checked, links, root) {
    const { story, r, verified } = checked;
    this.story = story;
    this.root = root;
    this.road = { b: priceTrail(story) };
    if (story.first) {
      this.road.pass = priceTrail(story, true);
      this.road.buyer = soloOffers(story);
    }
    this.button = root.querySelector('[data-do=play-sale]');
    this.meter = root.querySelector('[data-play-price]');
    this.stage = root.querySelector('.sale-story');
    this.taps = {};
    for (const side of Object.keys(this.road)) {
      const id = side === 'pass' ? links.backing : links.lead;
      this.taps[side] = replayTaps(r.lanes, verified.get(id).check.beats, this.road[side]);
    }
    this.strip = root.querySelector('.replay-taps');
    if (root.querySelector('[data-proof-cue]'))
      this.proof = new TapProof(root, checked, links, this.road);
    this.tip = root.querySelector('[data-copy-tip]');
    this.buttons = Array.from(this.strip.querySelectorAll('.replay-key'));
    this.number = this.strip.querySelector('.replay-beat');
    this.grade = this.strip.querySelector('.replay-grade');
    this.quiet = matchMedia('(prefers-reduced-motion: reduce)');
  }
  strike(hit, position, animate) {
    this.strip.hidden = !hit;
    this.tip.hidden = !!hit;
    if (!hit) return;
    for (const [lane, node] of this.buttons.entries()) {
      const down = KEYS[lane] === hit.pressed;
      node.classList.toggle('down', down);
      if (down && animate)
        node.animate?.([{ transform: 'translateY(3px) scale(0.93)' }, { transform: 'none' }], {
          duration: 180,
          easing: 'ease-out',
        });
    }
    this.strip.dataset.grade = hit.points;
    this.number.textContent = String(position).padStart(2, '0') + '/32';
    this.grade.textContent = hit.label;
    this.strip.setAttribute(
      'aria-label',
      'Beat ' + position + (hit.pressed ? ', pressed ' + hit.pressed : '') + ', ' + hit.label,
    );
  }
  show(side, t, playing, sequence) {
    const road = this.road[side];
    const idle = !playing && t === 0 && !sequence;
    // During playback follow signed arrival times. When the listener
    // scrubs a paused recording, show the selected beat's full outcome.
    const ms = t * 1000;
    let position = idle ? 32 : Math.max(0, Math.min(32, Math.floor(ms / BEAT) + 1));
    if (playing && road) {
      const taps = this.taps[side];
      if (position > 0 && taps[position - 1].time > ms) position--;
      else if (position < taps.length && taps[position].time <= ms) position++;
    }
    const id = [side, position, sequence, playing, idle].join('-');
    if (this.id === id) return;
    const first = side === 'pass';
    const solo = side === 'buyer';
    this.id = id;
    this.meter.hidden = !road;
    const animate =
      playing && !this.quiet.matches && !document.documentElement.classList.contains('reduce-motion');
    const hit = !idle && this.taps[side]?.[position - 1];
    this.proof?.follow(side, position, idle);
    this.strike(hit, position, animate);
    this.stage.dataset.hearing = road ? side : '';
    if (this.sequence !== sequence) {
      this.sequence = sequence;
      this.button.innerHTML = sequence ? icon('pause', 16) + 'Stop replay' : replayLabel(this.story);
    }
    if (!road) return;
    const { points, amount } = road[position];
    const changed = this.meter.dataset.voice !== side;
    if (changed) {
      this.meter.dataset.voice = side;
      this.meter.innerHTML = `${portrait(first ? 1 : 2)}
        <div class="offer-narration">
          <div><b>${first ? 'Passer’s offer' : solo ? 'What if solo?' : 'Buyer’s offer'}</b> <span data-play-points></span></div>
          <small></small>
        </div>
        <strong>${coin}<span></span></strong>`;
    }
    if (changed || this.previousPoints !== points) {
      this.meter.querySelector('strong>span:last-child').innerHTML = money(amount);
      this.meter.querySelector('[data-play-points]').textContent = points + ' / 64';
      this.previousPoints = points;
      if (animate && hit?.points)
        this.meter
          .querySelector('strong')
          .animate?.([{ transform: 'scale(1.07)' }, { transform: 'none' }], {
            duration: 210,
            easing: 'ease-out',
          });
    }
    const line = this.meter.querySelector('small');
    const hint = solo
      ? 'Same buyer, no helper. Paid ' + credits(this.story.quote.total) + ' cr as a duet.'
      : sequence && !first && this.story.first && position <= 6
        ? 'The pass lowered the ask to ' + credits(this.story.quote.publicPrice) + ' cr.'
        : tip(this.story, first, position === 32);
    if (line.textContent !== hint) line.textContent = hint;
  }
}
