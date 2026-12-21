// The build replays these receipts through MagicSVM before extracting the
// six steps. This display never controls a wallet or submits a transaction.
export function ownership({ $, all, text, en, price, report }) {
  let index = 0;
  const buttons = all('[data-hop]');
  const slots = all('[data-holder]');
  const [sale, , , , listing, resale] = report.steps;
  function refresh() {
    const step = report.steps[index];
    const stories = [
      en(
        'The buyer paid ' +
          price(sale.amount) +
          '. Escrow holds the token and the buyer can withdraw it.',
        'Pembeli membayar ' +
          price(sale.amount) +
          '. Token disimpan di escrow dan bisa ditarik oleh pembeli.',
      ),
      en(
        'The buyer withdrew the one token to their wallet. The record left the store.',
        'Pembeli menarik satu-satunya token ke dompetnya. Piringan keluar dari toko.',
      ),
      en(
        'The buyer sent the token to the helper. Only the helper can now return it.',
        'Pembeli mengirim token ke pemain pertama. Kini hanya pemain pertama yang bisa menyetorkannya.',
      ),
      en(
        'The helper put the token back into escrow and now owns the record in the store.',
        'Pemain pertama menyetor token ke escrow dan kini menjadi pemilik piringan di toko.',
      ),
      en(
        'The helper listed the same record for ' +
          price(listing.amount) +
          '. The duet stayed on Side B.',
        'Pemain pertama menawarkan piringan itu seharga ' +
          price(listing.amount) +
          '. Duet tetap ada di Sisi B.',
      ),
      en(
        'The buyer paid the helper ' +
          price(resale.amount) +
          ' to buy it back. Same mint, same duet.',
        'Pembeli membayar ' +
          price(resale.amount) +
          ' kepada pemain pertama untuk membelinya lagi. Mint dan duet tetap sama.',
      ),
    ];
    for (const [i, button] of buttons.entries())
      button.setAttribute('aria-pressed', String(i === index));
    slots.forEach((node, i) => {
      const held = node.dataset.holder === step.holder;
      node.querySelector('b').textContent = held ? String(report.supply) : '0';
      node.classList.toggle('holding', held);
      if (held) $('.one-copy').style.setProperty('--place', i);
    });
    text('#own-story', stories[index]);
    text('#own-slot', en('Solana slot ', 'Slot Solana ') + step.baseSlot + ' · 1 / 1 SPL');
    text('#own-mint', report.mint);
    text(
      '#own-account',
      step.claim
        ? en('Owner in escrow', 'Pemilik di escrow')
        : en('Wallet holding the token', 'Dompet pemegang token'),
    );
    text('#own-key', report[step.claim || step.holder]);
    const target = step.target === 'base' ? 'Solana devnet' : 'MagicBlock Asia';
    text('#own-layer', target + ' · slot ' + step.slot);
    text('#own-tx', step.signature);
    text('#own-base-tx', step.baseSignature);
    $('#own-explorer').href =
      'https://explorer.solana.com/tx/' + step.baseSignature + '?cluster=devnet';
    text('#own-digest', report.midiSha256);
  }
  for (const [i, button] of buttons.entries()) {
    button.addEventListener('click', () => {
      index = i;
      refresh();
    });
    button.addEventListener('keydown', (e) => {
      if (e.metaKey || e.altKey || e.ctrlKey || e.shiftKey) return;
      const next = { ArrowLeft: i - 1, ArrowRight: i + 1, Home: 0, End: buttons.length - 1 };
      if (!Object.hasOwn(next, e.key)) return;
      e.preventDefault();
      const target = buttons[(next[e.key] + buttons.length) % buttons.length];
      target.focus({ preventScroll: true });
      target.click();
    });
  }
  return { refresh };
}
