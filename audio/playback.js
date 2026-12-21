import { songKey, answer, pitch, SAMPLE_RATE } from './score.js';
import { Bank, cue } from './voices.js';
import { arrangement } from './catalog.js';
import { InstrumentBank, playedNote } from './touch.js';
import { MusicLibrary, binary64 } from './library.js';

let bytes, sampled;
export function kitBytes() {
  if (typeof __PLAYER_KIT__ === 'undefined') return null;
  return (bytes ??= binary64(__PLAYER_KIT__));
}
function notesFor(record) {
  const track = arrangement(record);
  if (!track || !kitBytes()) return null;
  sampled ??= new InstrumentBank(bytes);
  return { track, bank: sampled };
}

function renderWorker() {
  const url = URL.createObjectURL(new Blob([__MIX_SOURCE__], { type: 'text/javascript' }));
  try {
    return { worker: new Worker(url), url };
  } catch (e) {
    URL.revokeObjectURL(url);
    throw e;
  }
}

// Render in an isolated worker. Transfer the PCM once. Web Audio playback
// and the WAV download then use the very same samples.
export class RecordBuffer {
  constructor() {
    this.library = new MusicLibrary();
    this.pending = new Map();
    this.completed = new Map();
  }
  // The 128-second render is cancelled on close. It never blocks the
  // game queue or retains a full album in the three-entry preview cache.
  extended(score, signal) {
    signal?.throwIfAborted();
    if (!arrangement(score)?.generated || !kitBytes()) throw Error('Missing studio instruments.');
    return new Promise((resolve, reject) => {
      const { worker, url } = renderWorker();
      const release = () => {
        signal?.removeEventListener('abort', cancel);
        worker.terminate();
        URL.revokeObjectURL(url);
      };
      const cancel = () => {
        release();
        reject(signal.reason);
      };
      signal?.addEventListener('abort', cancel, { once: true });
      worker.onmessage = ({ data }) => {
        release();
        if (data.error) reject(Error(data.error));
        else resolve(data);
      };
      worker.onerror = () => {
        release();
        reject(Error('Audio rendering stopped. Play again to retry.'));
      };
      worker.postMessage({ score, kit: bytes, extended: true });
    });
  }
  worker() {
    if (this.synth) return this.synth;
    const { worker, url } = renderWorker();
    this.synth = worker;
    this.workerURL = url;
    worker.onmessage = (e) => {
      if (worker !== this.synth) return;
      this.releaseURL();
      const { key, error, ...pcm } = e.data;
      const task = this.pending.get(key);
      if (!task) return;
      this.pending.delete(key);
      if (error) {
        task.reject(Error(error));
        return;
      }
      this.completed.set(key, pcm);
      if (this.completed.size > 3) this.completed.delete(this.completed.keys().next().value);
      task.resolve(pcm);
    };
    worker.onerror = () => {
      if (worker === this.synth) this.close();
    };
    return worker;
  }
  releaseURL() {
    if (this.workerURL) URL.revokeObjectURL(this.workerURL);
    this.workerURL = null;
  }
  get(score) {
    const key = songKey(score);
    if (this.completed.has(key)) {
      const pcm = this.completed.get(key);
      this.completed.delete(key);
      this.completed.set(key, pcm);
      return Promise.resolve(pcm);
    }
    if (this.pending.has(key)) return this.pending.get(key).promise;
    let resolve, reject;
    const promise = new Promise((ok, fail) => {
      resolve = ok;
      reject = fail;
    });
    this.pending.set(key, { promise, resolve, reject });
    const track = arrangement(score);
    const recorded = !!(track && kitBytes());
    const send = (band) => {
      // A score can be abandoned while a hosted accompaniment is loading.
      if (this.pending.get(key)?.promise !== promise) return;
      const worker = this.worker();
      const kit = recorded && !this.kitSent ? bytes : null;
      worker.postMessage({ key, score, recorded, kit, band });
      if (kit) this.kitSent = true;
    };
    const prepared =
      recorded && !track.generated && (!score.stem || score.stem === 'rhythm')
        ? this.library.band(track.id)
        : Promise.resolve();
    prepared.then(send).catch((error) => {
      if (this.pending.get(key)?.promise !== promise) return;
      this.pending.delete(key);
      reject(error);
    });
    return promise;
  }
  close() {
    this.synth?.terminate();
    this.releaseURL();
    this.synth = null;
    this.kitSent = false;
    this.library.clear();
    for (const entry of this.pending.values())
      entry.reject(Error('Audio rendering stopped. Play again to retry.'));
    this.pending.clear();
    this.completed.clear();
  }
}

