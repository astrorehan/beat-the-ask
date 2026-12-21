import { SAMPLE_RATE, SAMPLES } from './score.js';
import { RECORDINGS } from './catalog.js';

const HANDLE = 4608; // 96 ms of the opposite end of the loop
export const ALBUM_SECONDS = 128;
export const ALBUM_SAMPLES = ALBUM_SECONDS * SAMPLE_RATE;

export function binary64(value) {
  if (Uint8Array.fromBase64) return Uint8Array.fromBase64(value);
  const text = atob(value);
  const bytes = new Uint8Array(text.length);
  for (let i = 0; i < text.length; i++) bytes[i] = text.charCodeAt(i);
  return bytes;
}

// Our 48 kHz LAME files carry a gapless header. Some Web Audio decoders
// return the complete MPEG frames with both encoder and decoder delay.
// Only accept the two known frame layouts. Never infer timing from silence.
export function sampleWindow(frames, album = false) {
  const count = album ? ALBUM_SAMPLES : SAMPLES;
  const guard = album ? 0 : HANDLE;
  const expected = count + guard * 2;
  const mpeg = Math.ceil((expected + 1152) / 1152) * 1152;
  if (frames !== expected && frames !== mpeg) throw Error('Unexpected duration for this record.');
  const start = guard + (frames === mpeg ? 1105 : 0);
  return { start, end: start + count };
}
export function channels(buffer, album = false) {
  if (buffer.numberOfChannels !== 2 || buffer.sampleRate !== SAMPLE_RATE)
    throw Error('Unexpected channel layout for this record.');
  const { start, end } = sampleWindow(buffer.length, album);
  const trim = (i) => buffer.getChannelData(i).subarray(start, end);
  return { left: trim(0), right: trim(1), sampleRate: SAMPLE_RATE };
}

function embeddedMusic() {
  const node = globalThis.document?.getElementById('arrangements');
  if (!node) return null;
  const data = JSON.parse(node.textContent);
  node.remove();
  return data;
}
let bundled;
const filenames = new Set(
  RECORDINGS.flatMap((track) => (track.album ? [track.id, track.id + '-full'] : [track.id])),
);
export class MusicLibrary {
  constructor(source) {
    this.embedded =
      source === undefined ? (bundled === undefined ? (bundled = embeddedMusic()) : bundled) : source;
    this.clips = new Map();
  }
  has(name) {
    return filenames.has(name) && (!this.embedded || typeof this.embedded[name] === 'string');
  }
  async read(name, signal) {
    if (!this.has(name)) throw Error('This recording is unavailable in this edition.');
    if (this.embedded) return binary64(this.embedded[name]);
    // This path is used only by the hosted, read-only players and arcade.
    // Names come from the fixed catalog above, never from a PNG or URL.
    if (document.documentElement.hasAttribute('data-hosted-player')) {
      const asset = await import('/music/' + name + '.js');
      return binary64(asset.default);
    }
    const response = await fetch('/music/' + name + '.mp3', {
      credentials: 'omit',
      signal,
      mode: 'same-origin',
    });
    if (!response.ok) throw Error('The recording could not be loaded. Try again.');
    return new Uint8Array(await response.arrayBuffer());
  }
  async decode(name, signal) {
    const bytes = await this.read(name, signal);
    signal?.throwIfAborted();
    const Context = globalThis.OfflineAudioContext ?? globalThis.webkitOfflineAudioContext;
    this.decoder ??= new Context(2, 1, SAMPLE_RATE);
    const file = await this.decoder.decodeAudioData(bytes.buffer);
    signal?.throwIfAborted();
    return channels(file, name.endsWith('-full'));
  }
  band(name) {
    if (this.clips.has(name)) return this.clips.get(name);
    // At most two backgrounds (current + next) stay decoded. The main
    // cache holds the actual performances and can switch sides instantly.
    const result = this.decode(name, AbortSignal.timeout(12000)).catch((e) => {
      if (this.clips.get(name) === result) this.clips.delete(name);
      throw e;
    });
    this.clips.set(name, result);
    if (this.clips.size > 2) this.clips.delete(this.clips.keys().next().value);
    return result;
  }
  clear() {
    this.clips.clear();
    this.decoder = null;
  }
}
