import { ownership } from './ownership.js';
import { inspector } from './inspector.js';
import { listeningRoom } from './listen.js';
import { timingPlayer } from './timing.js';
import { gallery } from './screens.js';
import { oneNote } from './beat.js';
import { Deck } from '../audio/playback.js';
import { hearDuet } from './duet.js';
import { loadPackedArt } from '../web/packed-art.js';
import { BEAT } from '../shared/rules.js';

(() => {
  'use strict';
  const $ = (q) => document.querySelector(q);
  const all = (q) => [...document.querySelectorAll(q)];
  loadPackedArt($('style'));
  const data = JSON.parse($('#info').textContent);
  const site = document.documentElement.hasAttribute('data-site');
  if (site || document.documentElement.hasAttribute('data-shop')) {
    const visit = $('#open-store');
    // The public demo opens the shared VPS shop. The offline edition
    // keeps its self-contained challenge and never opens a network room.
    const deal = $('#deal-action');
    if (site) {
      visit.textContent = 'Multiplayer shop';
      visit.dataset.i = 'Toko multipemain';
      $('#open-arcade').href = '/arcade.html';
    }
    visit.href = deal.href = site ? 'https://beat-the-ask.astro.ai.id/' : '/#play-for-less';
    deal.textContent = visit.textContent;
    deal.dataset.i = visit.dataset.i;
    visit.hidden = false;
    const race = $('#race');
    race.classList.remove('btn');
    $('#open-arcade').hidden = !site;
    $('#open-arcade').after(race);
    // The hosted routes load only the requested recording. Explicit
    // downloads and the unmodified ZIP keep their self-contained files.
    $('#finish-duet').href = '/arcade.html#duet';
    for (const link of all('a[href^="record/Afterglow-Devnet.html"]:not([download])')) {
      link.href = '/devnet.html' + link.search + link.hash;
    }
  }
  let take = 'second',
    language = 'en';
  const en = (english, ind) => (language === 'id' ? ind : english);
  const text = (q, value) => {
    $(q).textContent = value;
  };
  const mark = (group, choice) =>
    all('[data-' + group + ']').forEach((el) =>
      el.setAttribute('aria-pressed', String(el.dataset[group] === choice)),
    );
  const say = (node, string) => node.setAttribute('aria-label', string);
  function price(n) {
    return (
      (n / 100).toLocaleString(en('en-US', 'id-ID'), {
        minimumFractionDigits: n % 100 ? 2 : 0,
        maximumFractionDigits: 2,
      }) + ' cr'
    );
  }
  function devnetReport() {
    const { timings, confirmedWithinBeat, feesLamports } = data.rollup;
    const ms = (value) => value.toFixed(2).replace('.', en('.', ',')) + ' ms';
    text(
      '#rollup-median',
      en(ms(timings.median) + ' median confirmation', 'Median konfirmasi ' + ms(timings.median)),
    );
    text(
      '#rollup-count',
      confirmedWithinBeat +
        '/' +
        timings.count +
        en(' confirmations under ', ' konfirmasi di bawah ') +
        BEAT +
        ' ms',
    );
    text(
      '#rollup-fees',
      en('Total tap fees · ', 'Total biaya ketukan · ') + feesLamports + en(' lamports', ' lamport'),
    );
    for (const row of all('.rollup-chart [data-time]')) {
      const beat = row.dataset.time === 'beat';
      const value = beat ? BEAT : timings[row.dataset.time];
      row.querySelector('dd').textContent = beat ? BEAT + ' ms' : ms(value);
      row.style.setProperty('--duration', Math.min(100, (value / BEAT) * 100) + '%');
    }
    const { beat, lane, offset, points, rpcMs, seller, helper } = data.tap;
    text('#tap-who', en('Helper · Beat ', 'Pemain pertama · Ketukan ') + beat + ' · ' + lane);
    text('#tap-grade', (offset > 0 ? '+' : '') + offset + ' ms · ' + points + '/2');
    text('#tap-rollup', ms(rpcMs) + en(' · Slowest', ' · Terlama'));
    text('#tap-split', price(seller) + ' + ' + price(helper));
  }
  function receipt() {
    mark('take', take);
    const row = data[take];
    const first = take === 'first';
    const label = first ? en('First take', 'Sesi pertama') : en('Final take', 'Sesi akhir');
    text('#take-title', label);
    text('#ask', price(row.ask));
    text('#helper-score', row.score + ' / 64');
    text('#shared', price(row.offer));
    text('#total', price(row.total));
    text('#payout', en('Seller ', 'Penjual ') + price(row.seller));
    text('#reward', en('Helper ', 'Pemain 1 ') + price(row.helper));
    const to = $('#replay');
    to.href = first ? 'record/Afterglow.html?take=first' : 'record/Afterglow.html';
    say(to, en('Open take and receipts for ', 'Buka rekaman dan bukti untuk ') + label);
    for (const button of all('[data-offset]')) {
      const offset = data[button.dataset.offset].offset;
      button.textContent =
        Math.abs(offset) +
        ' ms ' +
        (offset > 0 ? en('late', 'terlambat') : en('early', 'lebih awal'));
    }
  }
  for (const el of all('[data-take]'))
    el.addEventListener('click', () => {
      take = el.dataset.take;
      receipt();
    });
  const deck = new Deck({ volume: 80, silent: false });
  const timing = timingPlayer({ $, en, deck, pauseMedia: () => room.pause() });
  const room = listeningRoom({ deck, data, $, all, text, en, mark, price, stopTiming: timing.stop });
  hearDuet({ $, deck, en, room, price, edition: data.publicTake });
  gallery({ $, all, en, pause: room.pause });
  const token = ownership({ $, all, text, en, price, report: data.custody });
  const trace = inspector({ data, $, all, text, en, mark, price, timing });
  const note = oneNote({ data, $, all, text, en, mark, price, room, deck, trace });
  const labels = all('[data-i]').map((el) => [el, el.textContent, el.dataset.i]);
  const attributes = all('[data-label]').map((el) => [
    el,
    el.getAttribute('aria-label'),
    el.dataset.label,
  ]);
  function show(lang) {
    language = lang === 'id' ? 'id' : 'en';
    document.documentElement.lang = language;
    document.title = en('Beat the Ask · Play the price down', 'Beat the Ask · Main untuk menawar');
    for (const [el, english, ind] of labels) el.textContent = en(english, ind);
    for (const [el, english, ind] of attributes) say(el, en(english, ind));
    mark('lang', language);
    devnetReport();
    receipt();
    room.translate();
    trace.refresh();
    token.refresh();
  }
  for (const el of all('[data-lang]'))
    el.addEventListener('click', () => {
      show(el.dataset.lang);
      // Keep the chosen language on Back from a receipt, even if the
      // browser discards the page. Keep the current section and other options.
      const url = new URL(location.href);
      url.searchParams.set('lang', language);
      history.replaceState(history.state, '', url);
    });
  const wanted = new URLSearchParams(location.search).get('lang');
  show(['en', 'id'].includes(wanted) ? wanted : navigator.language.split('-')[0]);
  note.followLink();
})();