function contextOptions() {
  return { latencyHint: 'interactive' };
}
export function position(part, now) {
  return part.loop
    ? Math.max(0, now - part.origin) % part.length
    : Math.max(0, Math.min(part.length, now - part.origin));
}

// Short cues and notes need no renderer. The store and portable players
// add a worker-backed song cache in Deck below.
export class Monitor {
  constructor(prefs) {
    this.prefs = prefs;
    this.library = new Map();
    this.cues = new Set();
    this.buffers = new WeakMap();
  }
  ensure() {
    if (!this.context || this.context.state === 'closed') {
      const Context = globalThis.AudioContext ?? globalThis.webkitAudioContext;
      if (!Context) throw Error('This browser cannot play Web Audio.');
      const context = (this.context = new Context(contextOptions()));
      this.master = context.createGain();
      this.master.gain.value = this.volume;
      this.master.connect(context.destination);
    }
    if (this.context.state !== 'running') this.context.resume().catch(() => {});
    return this.context;
  }
  get volume() {
    if (this.prefs.silent) return 0;
    return Math.pow(this.prefs.volume / 100, 1.45);
  }
  configure() {
    if (!this.context) return;
    this.master.gain.setTargetAtTime(this.volume, this.context.currentTime, 0.014);
  }
  get clock() {
    return this.context?.currentTime ?? 0;
  }
  // Convert a wall-clock target to the context time of the sample which
  // should reach the output device then, with a fallback for older Safari.
  outputNow() {
    const ctx = this.context;
    if (!ctx) return 0;
    const stamp = ctx.getOutputTimestamp?.();
    if (stamp?.contextTime > 0 && stamp.performanceTime > 0) {
      const candidate = stamp.contextTime + (performance.now() - stamp.performanceTime) / 1000;
      const latency = ctx.currentTime - candidate;
      if (latency >= 0 && latency <= 0.38) return candidate;
    }
    const delay = Math.min(0.27, (ctx.outputLatency || 0) + (ctx.baseLatency || 0));
    return Math.max(0, ctx.currentTime - delay);
  }
  at(deltaMs = 0) {
    return this.outputNow() + deltaMs / 1000;
  }

