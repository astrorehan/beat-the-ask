// The same captions drive the thumbnail strip and the keyboard or touch
// viewer. Stills come from the local shop and signed playback in the demo.
export const screens = [
  {
    name: 'shop',
    en: [
      'Record store',
      'Choose a record and preview the melody that 32 market prices created. Guest credits are for local play.',
    ],
    id: [
      'Toko piringan',
      'Pilih satu piringan dan dengarkan melodi dari 32 harga pasar. Kredit tamu hanya untuk bermain secara lokal.',
    ],
  },
  {
    name: 'prices',
    en: [
      'Market melody',
      'High Tide turns 32 ETH prices into a song. Switch to Prices and drag the playhead to see which key and pitch each reading produced.',
    ],
    id: [
      'Melodi pasar',
      'High Tide mengubah 32 harga ETH menjadi lagu. Pilih Prices dan geser penunjuk untuk melihat tombol dan nada dari tiap harga.',
    ],
  },
  {
    name: 'play',
    en: [
      'Play for less',
      'The first player hits 16 notes in a row. Their offer drops from 128 to 96 credits.',
    ],
    id: [
      'Tawar harga',
      'Pemain pertama menekan 16 nada berturut-turut. Tawarannya turun dari 128 ke 96 kredit.',
    ],
  },
  {
    name: 'ticket',
    en: [
      'The offer',
      'The first player shares 20 credits of savings. The buyer saves another 22 by playing and can buy for 86.',
    ],
    id: [
      'Tawaran',
      'Pemain pertama meneruskan potongan 20 kredit. Pembeli menghemat 22 kredit lagi dengan bermain dan bisa membeli seharga 86 kredit.',
    ],
  },
  {
    name: 'purchase',
    en: [
      'Side B',
      'The buyer keeps both performances. The seller earns 85 credits and the first player earns 1.',
    ],
    id: [
      'Sisi B',
      'Pembeli menyimpan permainan kedua pemain. Penjual menerima 85 kredit dan pemain pertama menerima 1 kredit.',
    ],
  },
  {
    name: 'album',
    en: [
      'The full duet',
      'At 1:36 the guitar and grand piano play together. Mute the guitar to hear the same buyer alone. Their solo offer would have been 96 credits.',
    ],
    id: [
      'Duet lengkap',
      'Mulai 1:36, gitar dan grand piano bermain bersama. Matikan gitar untuk mendengar pembeli bermain sendiri. Tawaran solonya akan menjadi 96 kredit.',
    ],
  },
  {
    name: 'replay',
    en: [
      'Race replay',
      'Play your take and scrub the chart to compare offers on each beat. The solid line is yours. The dashed line belongs to the recorded buyer.',
    ],
    id: [
      'Putar ulang',
      'Dengarkan permainanmu lalu geser grafik untuk membandingkan harga di tiap ketukan. Garis utuh menunjukkan tawaranmu, garis putus-putus menunjukkan tawaran pembeli.',
    ],
  },
  {
    name: 'studio',
    en: [
      'Press vinyl',
      'Pick a market, cover and sound. Preview the new record before pressing a single copy.',
    ],
    id: [
      'Cetak piringan',
      'Pilih pasar, sampul dan gaya musik. Dengarkan hasilnya sebelum mencetak satu-satunya salinan.',
    ],
  },
];

export function gallery({ $, all, en, pause }) {
  const panel = $('#screens-dialog');
  const image = $('#screen-image');
  const thumbnails = all('.still img');
  let index = 0;
  const show = (where) => {
    index = (where + screens.length) % screens.length;
    const screen = screens[index];
    const [title, caption] = en(screen.en, screen.id);
    const thumb = thumbnails[index];
    image.src = thumb.dataset.full;
    image.onerror = () => {
      image.onerror = null;
      image.src = thumb.src;
    };
    $('#screen-position').textContent = index + 1 + ' / ' + screens.length;
    $('#screen-title').textContent = title;
    $('#screen-caption').textContent = caption;
    image.alt = title + ' · Beat the Ask';
  };
  for (const b of all('[data-view]'))
    b.addEventListener('click', () => {
      pause();
      show(Number(b.dataset.view));
      panel.showModal();
      $('#screen-close').focus({ preventScroll: true });
    });
  $('#screen-close').addEventListener('click', () => panel.close());
  $('#screen-prev').addEventListener('click', () => show(index - 1));
  $('#screen-next').addEventListener('click', () => show(index + 1));
  panel.addEventListener('click', (e) => {
    if (e.target !== panel) return;
    const r = panel.getBoundingClientRect();
    if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom)
      panel.close();
  });
  panel.addEventListener('keydown', (e) => {
    if (e.shiftKey || e.altKey || e.ctrlKey || e.metaKey) return;
    const where = { ArrowLeft: index - 1, ArrowRight: index + 1, Home: 0, End: screens.length - 1 }[
      e.key
    ];
    if (!Number.isInteger(where)) return;
    e.preventDefault();
    show(where);
  });
  let touch;
  image.addEventListener('pointerdown', (e) => {
    if (!e.isPrimary) return;
    touch = { id: e.pointerId, x: e.clientX, y: e.clientY };
    image.setPointerCapture?.(e.pointerId);
  });
  image.addEventListener('pointercancel', () => {
    touch = null;
  });
  image.addEventListener('pointerup', (e) => {
    if (e.pointerId !== touch?.id) return;
    const dx = e.clientX - touch.x,
      dy = e.clientY - touch.y;
    if (Math.abs(dx) > 46 && Math.abs(dx) > Math.abs(dy) * 1.5) show(index + (dx < 0 ? 1 : -1));
    touch = null;
  });
}
