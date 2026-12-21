import { ALBUM_SECONDS, ALBUM_SAMPLES } from './library.js';
import { arrangement } from './catalog.js';
import { performance, soloPart, SAMPLE_RATE, SAMPLES, soundData } from './score.js';

// The session has three open eight-bar passages. The first performer
// occupies the first one, the lead gets the second, then both come back.
export const SPOTS = [48, 80, 96];

export function albumScore(r, first = false) {
  if (first && r.lead?.points) return { ...soundData(r), backing: r.lead.notes };
  if (!r.lead?.points && r.assist?.points) return soundData(r, 'backing');
  return soundData(r, 'b');
}

export function guestSpots(score) {
  const parts = performance(score);
  const first = parts.filter((p) => p.second),
    lead = parts.filter((p) => !p.second);
  return [first, lead, parts]
    .map((events, i) => ({ start: SPOTS[i], events }))
    .filter((spot) => spot.events.length);
}

// Pick up at the bar containing the listener's first successful note.
// Even one late hit gets a recognisable place on the finished record.
export function playerCue(score) {
  const notes = score.lead ?? score.backing;
  const first = notes?.findIndex(Boolean) ?? -1;
  if (first < 0) return 0;
  const spot = score.lead && score.backing ? SPOTS[2] : score.lead ? SPOTS[1] : SPOTS[0];
  return spot + Math.floor(first / 4) * 2;
}

const wrap = Math.round(SAMPLE_RATE * 0.2);
function layer(base, start, voice, input, partner) {
  // The short print is circular. Move the cut into the quiet space just
  // before the first reply so the last note decays into the next bar.
  const offset = start * SAMPLE_RATE + wrap;
  const make = (channel) => {
    const output = new Float32Array(SAMPLES);
    const ref = base[channel],
      notes = input[channel],
      other = partner?.[channel];
    const scale = other ? 0.555 : 0.616;
    const fade = 960;
    for (let i = 0; i < output.length; i++) {
      const pos = (i + wrap) % SAMPLES;
      const taper = Math.min(1, i / fade, (output.length - 1 - i) / fade);
      const v = notes[pos] * scale * taper;
      // Limit contributions of the same polarity together. Opposing
      // peaks never rely on cancellation, so any solo is safe too.
      const sign = Math.sign(v);
      const room = Math.max(0, 0.902 - sign * ref[offset + i]);
      const peak = Math.abs(v) + (other ? Math.max(0, sign * other[pos]) * scale * taper : 0);
      output[i] =
        peak > 0.65 * room
          ? room
            ? v * (room / peak) * (0.65 + 0.35 * Math.tanh((peak / room - 0.65) / 0.35))
            : 0
          : v;
    }
    return output;
  };
  return {
    voice,
    offset,
    start: offset / SAMPLE_RATE,
    pcm: { sampleRate: SAMPLE_RATE, left: make('left'), right: make('right') },
  };
}

export async function fullRecord(cache, score, signal) {
  const track = arrangement(score);
  if (!track?.album) throw Error('No extended recording for this score.');
  const [base, first, lead] = await Promise.all([
    track.generated
      ? cache.extended(score, signal)
      : cache.library.decode(track.id + '-full', signal),
    score.backing && cache.get(soloPart(score, 'reply')),
    score.lead && cache.get(soloPart(score, 'lead')),
  ]);
  signal?.throwIfAborted();
  if (base.left.length !== ALBUM_SAMPLES || base.right.length !== ALBUM_SAMPLES)
    throw Error('The full recording is incomplete.');
  const layers = [];
  if (first) layers.push(layer(base, SPOTS[0], 'backing', first));
  if (lead) layers.push(layer(base, SPOTS[1], 'lead', lead));
  if (first) layers.push(layer(base, SPOTS[2], 'backing', first, lead));
  if (lead) layers.push(layer(base, SPOTS[2], 'lead', lead, first));
  return { base, layers, duration: ALBUM_SECONDS };
}

export function playAlbum(deck, album, offset, active, onend) {
  const { base, layers } = album;
  const start = deck.part(base, { offset, fade: 0.009, onend });
  const parts = [];
  for (const layer of layers) {
    if (offset >= layer.start + layer.pcm.left.length / SAMPLE_RATE) continue;
    const part = deck.part(layer.pcm, {
      at: start.origin + layer.start,
      fade: 0.004,
      gain: active[layer.voice] ? 1 : 0,
    });
    parts.push({ part, voice: layer.voice });
  }
  return {
    origin: start.origin,
    length: start.length,
    players(mix) {
      for (const { part, voice } of parts) part.level(mix[voice] ? 1 : 0);
    },
    stop() {
      start.stop(0.013);
      for (const { part } of parts) part.stop(0.013);
    },
  };
}
