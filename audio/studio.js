import { Session, validateSong } from './mix.js';
import { SAMPLE_RATE, SAMPLES, pitch, performance, soloPart } from './score.js';
import { InstrumentBank, marketNotes, playedNote } from './touch.js';
import { arrangement } from './catalog.js';
import { pressBand } from './press-band.js';

export function mixBus(value) {
  // Transparent through normal programme levels. Round off simultaneous
  // peaks of the kick, market, lead and reply without clipping the WAV.
  const level = Math.abs(value);
  return level <= 0.59
    ? value
    : Math.sign(value) * (0.59 + 0.275 * Math.tanh((level - 0.59) / 0.275));
}

export class Studio {
  constructor(bytes) {
    this.bank = new InstrumentBank(bytes);
  }
  market(score, track) {
    const key = track.generated ? [track.id, score.asset, score.lanes.join('')].join('/') : track.id;
    if (this.last === key) return this.melody;
    const session = new Session(this.bank);
    session.mix = score.mix;
    for (const [i, lane] of score.lanes.entries()) {
      const note = pitch(score.asset, i, lane);
      for (const [kind, n, delay, gain, pan, send, gate] of marketNotes(track, i, note, lane)) {
        session.play(this.bank.strike(kind, n, gate, i), i * 0.5 + delay, gain, pan, send);
      }
    }
    this.last = key;
    this.melody = session.finish();
    return this.melody;
  }
  replies(score, track) {
    const session = new Session(this.bank);
    session.mix = score.mix;
    for (const event of performance(score)) {
      const { instrument, midi, gain, pan, length } = playedNote(track, event);
      session.play(
        this.bank.strike(instrument, midi, length, event.index),
        event.time / 1000,
        gain,
        pan,
        0.43,
      );
    }
    return session.finish();
  }
  custom(score, track, section = 2) {
    const session = new Session(this.bank);
    session.mix = score.mix;
    const drums = new Set([
      'kick',
      'snare',
      'clap',
      'bongo',
      'tom',
      'rim',
      'hat',
      'hatLift',
      'hatSoft',
      'open',
      'shake',
      'mute',
      'crash',
      'ghost',
    ]);
    let hit = 0;
    pressBand(score, section, (kind, midi, time, gain, pan, room, gate, index) => {
      if (kind === 'market') {
        if (section === 2) return; // A separately soloable stem for play.
        for (const [voice, n, delay, level, position, send, duration] of marketNotes(
          track,
          index,
          midi,
          score.lanes[index],
        )) {
          session.play(
            this.bank.strike(voice, n, duration, index),
            time + delay,
            level * gain,
            position,
            send,
          );
        }
        return;
      }
      const wave = drums.has(kind)
        ? this.bank.get(kind, midi)
        : this.bank.strike(kind, midi, gate, hit++);
      session.play(wave, time, gain, pan, room);
    });
    const bus = session.finish();
    // The rhythm stem can be auditioned independently with no market lead.
    return bus;
  }
  extended(score) {
    validateSong(score);
    const track = arrangement(score);
    if (!track?.generated) throw Error('Expected a player-created score.');
    const size = SAMPLES * 8;
    const song = {
      left: new Float32Array(size),
      right: new Float32Array(size),
      sampleRate: SAMPLE_RATE,
    };
    for (let section = 0; section < 8; section++) {
      const bus =
        section === 2
          ? this.render({ ...score, lead: null, backing: null, stem: null })
          : this.custom(score, track, section);
      const offset = section * SAMPLES;
      for (const trackName of ['left', 'right']) {
        const values = bus[trackName],
          channel = song[trackName];
        let tone = 0;
        for (let i = 0; i < SAMPLES; i++) {
          const pos = offset + i;
          let value = values[i];
          if (section !== 2) {
            // Open the filter into the first chorus and the final duet.
            const bar = i / (SAMPLE_RATE * 2);
            const opening =
              section === 0
                ? 0.025 + 0.73 * (bar / 8) ** 2
                : section === 4
                  ? 0.14 + 0.77 * (bar / 8) ** 4
                  : section === 7
                    ? 0.96 - 0.81 * (bar / 8) ** 2
                    : 1;
            tone += (value - tone) * opening;
            value = mixBus(tone);
          }
          const tail = Math.min(1, (size - pos - 1) / (SAMPLE_RATE * 1.1));
          const edge = Math.min(1, i / 72, (SAMPLES - 1 - i) / 72);
          channel[pos] = value * edge * tail;
        }
      }
    }
    return song;
  }
  render(data, band) {
    validateSong(data);
    const { stem } = data;
    const score = soloPart(data, stem);
    const track = arrangement(score);
    if (!track) throw Error('Unknown studio arrangement.');
    const rhythm = !stem || stem === 'rhythm';
    if (track.generated && rhythm) {
      const key = track.id + '/' + score.asset + '/' + score.lanes.join('');
      if (this.customKey !== key) {
        this.bed = this.custom(score, track);
        this.customKey = key;
      }
      band = this.bed;
    }
    if (rhythm && !(band?.left?.length === SAMPLES && band?.right?.length === SAMPLES))
      throw Error('The accompaniment is incomplete.');
    const market = !stem || stem === 'market' ? this.market(score, track) : null;
    const players = score.lead || score.backing ? this.replies(score, track) : null;
    function channel(key) {
      const a = rhythm ? band[key] : null,
        b = market?.[key],
        c = players?.[key];
      const pcm = new Float32Array(SAMPLES);
      const gain = stem && !rhythm ? 1.52 : 1;
      for (let i = 0; i < pcm.length; i++) {
        pcm[i] = mixBus(((a ? a[i] : 0) + (b ? b[i] : 0) + (c ? c[i] : 0)) * gain);
      }
      return pcm;
    }
    return { left: channel('left'), right: channel('right'), sampleRate: SAMPLE_RATE };
  }
}
