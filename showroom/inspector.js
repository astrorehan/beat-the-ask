import { comparePair, salesSummary } from '../web/comparison.js';
import { priceTrail } from '../web/sale.js';
import { KEYS } from '../shared/rules.js';

// The offline index carries both public signed editions. Opening the
// inspector checks the signatures and timing again on the reader's device.
// Only the CLI also executes the SBF program on the supplied snapshots.
export function inspector({ data, $, all, text, en, mark, price, timing }) {
  const box = $('#inspector');
  const summary = $('#inspect-summary');
  const trigger = $('#verify-takes');
  const trace = $('#trace');
  const timeline = $('#compare-beat');
  const list = $('#beat-marks');
  const marks = Array.from({ length: 32 }, () => list.appendChild(document.createElement('i')));
  let result, paths;
  let state = 'idle',
    role = 'finish';

  function showBeat() {
    if (state !== 'ok' || trace.hidden) return;
    const pass = role === 'finish';
    const index = timeline.valueAsNumber - 1;
    const a = result.first.turns[role];
    const b = result.second.turns[role];
    const gradeChange = a[index].points !== b[index].points;
    timing.select(a[index].offset, b[index].offset);
    mark('role', role);
    for (const [i, el] of marks.entries()) {
      el.style.setProperty('--shade', `var(--lane${KEYS.indexOf(a[i].lane)})`);
      el.classList.toggle('changed', a[i].points !== b[i].points);
      el.classList.toggle('selected', i === index);
      el.textContent = a[i].lane;
    }
    const beat = en('Beat ', 'Ketukan ') + (index + 1) + ' / 32';
    const expected = KEYS[result.second.r.lanes[index]];
    const correct = expected === a[index].lane;
    const key = en('Key ', 'Tombol ') + a[index].lane;
    text('#beat-label', beat);
    const target = correct ? key : key + en(' · wanted ', ' · target ') + expected;
    text('#beat-key', target);
    timeline.setAttribute('aria-valuetext', beat + ' · ' + target);
    for (const source of ['first', 'second']) {
      const row = $('#row-' + source);
      const hit = result[source].turns[role][index];
      const when =
        hit.offset === 0
          ? en('On time', 'Tepat')
          : Math.abs(hit.offset) +
            ' ms ' +
            (hit.offset > 0 ? en('late', 'terlambat') : en('early', 'lebih awal'));
      row.children[1].textContent = when;
      row.children[1].classList.add('timing-place');
      row.children[1].append(document.createElement('i'));
      row.children[1].style.setProperty('--when', 50 + hit.offset / 4 + '%');
      row.children[2].textContent = hit.points + ' / 2';
      row.children[2].classList.toggle('changed', gradeChange);
      row.children[3].textContent = price(paths[source][role][index + 1].amount);
    }
    const hint = pass
      ? en(
          'The helper’s offer after this beat. Only the strongest pass stays.',
          'Tawaran untuk pemain pertama setelah ketukan ini. Hanya skor terbaik yang diteruskan.',
        )
      : en(
          'The buyer starts at the shared price. Beat 32 shows the amount paid.',
          'Pembeli mulai dari harga setelah bantuan. Ketukan ke-32 menunjukkan jumlah yang dibayar.',
        );
    text(
      '#trace-hint',
      (gradeChange
        ? en('Only this grade changed. ', 'Hanya nilai ini yang berubah. ')
        : correct
          ? ''
          : en('Wrong key in both takes. ', 'Tombol salah pada kedua sesi. ')) + hint,
    );
  }

  function refresh() {
    box.dataset.status = state;
    trigger.disabled = state === 'checking';
    trigger.setAttribute('aria-expanded', String(!trace.hidden));
    if (state === 'ok') {
      const signatures = result.first.signatures + result.second.signatures;
      const commits = result.first.baseCommits + result.second.baseCommits;
      summary.textContent =
        signatures +
        en(' signatures verified · ', ' tanda tangan valid · ') +
        commits +
        en(
          ' local validator commits · 64 matching keys',
          ' transaksi validator lokal · 64 tombol sama',
        );
      trigger.textContent = trace.hidden
        ? en('Show beats', 'Lihat ketukan')
        : en('Hide beats', 'Tutup rincian');
      showBeat();
    } else if (state === 'checking') {
      summary.textContent = en(
        'Checking receipts, key presses and payment splits on this device…',
        'Memeriksa bukti, ketukan, dan pembagian kredit di perangkat ini…',
      );
      trigger.textContent = en('Checking…', 'Memeriksa…');
    } else if (state === 'error') {
      summary.textContent = en(
        'Unable to verify both takes. Use the original demo package.',
        'Verifikasi kedua rekaman gagal. Gunakan paket demo asli.',
      );
      trigger.textContent = en('Try again', 'Coba lagi');
    } else {
      summary.textContent = en(
        'Check the signatures offline, then compare the offers at any beat.',
        'Periksa tanda tangan tanpa internet dan bandingkan tawaran di setiap ketukan.',
      );
      trigger.textContent = en('Verify both takes', 'Periksa kedua sesi');
    }
  }

  async function verify() {
    if (state === 'checking' || state === 'ok') return;
    state = 'checking';
    refresh();
    try {
      const checked = await comparePair(data.editions);
      for (const [key, value] of Object.entries(salesSummary(checked))) {
        if (JSON.stringify(data[key]) !== JSON.stringify(value)) throw Error('Changed sale display.');
      }
      result = checked;
      paths = {};
      for (const name of ['first', 'second']) {
        const sale = result[name].story;
        paths[name] = { finish: priceTrail(sale, true), buy: priceTrail(sale) };
      }
      role = result.change.role;
      timeline.value = result.change.first.beat;
      state = 'ok';
      trace.hidden = false;
    } catch {
      state = 'error';
      trace.hidden = true;
    }
    refresh();
    if (document.activeElement === document.body) trigger.focus({ preventScroll: true });
  }
  trigger.addEventListener('click', async () => {
    if (state === 'ok') {
      trace.hidden = !trace.hidden;
      if (trace.hidden) timing.stop();
      refresh();
    } else {
      await verify();
      if (!trace.hidden) box.scrollIntoView({ block: 'nearest' });
    }
  });
  for (const button of all('[data-role]'))
    button.addEventListener('click', () => {
      role = button.dataset.role;
      showBeat();
    });
  timeline.addEventListener('input', showBeat);
  function jump() {
    role = result.change.role;
    timeline.value = result.change.first.beat;
    showBeat();
    timeline.focus({ preventScroll: true });
  }
  $('#jump-note').addEventListener('click', jump);
  async function openChange() {
    box.scrollIntoView({ block: 'center', behavior: 'instant' });
    await verify();
    if (state !== 'ok') {
      trigger.focus({ preventScroll: true });
      return;
    }
    trace.hidden = false;
    refresh();
    jump();
    box.scrollIntoView({ block: 'center', behavior: 'instant' });
  }
  return { refresh, openChange };
}
