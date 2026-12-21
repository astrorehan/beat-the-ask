import { samples } from '../shared/samples.js';
import { guest } from './keyring.js';
import { PROGRAM_ID, FEED_FRESH_MS } from '../shared/rules.js';
import { purchaseCandidate, verifyPurchase } from './purchase-recovery.js';

async function request(path, data, timeout = 7000, code) {
  const params = { cache: 'no-store', signal: AbortSignal.timeout(timeout) };
  if (data)
    Object.assign(params, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data),
    });
  if (data && code) params.headers['X-Room-Code'] = code;
  const response = await fetch(path, params);
  let result;
  try {
    result = await response.json();
  } catch {
    throw Error('Store connection interrupted.');
  }
  if (!response.ok) {
    const err = Error(result.error || 'Request failed.');
    err.code = result.code;
    throw err;
  }
  return result;
}

export class Room extends EventTarget {
  request(path, data, timeout) {
    return request(this.api + path, data, timeout, this.code);
  }
  constructor(concert = false) {
    super();
    this.concert = concert;
    this.api = concert ? '/concert/api/' : '/api/';
    this.state = null;
    this.guest = null;
    this.latency = null;
    this.linked = false;
    this.offset = Date.now() - performance.now();
    this.joining = null;
    this.identity = 0;
    this.newest = 0;
  }
  signal(name, detail) {
    this.dispatchEvent(new CustomEvent(name, { detail }));
  }
  get actor() {
    return this.guest?.actor;
  }
  get player() {
    return this.state?.players.find((p) => p.key === this.actor);
  }
  record(serial) {
    return this.state?.records.find((r) => r.serial === serial);
  }
  now() {
    return performance.now() + this.offset;
  }
  async measure() {
    const start = performance.now();
    const { ms, id } = await this.request('time', null, 3500);
    const elapsed = performance.now() - start;
    return { id, elapsed, offset: ms - start - elapsed / 2 };
  }
  async sync() {
    const samples = [];
    for (let i = 0; i < 3; i++) {
      const sample = await this.measure();
      samples.push(sample);
      if (i === 0 && this.latency === null) {
        this.offset = sample.offset;
        this.latency = sample.elapsed;
      }
    }
    const best = samples.sort((a, b) => a.elapsed - b.elapsed)[0];
    this.offset = best.offset;
    this.latency = best.elapsed;
  }
  update(state) {
    const allowed = this.concert
      ? state.stage &&
        (state.cluster === 'local-rpc' ||
          (state.cluster === 'devnet' &&
            state.validator === samples.devnet.validator &&
            state.binary === 'd9278efd33f51f8a64a86e9a5a97a27a27395a2b2a349ff32766582c3a35ee4c'))
      : ['local', 'local-rpc'].includes(state.cluster);
    if (
      state.program !== PROGRAM_ID ||
      !allowed ||
      (this.concert &&
        this.state &&
        (this.state.operator !== state.operator || this.state.cluster !== state.cluster))
    )
      throw Error('Wrong store or Solana program.');
    if (this.state?.operator === state.operator && state.eventId < this.newest) return;
    if (state.operator !== this.state?.operator) this.newest = 0;
    if (this.concert && state.records[0]?.revision !== this.state?.records[0]?.revision)
      this.lastMs = null;
    this.state = state;
    this.newest = Math.max(this.newest, state.eventId);
    this.watchFeed(state.now);
    this.signal('state', state);
  }
  // A quiet connection need not send a final "stale" event. Remove the
  // live action on the same deadline as the shop, even during a stall.
  watchFeed(now = this.now()) {
    clearTimeout(this.feedTimeout);
    const feed = this.state.feed;
    if (feed.status !== 'live') return;
    const left = FEED_FRESH_MS - (now - feed.stamps.at(-1).ms);
    if (left < 0) return this.pauseFeed();
    this.feedTimeout = setTimeout(() => this.pauseFeed(), left + 1);
  }
  pauseFeed(status = 'stale') {
    const feed = this.state?.feed;
    if (feed?.status !== 'live') return;
    clearTimeout(this.feedTimeout);
    this.state.feed = { ...feed, status, ready: false, count: 0, stamps: [] };
    this.signal('feed', this.state.feed);
  }
  async session(after) {
    const { serial } = await this.request('session', { after });
    await this.refresh();
    return this.record(serial);
  }
  async refresh() {
    this.update(await this.request('state'));
  }
  async switch(slot) {
    const token = ++this.identity;
    const next = await guest(
      slot,
      this.concert ? 'stage.' + this.state.cluster + '.' + this.state.operator : '',
    );
    if (token !== this.identity) return;
    this.guest = next;
    this.joining = null;
    this.signal('guest', next);
  }
  network(online) {
    if (this.linked === online) return;
    this.linked = online;
    this.signal('network', online);
  }
  async open(slot) {
    this.close();
    if (this.concert) {
      await Promise.all([this.refresh(), this.sync()]);
      await this.switch(slot);
    } else await Promise.all([this.switch(slot), this.refresh(), this.sync()]);
    const events = (this.events = new EventSource(this.api + 'events'));
    events.addEventListener('state', (e) => {
      this.update(JSON.parse(e.data));
      this.network(true);
    });
    events.addEventListener('tap', (e) => this.applyNote(JSON.parse(e.data)));
    events.addEventListener('feed', (e) => {
      const feed = JSON.parse(e.data);
      this.state.feed = feed;
      this.watchFeed();
      if (this.state.feed === feed) this.signal('feed', feed);
    });
    events.onerror = () => {
      this.network(false);
      this.pauseFeed('reconnecting');
    };
    return this;
  }
  close() {
    clearTimeout(this.feedTimeout);
    this.events?.close();
    this.events = null;
    this.network(false);
  }
  applyNote(answer) {
    const { serial, revision, run, eventId, tx } = answer;
    const r = this.record(serial);
    if (r?.revision !== revision || r.run.startsAt !== run.startsAt) return;
    if (
      (run.attempted | r.run.attempted) !== (run.attempted | 0) ||
      run.attempted === r.run.attempted
    )
      return;
    if (this.concert) this.lastMs = tx?.rpcMs;
    r.run = run;
    r.tapCount = run.attempted.toString(2).replaceAll('0', '').length;
    this.state.latest = tx;
    this.newest = Math.max(this.newest, eventId);
    this.signal('tap', answer);
  }
  async strike(record, index, lane) {
    const note = await this.guest.strike(record, index, lane);
    const answer = await this.request('tap', note, 3000);
    this.applyNote(answer);
    return answer;
  }
  async enroll() {
    if (this.player) return;
    // Looking around the store is free and takes no slot. The first explicit
    // action claims this local test allocation, at most once per address.
    if (!this.joining) {
      const key = this.actor;
      this.joining = this.send('join', {}, null)
        .catch(async (err) => {
          if (err.code !== 'DuplicateGuest') throw err;
          await this.refresh();
        })
        .finally(() => {
          if (this.actor === key) this.joining = null;
        });
    }
    await this.joining;
  }
  async act(action, params = {}, serial = null) {
    const id = this.identity;
    const before = this.record(serial);
    const expected = before ? { revision: before.revision, ...params } : { ...params };
    await this.enroll();
    if (id !== this.identity) throw Error('Active guest changed.');
    if (action !== 'join') return this.send(action, expected, serial);
  }
  async send(action, params, serial) {
    const { guest: signer, identity, state } = this;
    const intent = { actor: signer.actor, action, params, serial };
    if (action === 'start') {
      const probe = await this.measure();
      intent.ping = probe.id;
      if (
        this.latency === null ||
        probe.elapsed < this.latency + 8 ||
        Math.abs(probe.offset - this.offset) > 350
      ) {
        this.offset = probe.offset;
        this.latency = probe.elapsed;
      }
    }
    const proposal = await this.request('prepare', intent, this.concert ? 22000 : undefined);
    if (identity !== this.identity || state.operator !== this.state.operator)
      throw Error('This account or store changed.');
    const approved = await signer.approve(state, intent, proposal);
    if (identity !== this.identity || state.operator !== this.state.operator)
      throw Error('This account or store changed.');
    let result;
    try {
      result = await this.request('complete', approved, this.concert ? 160000 : undefined);
    } catch (err) {
      // Before receiving any headers, a browser can transparently retry
      // the same POST. A one-use proposal then returns Timeout even if the
      // previous request landed. A DOM timeout can have a numeric code.
      const uncertain =
        typeof err.code !== 'string' || err.code === 'Internal' || err.code === 'Timeout';
      if (uncertain && action === 'buy') {
        const pending = { before: state, intent, proposal, approved, identity };
        const sale = await this.reconcile(pending).catch(() => null);
        if (sale) return sale;
        throw Error(
          this.concert
            ? 'Purchase unconfirmed. Check the transaction trail before trying again.'
            : 'Purchase unconfirmed. Check My records before trying again.',
        );
      }
      this.refresh().catch(() => {});
      if (uncertain) throw Error('Confirmation interrupted. Check the record before trying again.');
      throw err;
    }
    if (this.state.eventId < result.eventId) {
      const update = this.refresh().catch(() => this.network(false));
      // Let the count-in begin even on a slow connection. Its clock is
      // already fixed on the ER and returned in the signed start result.
      if (action !== 'start') await update;
    }
    return result;
  }
  // Read only. Never repeat a confirmation or re-sign a dropped request.
  // A delayed rollup commit can arrive via the live stream or a fresh GET.
  async reconcile(pending) {
    this.signal('reconcile');
    const deadline = performance.now() + 4000;
    const left = () => Math.ceil(deadline - performance.now());
    const active = () =>
      left() > 0 &&
      this.identity === pending.identity &&
      this.actor === pending.intent.actor &&
      this.state.operator === pending.before.operator;
    for (const delay of [0, 200, 600, 1000]) {
      if (delay && left() > delay) await new Promise((resolve) => setTimeout(resolve, delay));
      if (!active()) return;
      if (!purchaseCandidate(this.state, pending)) {
        const state = await this.request('state', null, Math.min(1200, left())).catch(() => null);
        if (!active()) return;
        if (state) this.update(state);
      }
      const record = purchaseCandidate(this.state, pending);
      if (!record || !active()) continue;
      const receipt = record.proof.sale;
      const envelope = await this.receipt(receipt, Math.min(1800, left())).catch(() => null);
      if (!envelope) continue;
      await verifyPurchase(pending, record, envelope);
      if (!active() || purchaseCandidate(this.state, pending)?.proof.sale !== receipt) return;
      return {
        record,
        receipt,
        serial: record.serial,
        tx: record.lastTx,
        eventId: this.state.eventId,
        recovered: true,
      };
    }
  }
  async receipt(signature, timeout) {
    return this.request('receipts/' + encodeURIComponent(signature), null, timeout);
  }
  async replay(signature) {
    return this.request('replay/' + encodeURIComponent(signature), null, 15_000);
  }
}