  audioBuffer(pcm) {
    const context = this.ensure();
    if (!this.buffers.has(pcm)) {
      const b = context.createBuffer(2, pcm.left.length, pcm.sampleRate);
      b.copyToChannel(pcm.left, 0);
      b.copyToChannel(pcm.right, 1);
      this.buffers.set(pcm, b);
    }
    return this.buffers.get(pcm);
  }
  part(pcm, { at, offset = 0, loop = false, fade = 0.003, gain = 1, onend } = {}) {
    const ctx = this.ensure();
    const source = ctx.createBufferSource();
    const channel = ctx.createGain();
    source.buffer = this.audioBuffer(pcm);
    const t = at ?? ctx.currentTime + 0.012;
    const when = Math.max(ctx.currentTime + 0.001, t);
    const length = source.buffer.duration;
    const start = Math.min(length - 0.0001, Math.max(0, offset + when - t));
    source.loop = loop;
    const end = when - start + length;
    channel.gain.setValueAtTime(0, when);
    channel.gain.linearRampToValueAtTime(gain, when + Math.min(fade, (length - start) * 0.3));
    if (!loop) {
      channel.gain.setValueAtTime(gain, Math.max(when + fade, end - 0.012));
      channel.gain.linearRampToValueAtTime(0, Math.max(when + fade + 0.001, end));
    }
    source.connect(channel).connect(this.master);
    const part = { source, length, origin: when - start, loop, stopped: false };
    const finish = () => {
      source.disconnect();
      channel.disconnect();
      if (!part.stopped) onend?.();
      part.stopped = true;
    };
    source.onended = finish;
    part.level = (next) => {
      if (part.stopped) return;
      const now = ctx.currentTime;
      if (!loop && now >= end - 0.015) return;
      // Scheduling at zero gain also keeps a muted guest synchronized.
      const level = channel.gain;
      if (now < when) {
        level.cancelScheduledValues(when);
        level.setValueAtTime(0, when);
        level.linearRampToValueAtTime(next, when + 0.004);
      } else {
        const value = level.value;
        level.cancelScheduledValues(now);
        level.setValueAtTime(value, now);
        level.linearRampToValueAtTime(next, now + 0.012);
      }
      if (!loop) {
        level.setValueAtTime(next, end - 0.012);
        level.linearRampToValueAtTime(0, end);
      }
    };
    part.stop = (duration = 0.018) => {
      if (part.stopped) return;
      part.stopped = true;
      const now = ctx.currentTime;
      const old = channel.gain.value;
      channel.gain.cancelScheduledValues(now);
      channel.gain.setValueAtTime(old, now);
      channel.gain.linearRampToValueAtTime(0, now + duration);
      source.stop(now + duration + 0.002);
    };
    source.start(when, start);
    return part;
  }
  sample(bytes, at, level, pan = 0) {
    const ctx = this.ensure();
    if (!this.buffers.has(bytes)) {
      const b = ctx.createBuffer(1, bytes.length, SAMPLE_RATE);
      b.copyToChannel(bytes, 0);
      this.buffers.set(bytes, b);
    }
    const node = ctx.createBufferSource();
    node.buffer = this.buffers.get(bytes);
    const channel = ctx.createGain();
    channel.gain.value = level;
    node.connect(channel);
    let stereo = null;
    if (pan && ctx.createStereoPanner) {
      stereo = ctx.createStereoPanner();
      stereo.pan.value = pan;
      channel.connect(stereo).connect(this.master);
    } else channel.connect(this.master);
    this.cues.add(node);
    node.onended = () => {
      node.disconnect();
      channel.disconnect();
      stereo?.disconnect();
      this.cues.delete(node);
    };
    node.start(Math.max(at ?? ctx.currentTime, ctx.currentTime));
    return node;
  }
  stopCues() {
    this.cues.forEach((node) => {
      try {
        node.stop();
      } catch {}
    });
    this.cues.clear();
  }
  cue(kind, midi = 81, at = this.clock, level = 0.22) {
    if (!this.context || !this.volume) return;
    const k = kind + midi;
    if (!this.library.has(k)) this.library.set(k, cue(kind, midi));
    return this.sample(this.library.get(k), at, level);
  }
  instrument(mix) {
    if (this.bank?.mix !== mix) this.bank = new Bank(mix);
    return this.bank;
  }
  note(record, index, lane = record.lanes[index], level = 0.242) {
    if (!this.volume) return;
    this.ensure();
    const notes = notesFor(record);
    const midi = pitch(record.asset, index, lane);
    if (notes) {
      const wave = notes.bank.strike(notes.track.parts[0], midi, 0.277, index);
      return this.sample(wave, this.clock, level * 0.51, (lane - 1.5) * 0.13);
    }
    const data = this.instrument(record.mix).get('lead', midi);
    this.sample(data, this.clock, level, (lane - 1.5) * 0.13);
  }
  reply(record, index, code, base, backing = false) {
    if (!this.context || !code || !this.volume) return;
    const voice = answer(record.asset, index, record.lanes[index], code, backing);
    const when = base + voice.time / 1000;
    if (when < this.clock - 0.046) return;
    const notes = notesFor(record);
    if (notes) {
      const part = playedNote(notes.track, voice);
      const wave = notes.bank.strike(part.instrument, part.midi, part.length, index);
      return this.sample(wave, when, part.gain, part.pan);
    }
    const data = this.instrument(record.mix).get('answer', voice.midi);
    this.sample(data, when, voice.grade === 2 ? 0.263 : 0.19, 0.31);
  }
  chime(midi = 69) {
    this.cue('win', midi, this.clock, 0.159);
    this.cue('win', midi + 3, this.clock + 0.083, 0.159);
    this.cue('win', midi + 7, this.clock + 0.16, 0.154);
  }
  // A quiet, rising reply in the current bar's harmony. These short cues
  // live on the monitor bus only. They never become part of a pressed take.
  streak(record, index, count) {
    if (!this.context || !this.volume) return;
    const now = this.clock;
    const length = count >= 24 ? 3 : 2;
    for (let i = 0; i < length; i++) {
      const note = pitch(record.asset, index, i + 1) + 12;
      this.cue('win', note, now + 0.022 + i * 0.058, 0.067 - i * 0.009);
    }
  }
  close() {
    this.stopCues();
    this.context?.close().catch(() => {});
  }
}

export class Deck extends Monitor {
  cache = new RecordBuffer();
  close() {
    this.cache.close();
    super.close();
  }
}
