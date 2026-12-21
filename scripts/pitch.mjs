// Produce the two A4 handouts using the same sleeve, marks and game as the playable shop.
import { chromium } from 'playwright';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { resolve, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { renderCover } from './cover.mjs';
import { shape } from '../web/market.js';
import { marketIcon, magicIcon } from '../web/marks.js';
import { devnetEdition, samples } from '../shared/samples.js';
import { saleAudit } from '../web/sale-audit.js';
import { BEAT, credits } from '../shared/rules.js';
import { openEdition } from '../web/edition.js';

const root = fileURLToPath(new URL('../', import.meta.url));
const output = resolve(process.argv[2] || join(root, 'release'));
const saleProof = JSON.parse(await readFile(join(root, 'assets/devnet-proof.json'), 'utf8'));
const publicEdition = devnetEdition(saleProof);
const sale = saleAudit(await openEdition(publicEdition), publicEdition.links);
const costs = [sale.ask, sale.passed, sale.paid].map((n) => credits(n));
const measures = (lang) =>
  [sale.timings.median, sale.timings.worst].map(
    (n) => n.toLocaleString(lang, { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + ' ms',
  );
const [medianEn, worstEn] = measures('en-US');
const [medianId, worstId] = measures('id-ID');
const saleData = saleProof.recording.sale.payload;
const explorer = (sig, text) =>
  `<a href="https://explorer.solana.com/tx/${sig}?cluster=devnet">${text} ↗</a>`;
const asset = async (path, type = 'image/webp') =>
  'data:' + type + ';base64,' + (await readFile(join(root, path))).toString('base64');
const css = await readFile(join(root, 'showroom/pitch.css'), 'utf8');
const fonts = await Promise.all(
  ['Geist', 'Unbounded'].map(
    async (font) =>
      `@font-face{font-family:${font};src:url(${await asset('web/fonts/' + font.toLowerCase() + '.woff2', 'font/woff2')}) format('woff2');font-weight:100 900}`,
  ),
);
const [screen, play, badge, coin, caps] = await Promise.all(
  [
    'web/art/halftone.webp',
    'design/shots/play.webp',
    'web/art/credit-silver.webp',
    'web/art/credit-still.webp',
    'web/art/pads-wide.webp',
  ].map((file) => asset(file)),
);
const version = {
  en: {
    title: 'Play the<span>price down.</span>',
    intro:
      'Play 32 market prices in 16 seconds. Buy the record or leave a better price for a stranger. Your guitar can end up on their 2:08 duet.',
    sale: 'One record, two players',
    edition: 'Afterglow   /   Solana devnet   /   1 of 1',
    steps: [
      ['Seller asks', '32 SOL prices become a melody. The seller sets a minimum of 64 credits.'],
      [
        'Next player starts at',
        'Player one earns an offer of 88, then passes. Half their 40-credit discount stays on the record.',
      ],
      [
        'Buyer pays',
        'The buyer scores 32 out of 64. Alone they would pay 96 credits. The first player saves them 10.',
      ],
    ],
    split: '<strong>85 to the seller. 1 to the first player.</strong> One owner. Both keep the duet.',
    time: 'Local comparison · Beat 16',
    change: 'One late note cost the buyer 0.25 credits.',
    detail:
      'Same prices, same 64 keys. On beat 16, the first player hit K 166 ms late in one take and 45 ms early in the next. Only that grade changed. The price dropped from 86.25 to 86.',
    check: 'Check both takes with',
    blocks: [
      [
        'Why MagicBlock',
        'MagicBlock’s rollup graded ' +
          sale.timings.count +
          ' signed taps. From operator signing to confirmation, the median was ' +
          medianEn +
          ' and the slowest took ' +
          worstEn +
          '. Each beat lasts ' +
          BEAT +
          ' ms.',
      ],
      [
        'What the buyer owns',
        'The buyer withdrew the SPL token on devnet and sent it to the helper. It sold again for 120 credits. Both parts stayed on Side B.',
      ],
    ],
    start: 'Open index.html and choose Hear 96 → 86 cr.',
    local: 'Scripted guests and test credits. The operator times each tap.',
    proof: ['Solana Explorer', 'Delegation', 'Sale', 'Transfer', 'Resale'],
    alt: 'Afterglow with 16 perfect hits and a price of 96 credits.',
  },
  id: {
    title: 'Tawar lewat<span>ketukan.</span>',
    intro:
      '32 harga SOL jadi melodi. Main 16 detik, lalu beli atau turunkan harga untuk pemain berikutnya. Gitarmu bisa masuk duet 2:08.',
    sale: 'Satu piringan, dua pemain',
    edition: 'Afterglow   /   Solana devnet   /   1 dari 1',
    steps: [
      ['Harga awal', '32 harga SOL menjadi melodi. Penjual menetapkan harga minimum 64 kredit.'],
      [
        'Tawaran berikutnya',
        'Pemain pertama melepas tawaran 88. Separuh diskonnya, 20 kredit, diteruskan.',
      ],
      [
        'Pembeli membayar',
        'Skor pembeli 32 dari 64. Jika main sendiri ia membayar 96. Duet ini menghemat 10 kredit.',
      ],
    ],
    split:
      '<strong>85 untuk penjual. 1 untuk pemain pertama.</strong> Satu pemilik. Duet untuk keduanya.',
    time: 'Dua sesi lokal · Nada ke-16',
    change: 'Satu nada terlambat, harga naik 0,25 kredit.',
    detail:
      'Harga awal dan 64 tombol sama. Hanya satu nilai berubah. Pemain pertama menekan K terlambat 166 ms, lalu 45 ms lebih awal di sesi kedua. Harga turun dari 86,25 ke 86.',
    check: 'Periksa kedua sesi dengan',
    blocks: [
      [
        'Peran MagicBlock',
        'Rollup MagicBlock menilai ' +
          sale.timings.count +
          ' ketukan. Dari tanda tangan operator hingga konfirmasi, mediannya ' +
          medianId +
          ' dan terlama ' +
          worstId +
          '. Jarak antarketukan ' +
          BEAT +
          ' ms.',
      ],
      [
        'Yang dimiliki pembeli',
        'Pembeli menarik token SPL di devnet dan mengirimnya ke gitaris. Token dijual lagi seharga 120 kredit. Duet tetap ada di Sisi B.',
      ],
    ],
    start: 'Buka index.html dan pilih Dengar 96 → 86 cr.',
    local: 'Pemain otomatis dan kredit uji. Toko mencatat waktu ketukan.',
    proof: ['Solana Explorer', 'Delegasi', 'Beli', 'Kirim', 'Jual lagi'],
    alt: 'Afterglow dengan 16 nilai sempurna dan harga 96 kredit.',
  },
};
function render(lang, t, product) {
  return `<!doctype html><html lang="${lang}"><head><meta charset="utf-8">
 <title>Beat the Ask · ${t.sale} · Solana Blitz v11</title>
 <style>${fonts.join('')}html{--caps:url('${caps}');--screen:url('${screen}')}${css}</style></head><body>
 <header>
   <div class="row"><div class="brand"><img data-alpha src="${badge}" alt="">Beat the Ask</div><div class="tag">Solana Blitz v11 &nbsp; · &nbsp; Play the Market</div></div>
   <h1>${t.title}</h1><p>${t.intro}</p>
   <img data-alpha class="art" src="${product}" alt="Afterglow">
 </header>
 <main>
  <section class="sale">
   <div class="row"><h2>${t.sale}</h2><span class="tag">${t.edition}</span></div>
   <div class="steps">${t.steps
     .map(
       ([name, detail], i) => `<article><div class="tag">${name}</div>
     <div class="amount">${costs[i]}<small>cr</small></div><p>${detail}</p></article>`,
     )
     .join('')}</div>
   <p class="split"><img data-alpha src="${coin}" alt=""><span>${t.split}</span></p>
  </section>
  <section class="beat">
   <img alt="${t.alt}" src="${play}">
   <div><div class="tag">${t.time}</div><h2>${t.change}</h2><p>${t.detail}</p><p class="check">${t.check} <code>npm run compare</code>.</p></div>
  </section>
  <section class="tech">${t.blocks.map(([name, text], i) => `<article><h3><i>${i === 0 ? magicIcon(19) : marketIcon(2, 16)}</i>${name}</h3><p>${text}</p></article>`).join('')}</section>
 </main>
 <footer><div><strong>${t.start}</strong>
   <div class="proof-links">${t.proof[0]} ${explorer(saleData.recordDelegation.signature, t.proof[1])} ${explorer(saleData.settlement.observedBase.signature, t.proof[2])} ${explorer(samples.devnet.movement.transfer, t.proof[3])} ${explorer(samples.devnet.movement.resale, t.proof[4])}</div>
   <p>${t.local}</p></div>
 <div class="keys">${Array.from('DFJK', (key, i) => `<span style="background-position:${(i * 100) / 3}% center">${shape(i, 13)}${key}</span>`).join('')}</div></footer>
 </body></html>`;
}
await mkdir(output, { recursive: true });
const browser = await chromium.launch();
try {
  const product = 'data:image/png;base64,' + (await renderCover(browser, true)).toString('base64');
  for (const [lang, content] of Object.entries(version)) {
    const page = await browser.newPage({ viewport: { width: 794, height: 1122 }, offline: true });
    await page.emulateMedia({ media: 'print' });
    await page.setContent(render(lang, content, product));
    await page.evaluate(async () => {
      await document.fonts.ready;
      // Chromium otherwise embeds the WebP images as large, uncompressed bitmaps.
      // Size each raster for print and keep the type and marks as vectors.
      await Promise.all(
        Array.from(document.images, async (image) => {
          await image.decode();
          const canvas = document.createElement('canvas');
          canvas.width = Math.min(image.naturalWidth, Math.ceil(image.clientWidth * 3.5));
          canvas.height = Math.round((image.naturalHeight * canvas.width) / image.naturalWidth);
          const ctx = canvas.getContext('2d');
          ctx.imageSmoothingQuality = 'high';
          ctx.drawImage(image, 0, 0, canvas.width, canvas.height);
          image.src = image.hasAttribute('data-alpha')
            ? canvas.toDataURL('image/png')
            : canvas.toDataURL('image/jpeg', 0.94);
          await image.decode();
        }),
      );
      const rect = (selector) => document.querySelector(selector).getBoundingClientRect();
      for (const [a, b] of [
        ['header p', '.sale'],
        ['.split', '.beat'],
        ['.check', '.tech'],
        ['.beat img', '.tech'],
        ['.tech', 'footer'],
        ['footer p', 'body'],
      ])
        if (rect(a).bottom + 7 > (b === 'body' ? rect(b).bottom : rect(b).top))
          throw new Error('Layout overflow between ' + a + ' and ' + b);
    });
    const pdf = await page.pdf({
      printBackground: true,
      preferCSSPageSize: true,
      tagged: true,
      outline: true,
    });
    const name = 'Beat-the-Ask-Pitch-' + lang.toUpperCase() + '.pdf';
    await writeFile(join(output, name), pdf);
    console.log(name, pdf.length, 'bytes');
    await page.close();
  }
} finally {
  await browser.close();
}
