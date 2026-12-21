# Memilih game untuk Solana Blitz v11

Catatan riset, 18 Desember 2026, WIB. Ini landasan keputusan tim. Skor desain dan eksperimen di sini bukan kriteria resmi juri atau peluang menang.

## Bukti yang mengubah arah

- [Brief resmi v11](https://luma.com/9psgd8hp) menekankan interaksi pasar real-time, keseruan dan kepemilikan. Kartu, leverage dan hadiah uang tidak diwajibkan.
- [Halaman Blitz v11 di MagicBlock Build](https://build.magicblock.app/?stage=blitz) lebih spesifik daripada undangan. Setiap submission harus mengintegrasikan Ephemeral Rollup atau VRF. Juri mempertimbangkan kreativitas, kedalaman teknis, dan kemampuan produk memperlihatkan apa yang bisa dibuat di Solana. Bobot antar-aspek tidak dicantumkan.
- [Rekap November MagicBlock](https://www.magicblock.xyz/blog/november2026-recap) mencatat 102 proyek v10. PNL Royale menggabungkan trading privat dan eliminasi. BlowUp memanfaatkan gerak cepat dan waktu ledakan acak. Mid-Rip menjual sisa paket kartu dengan harga menurun. ripStokx memakai saham tertokenisasi di dalam paket. Ketiganya yang disebut di Luma hanyalah contoh. Keberhasilan BlowUp membuatku memberi bobot lebih pada keseruan yang terlihat seketika.
- [Percakapan terbuka peserta v10](https://www.nitter.cf/magicblock/status/2124850500193620152) memuat Darwin Arena, draft lima token untuk pertandingan sepuluh menit. Di thread itu juga ada lelang tertutup dan penjarahan dungeon. Paket + lelang + balapan harga di GOING·GONE punya beberapa irisan sekaligus.
- [Formulir MagicBlock](https://build.magicblock.app/?stage=blitz#submit) meminta website, repo yang bisa diakses, pitch/demo, dan tautan explorer sebagai bukti. Kolom alamat on-chain tambahan bersifat opsional. Formulir menyebut aktivitas delegasi, VRF atau pembayaran privat. Transfer biasa saja tidak cukup untuk validasi aktivitas itu. Uji lokal penting tetapi tidak memberi tautan explorer devnet.
- [Solana Request for Startups](https://solana.com/request-for-startups) memasukkan entertainment finance sebagai produk konsumen. Dari sini aku mengambil uji sederhana. Apakah orang mau kembali besok meski tidak ada token gratis?

## Cek kemiripan

Aku membaca judul, deskripsi dan tag dari 99 repo unik pada halaman publik GitHub bertopik [magicblock](https://github.com/topics/magicblock), [ephemeral-rollups](https://github.com/topics/ephemeral-rollups), [entertainment-finance](https://github.com/topics/entertainment-finance), dan [solana-blitz](https://github.com/topics/solana-blitz). Sampel ini termasuk infrastruktur, proyek arsip, dan fork. Ini bukan daftar resmi peserta. [Direktori lengkap](https://build.magicblock.app/builders?event=17&view=submissions) meminta login. Hanya contoh terdekat yang ditinjau lebih dalam.

Pencarian terpisah dengan frasa `"Solana Blitz v11" in:readme,description` pada GitHub mengembalikan 33 repo saat riset. Ada proyek yang masih berupa ide, live di devnet, atau memakai nama yang sama. Satu README tidak bisa dimuat. Sisa deskripsi dan dokumentasi cukup untuk menemukan irisan yang sangat spesifik. Misalnya [LastCall](https://github.com/simsue-labs/lastcall) juga memakai lelang koleksi, penambahan waktu di akhir dan settlement. [Lapo Cards](https://github.com/Terhemba10/lapo-cards) dan [Candle Clash](https://github.com/JeanLuka17/candle-clash) menghubungkan kartu ke harga pasar. [ChartRunner](https://github.com/ChartRunner/chartrunner-arcade) mengubah grafik menjadi delapan minigame. Sampel ini dan sampel topik di atas bisa tumpang tindih.

| Arah | Contoh yang sudah publik | Implikasi desain |
| --- | --- | --- |
| Barter koleksi tiga arah | [SetLoop](https://github.com/thesithunyein/setloop) | Pertukaran atomik tiga pemain saja kurang kuat sebagai pembeda. |
| Pasar barang dengan mutu rahasia | [Lemon Lot](https://github.com/PhiBao/lemon-lot), yang menyebut v11 di repo | Hindari menjual barang cacat ke pemain berikutnya. |
| Mesin capit | [ClawRush](https://github.com/LSUDOKO/ClawRush) | Membungkus hadiah misterius dalam arcade fisik masih terlalu mirip. |
| Makhluk yang mengikuti strategi trading | [Quantlings](https://github.com/rhaikal91/quantlings) | Hindari balapan yang hasilnya ditentukan pergerakan harga. |
| Rekaman lawan yang menghasilkan imbalan | [TapeDuel](https://github.com/Pizzylee001/tapeduel) | Rekaman gerak lebih menarik jika membantu pemain baru dan mendapat bagian saat mereka berhasil. |
| Musik dan kepemilikan | [Soundmap](https://apps.apple.com/us/app/soundmap-i-discover-rare-music/id6476420863), [NOiSE](https://www.noiselabz.com/index.html) | Mengoleksi lagu dan mencatat kontribusi sudah ada. Nilai baru harus ada di interaksi pemain. |
| Mengubah grafik menjadi bunyi | [Tickerverse](https://tickerverse.io/crypto-market-sonification) | Aset yang bisa dimainkan, dimenangi dan dijual harus menjadi pusat permainan. |
| Kanvas publik | [BasePaint](https://basepaint.xyz/) | Sebuah kanvas dan pembagian hasil saja tidak cukup. |

## Batas desain

Bisa dicoba sendiri dalam satu klik. Bisa dimainkan bersama. Tidak ada taruhan, uang masuk, hadiah dari kekalahan, pembelian misterius atau spekulasi arah harga. Pemain melihat persis apa yang didapat. Sebuah aset perlu berguna untuk pemain kedua. Setidaknya satu adegan harus memperlihatkan apa yang baru bisa dilakukan dengan transaksi murah dan cepat. Setiap klaim teknis harus bisa diuji.

## Dari pasar ke permainan

Aku mencoba beberapa hubungan yang mungkin antara aksi pemain dan barang yang dimiliki.

| Konsep kerja | Apa yang dilakukan pemain | Keputusan sementara |
| --- | --- | --- |
| Loopline | Menutup rantai barter milik tiga kolektor dalam satu transaksi | Terlalu dekat dengan SetLoop. |
| Fix & Flip | Memeriksa barang bekas, memperbaiki dan menjualnya cepat | Lemon Lot juga memakai barang bekas. |
| Twin Claw | Dua pemain mengendalikan sisi berbeda dari mesin capit | Aksi seru, tetapi irisan dengan ClawRush jelas. |
| Chart Surf | Menunggangi grafik harga sambil mengambil item | Beririsan dengan ChartRunner. |
| Signal Pets | Memelihara hewan yang perilakunya dibentuk pasar | Beririsan dengan Quantlings. |
| City Lights | Menjual blok penyusun mural real-time dan berbagi hasil penjualan karya | Sulit membuat pilihan harga penting dalam demo singkat. |
| Lost Luggage | Membeli dan menukar bentuk barang untuk mengisi koper pesanan | Mudah dimainkan, tetapi manfaat koper setelah jadi kurang kuat. |
| Closing Kitchen | Memasak menu dari bahan yang ditawarkan pemain lain | Kuat di interaksi tetapi butuh banyak pemasok aktif. |
| Broadcast | Pemain bergiliran memiliki beberapa detik di panggung siaran bersama | Rentan menjadi lomba mencari perhatian dan perlu moderasi. |
| Kinetic | Memiliki bumper pinball dan dibayar saat bola mengenainya | Mudah terlihat seperti permainan berhadiah uang. Simulasi fisika sulit diverifikasi sesuai anggaran. |
| Candle Glass | Memutar grafik menjadi vas kaca yang bisa diekspor | Menarik saat pembentukan, namun [BitVase](https://devpost.com/software/bitvase) sudah mengeksplorasi irisan serupa. |
| Ticker Loom | Menenun data pasar jadi kain koleksi dan menjual polanya | Cocok untuk visual, manfaat transaksi cepat perlu diperjelas. |
| Signal Box | Merakit rute kereta dan menentukan tarif setiap perlintasan | Diuji dengan simulasi tarif. |
| Second Shift | Merekam rute kurir, lalu menyewakannya sebagai rekan kerja pemain lain | Diuji dengan simulasi lintasan berpasangan. |
| Four Stems | Menawarkan potongan lagu di stasiun bersama, berbagi hasil setiap remix | Kuat di penciptaan aset. Lebih rumit untuk pemain baru. |
| First Press | Berebut skor terbaik untuk memiliki lagu yang ditulis pasar | Lagu sebagai level sudah ada di [DEBEATS](https://apps.apple.com/us/app/debeats/id6444270945). Butuh alasan jual-beli yang unik. |
| Beat the Ask | Menjual piringan yang melodi dan tantangannya berasal dari pergerakan harga. Setiap ketukan tepat memangkas harga pribadi pembeli sampai batas yang dipilih penjual | Diuji untuk kelayakan audio, waktu, kepemilikan, dan aturan harga. |

## Apa yang diuji

Semua percobaan awal adalah model aturan. Tidak ada data peserta manusia atau klaim retensi pemain.

**Rekan kurir.** Aku membangkitkan 800 lintasan per jumlah jalur (3–6), dengan 20 gerbang yang masing-masing meminta dua kurir di lokasi terpisah. Untuk empat jalur, rekaman yang selalu memilih titik teratas memungkinkan pasangan optimal menutup rata-rata 97,9% gerbang. Menukar pintu keluar pada 35% gerbang menurunkan hasil strategi sederhana itu ke sekitar 77%, tetapi mengikuti jalur luar saat terjangkau masih mencapai sekitar 94%. Penjelasan aturan sudah memanjang sebelum pasar sewanya masuk.

**Jaringan kereta.** Empat pemilik, tiga jalur, empat kolom, tujuan dan asal berbobot sama. Setiap kereta mengambil rute termurah selama masih dalam anggaran. Setelah 30 penyesuaian tarif untuk meningkatkan penerimaan pemilik, sekitar 63–68% tarif individu di batas minimum dalam tiga skenario anggaran, masing-masing 90 jaringan. Banyak keputusan menjadi seragam. Ini hanya model pemilik yang mengejar keuntungan langkah berikutnya.

**Pasar sebagai lagu.** Aku membaca SOL/USD lewat WebSocket ER Asia dengan format [oracle MagicBlock](https://docs.magicblock.gg/pages/tools/oracle/implementation). Dua sesi awal mencakup 7.530 pembaruan selama 485 detik. Aku mencoba sebelas cara memetakan titik harga ke empat tombol, lalu menguji ulang beberapa kandidat pada BTC, ETH, dan SOL di sesi terpisah selama 210 detik, dengan 3.130 pembaruan per aset.

- Satu lagu uji berisi 32 harga yang diambil setiap 500 ms. Awal potongan digeser dua detik. Potongan saling bertumpang tindih sehingga tidak independen.
- Jika seluruh rentang lagu dibagi menjadi empat pita harga, kecenderungan harga bertahan di pita yang sama menghasilkan lebih dari 80% ketukan berurutan di tombol yang sama pada ketiga aset.
- Jika tiap delapan harga diurutkan, dua harga per tombol, lalu nada di batas kelompok ditukar bila akan menjadi pengulangan ketiga, semua tombol terpakai merata. Dalam uji kedua, 291 pola dari 291 potongan berbeda. Harga searah atau datar tetap bisa menghasilkan pola yang sama. Identitas piringan perlu menyertakan sumber, waktu dan nomor edisi.
- [Pengaturan waktu audio di browser](https://web.dev/articles/audio-scheduling) perlu jam audio dan penjadwalan sebelum ketukan. Gambar dan bunyi sebaiknya tidak diatur oleh kedatangan transaksi.

**Perbedaan latensi.** Dalam satu simulasi, pembeli menekan tombol yang benar dengan peluang 90%. Galat waktu diasumsikan normal, rata-rata terlambat 22 ms, simpangan baku 75 ms. Sebanyak 8.000 ronde per kondisi memakai dua poin untuk selisih hingga 80 ms dan satu poin hingga 175 ms. Harga awal 128 dan batas minimum 64. Rata-rata diskon tanpa jaringan 47,98. Dengan waktu pulang-pergi 260 ms dan penilaian berdasarkan waktu tiba mentah, nilainya menjadi 20,05. Penyesuaian tetap yang ditetapkan sebelum permainan dari estimasi latensi satu arah, dibatasi 135 ms, menghasilkan 46,57. Pada koneksi sangat lambat koreksi ini masih kurang. Durasi slot ER [tidak dijamin](https://docs.magicblock.gg/pages/ephemeral-rollups-ers/introduction/runtime-limits), jadi tidak bisa dipakai sebagai jam musik.

**Pembeli bersamaan.** Aku membandingkan tiga aturan dengan pola kedatangan simulasi. Setiap skenario memakai 15.000 percobaan dengan calon pembeli yang datang selama dua menit, berkas kasus yang sama untuk tiap aturan, dan 20 detik untuk mempertimbangkan harga. Pada jarak kedatangan rata-rata 25 detik, persentase dari seluruh ronde yang sudah dimulai dan kemudian gagal dibeli meskipun pembeli menginginkannya adalah 19,29% jika bebas didahului orang lain, 4,15% bila skor tertinggi mendapat prioritas dalam kelompok, dan 0,83% jika satu pemain memegang piringan selama permainan dan konfirmasi. Pada pilihan terakhir, 75,21% pengunjung langsung bisa masuk. Sisanya perlu melihat siapa pemegangnya, sisa waktu, dan piringan lain yang tersedia. Simulasi ini memasukkan pelepasan lebih awal jika tidak ada input selama enam detik.

**Diskon yang bisa diteruskan.** [TikTok LIVE](https://seller-sg.tiktok.com/university/essay?knowledge_id=479140110616340&lang=en) punya diskon kolektif berdasarkan partisipasi. Aku menguji versi di mana ketepatan memainkan lagu memengaruhi harga. Bila seluruh nada terbaik semua pemain disimpan, tiga putaran pemain simulasi tingkat menengah sudah memangkas rata-rata 62,77 dari maksimum 64 poin. Tidak banyak yang tersisa untuk pembeli selanjutnya. Menyimpan separuh potongan dari satu permainan terbaik menjaga ruang untuk kemampuan pembeli berikutnya.

**Eksperimen audio.** Aku mencoba lima pemetaan tombol ke nada. Susunan akor rapat mempertahankan arah perubahan tombol pada 98,5% transisi di 291 pola uji. Tiga pemetaan yang menjanjikan lalu diuji dengan tiga karakter suara dan tiga sumber harga. Dalam 27 rendisi, melodi susunan akor rapat paling menonjol di frekuensi 300–1.800 Hz selama 110 ms pertama tiap ketukan. Ini pengukuran sinyal, belum berarti pemain pasti lebih menyukainya. Untuk main tanpa suara, empat jalur dengan bentuk, posisi dan warna berbeda lebih mudah dipetakan ke tombol daripada hanya gerak rotasi di label piringan.

**Tanda tangan.** Uji Chromium dengan kunci Ed25519 non-ekspor dari [Web Crypto](https://developer.mozilla.org/en-US/docs/Web/API/SubtleCrypto/generateKey) berhasil menyimpan kunci di IndexedDB, memuatnya lagi setelah reload, dan menandatangani pesan transaksi Solana dengan dua penanda tangan. Verifikasi gagal jika isi instruksi berubah. Hal ini membuka pilihan akun tamu yang dikendalikan perangkat pemain. Ketersediaan kunci tetap bergantung pada penyimpanan browser.

## Pembagian harga yang diuji

Satu penjual menetapkan harga awal dan batas minimum. Satu piringan memiliki 32 nada. Setiap nada bernilai 0, 1, atau 2 poin. Pembeli bisa memainkan lagunya gratis. Ia melihat harga final sebelum menyetujui transaksi. Kalau memilih untuk meneruskan potongan, separuh hasil terbaik memperbarui harga publik. Pemain penerus bisa memperoleh bagian dari penjualan kepada orang lain.

- Mulai dari 128 kredit dengan batas 64. Pemain A mendapat 40 dari 64 poin. Ia bisa membeli seharga 88 atau meneruskan permainannya. Bila diteruskan, harga publik menjadi 108.
- Pemain B mendapat 32 poin. Tanpa A, harga B adalah 96. Dengan A, harganya 86. Selisih tambahan 10 itulah kontribusi A.
- Saat B membeli, A menerima 10% dari selisih tambahan, yaitu 1 kredit. Penjual menerima 85. B memperoleh piringan dan membayar tepat 86. Jika B mencapai batas minimum dengan kemampuannya sendiri, tidak ada selisih tambahan. Pembeli tidak mendapat imbalan untuk membantu dirinya sendiri.

Untuk menghindari pembulatan yang merugikan penjual, semua harga dihitung dalam seperseratus kredit. Jika selisih antara harga awal dan batas adalah `d`, skor penerus terbaik `s`, dan skor pembeli `b`, sisa selisih harga publik adalah `d - floor(d × s / 128)`. Dari sisa itu, potongan pribadi adalah `floor(sisa × b / 64)`. Imbalan penerus dihitung sebagai sepersepuluh selisih antara harga tanpa bantuan dan harga akhir, dibulatkan ke bawah.

Aku memeriksa semua 4.216.550 kombinasi dari 998 selisih harga bulat (2–999 kredit) dan kedua skor 0–64. Tidak ada harga yang naik dengan skor lebih baik, bagian penerus yang turun dengan kontribusi lebih tinggi untuk skor pembeli tetap, pelanggaran batas pendapatan penjual, atau kredit yang hilang maupun tercipta di dalam pembagian. Ini uji aritmetika. Keabsahan instruksi, saldo, waktu dan kepemilikan masih perlu diuji di program.

### Mengapa pemilik ingin menyimpan hasilnya?

[HopDeal](https://gethopdeal.com/) sudah menawarkan diskon berdasarkan kemajuan di permainan. Maka keunikan calon game kita akan lemah kalau hanya menawarkan potongan harga. Sebuah piringan bisa menyimpan dua sisi. Sisi A menyimpan melodi dari pasar. Sisi B menyimpan cara pembeli dan pemain yang meneruskan diskon memainkan lagu itu. Waktu menekan tombol memengaruhi permainan sekaligus bunyi hasil koleksi.

Aku membandingkan tiga cara menyusun sisi B. Di atas nada pasar pada tiap 500 ms, pemain pertama dan kedua masing-masing mendapat sela pada 250 dan 375 ms. Aku membangkitkan empat kelompok kemampuan, masing-masing 15.000 pasang permainan. Ini simulasi pola, belum uji pendengaran manusia.

- Menyimpan nilai setiap ketukan saja menghasilkan 57 pola dari 15.000 permainan di skenario paling mahir, karena pemain itu hampir selalu menekan tepat. Merekam seberapa awal atau terlambat dalam langkah 2 ms membedakan 15.000 pola dalam sampel yang sama.
- Menerapkan selisih waktu mentah ke bagian musik tambahan membuat sela nada terlalu rapat. Pada kelompok menengah, seluruh pasangan memiliki setidaknya satu sela di bawah ambang uji 85 ms. Saat pergeseran waktu diperkecil sepuluh kali, tidak ada sela seperti itu di empat kelompok. Secara desain, dua nada berjarak 125 ms yang bergeser paling banyak 18 ms per nada akan terpisah minimal 89 ms.
- Seluruh 361 selisih waktu bilangan bulat dari −180 hingga 180 ms bisa disimpan dengan galat maksimum 1 ms dan kelas nilai yang tetap. Ini cukup dengan 32 byte per penampilan, sehingga program bisa menyimpan datanya langsung. Bunyi disintesis dari data tersebut.

### Apakah ada alasan penjual memberi potongan?

Untuk memperkirakan dampak aturan tanpa mengklaim ramalan permintaan, aku menjalankan 25.000 simulasi penawaran per kondisi. Satu piringan berharga awal 128, batas 64. Ada empat calon pembeli berturut-turut. Sebanyak 9% melewatkan permainan. Masing-masing punya batas belanja sendiri. Jika harga melewati batas itu, ada peluang 55% bagi pembeli yang bermain untuk meneruskan skor. Dalam satu skenario, 40% adalah pemula, 45% menengah, dan 15% mahir.

Jika batas belanja tersebar merata antara 62 dan 100 kredit, fitur meneruskan separuh diskon mengubah persentase piringan terjual dari 87,02% menjadi 91,99%. Penerimaan bersih rata-rata per penjualan turun dari 75,04 ke 74,56. Rata-rata penerimaan per piringan yang ditawarkan naik dari 65,30 menjadi 68,58. Dalam skenario berbeda dengan batas belanja 80–132, penerimaan per piringan justru turun dari 81,65 ke 81,49. Penjual perlu bisa memilih selisih harga dan melihat batas pendapatannya dengan jelas.

[Ide yang dicontohkan MagicBlock untuk v11](https://teapawt.org/magicblock/status/2131416159560036525) mencakup duel, draft paket, mengikuti grafik, pertarungan paket, dan menebak rahasia. Beberapa contoh memakai uang masuk dan hadiah yang tidak pasti. Pilihan proyek kita tetap hanya memungut harga pasti sesudah pembeli setuju.

## Apa yang ditekankan saat pembukaan

Aku memeriksa [siaran MagicBlock 15 Desember](https://x.com/i/broadcasts/2YRJYbBLzrYWmo) lewat [pemutar publik](https://teapawt.org/i/broadcasts/2YRJYbBLzrYWmo) dengan pengenalan suara lokal. Ini ringkasan, waktu perkiraan mengikuti awal video termasuk musik pembuka. Keterangan panitia membantu menentukan prioritas, tanpa mengubahnya menjadi syarat tambahan.

- **08.03–09.18**. Penyelenggara menghubungkan tema dengan nilai yang bisa diperoleh pemain dan kemungkinan menjual kembali aset. Karena itu, keterampilan sebaiknya menentukan harga sungguhan dalam transaksi uji. Menampilkan skor yang diberi lambang dolar saja tidak cukup. Proyek tidak boleh mengklaim uang sungguhan jika masih di lingkungan uji.
- **15.23–18.42**. Mereka menunjukkan mengapa operasi berulang yang cepat cocok di ER. Untuk game ini, setiap ketukan yang diterima mengubah hak beli yang dapat diverifikasi program. Biaya [delegasi dan penyimpanan hasil](https://docs.magicblock.gg/pages/ephemeral-rollups-ers/introduction/fees-and-commit-economics) tetap terpisah.
- **21.09–21.27**. Mereka mencontohkan feed Pyth Lazer. Harga yang membentuk lagu bisa bersumber dari feed tersebut.
- **25.50–27.09**. Untuk memperbesar peluang, tunjukkan manfaat spesifik MagicBlock di pitch bersuara yang autentik dan lebih pendek dari tiga menit. Terangkan masalah pengguna, alasan menggunakan Solana dan MagicBlock, serta demonstrasikan aplikasi dan uji tautannya. Bagian ini aku periksa dua kali. Arahan tersebut bukan jaminan menang. Bila memakai suara sintetis untuk panduan demo, jangan menirukan atau mengaku sebagai pendiri.
- **32.16–32.36**. Batas pengumpulan disebut 22 Desember pada jam yang sama dengan pembukaan. Sesuai jadwal [Luma](https://luma.com/9psgd8hp), itu berarti 10.00 UTC atau 17.00 WIB pada 22 Desember 2026.

### Uji pilihan kepemilikan

Di lingkungan MagicSVM lokal aku mencoba [token SPL](https://solana.com/developers/docs/tokens) tunggal dengan nol desimal, tanpa hak membekukan, dan [hak menerbitkan dicabut](https://solana.com/developers/docs/tokens/basics/set-authority) setelah mencetak satu unit. Pemindahan oleh pemilik berhasil. Pencetakan kedua dan pemindahan tanpa izin pemilik ditolak. Ukuran transaksi penerbitan dasar 519 byte, di bawah [batas 1.232 byte Solana](https://docs.magicblock.gg/pages/ephemeral-rollups-ers/introduction/runtime-limits). Ini uji token, belum bukti keterkaitan token dengan lagu. Untuk membuktikannya, alamat token dan identitas lagu perlu diverifikasi oleh program yang sama.

## Pembanding terakhir

Aku memeriksa dua pembanding yang lebih dekat. [SolSymphony](https://devpost.com/software/solsymphony) memakai permainan piano cepat di Solana. [SOLHERO](https://www.teapawt.org/SOLHERODEV) menyebut grafik, nada, pembelian peningkat kemampuan dan kartu. Keduanya cukup untuk menyingkirkan klaim bahwa game ritme di Solana atau permainan dengan tema grafik kripto adalah hal baru. Di luar game, [Sound.xyz](https://www.sound.xyz/) menjelaskan bagaimana pemilik tetap bisa mengakses koleksinya ketika situs itu berhenti. Hal seperti ini membuat pemutar yang bisa disimpan masuk akal.

Aku juga mencari empat alternatif untuk mematahkan pilihan piringan.

| Konsep | Daya tarik | Batas yang ditemukan |
| --- | --- | --- |
| Restoration Club | Dua atau lebih pemain memperbaiki karya seni dan mendapat bagian sesuai luas restorasi | Pada model 64 titik, dua pengunjung yang masing-masing melakukan 32 sapuan hanya menyelesaikan seluruh titik dalam 8,9% simulasi akibat pilihan bertumpuk. Versi satu orang lebih mudah, namun kedekatannya dengan [Mosaics](https://paragraph.com/%40wolfy/introducing-mosaics) makin terasa. |
| Fan Price | Penggemar memainkan musik sang artis supaya harga tiket konser turun | Tiket acara sungguhan memerlukan kerja sama penyelenggara. Game ritme tidak otomatis mencegah bot. |
| Live Duet | Penjual dan pembeli memainkan dua bagian sebuah lagu pada waktu bersamaan | Sangat menarik di panggung, tetapi pengunjung sendirian berisiko tidak bisa mencoba bagian utamanya. |
| Airplay | Pemilik piringan membeli giliran di radio kolektif dan mendapat bagian dari aransemen yang terjual | Manfaat awal bergantung pada pendengar aktif. Membuktikan nilai transaksi pertama lebih sukar. |

Pada model restorasi di atas, ada 1.000 simulasi per kondisi. Tiap pemain memilih titik kosong terdekat dari posisi sekarang dengan sedikit variasi. Semua orang melihat perubahan setelah setiap langkah. Hasil itu bisa berubah pada permainan bergiliran atau dengan pembagian area. Untuk duet, aku menguji skenario kedatangan acak dengan sebaran Poisson dan pilihan merata antara lima piringan. Dalam 40.000 simulasi dengan satu pengunjung per menit, peluang bertemu pengunjung berikutnya pada piringan yang sama dalam 20 detik sekitar 6,5%. Menyimpan permainan terbaik untuk pengunjung selanjutnya memberi kesempatan mendengar duet meskipun pemainnya tidak pernah bertemu.

### Pemeriksaan ulang pola dan waktu

Sesudah memilih aturan nada, aku mengambil 2.575 pembaruan lagi per aset selama 174,85 detik. Semua waktu publikasi cocok untuk ketiga aset. Mengambil sampel pertama dalam interval 500 ms dan menggeser awal lagu dua detik menghasilkan 80 cuplikan per aset. Ke-240 cuplikan memiliki pola berbeda, masing-masing memuat delapan ketukan per tombol dan paling banyak dua pengulangan berturut-turut di satu tombol. Seringnya tombol yang sama muncul berurutan berkisar 20,0–28,6%. Pola dan sumber harga perlu disimpan saat piringan dibuat agar pemain berikutnya tidak perlu menebaknya dari feed baru.

Dalam studi waktu pengiriman, 10.000 simulasi dengan latensi bolak-balik 260 ms, variasi kecil, dan penundaan tambahan pada 1% lintasan jaringan menghasilkan perbedaan besar. Jika tiap ketukan perlu meminta transaksi dahulu, perkiraan jawaban untuk 78,18% ketukan datang setelah setengah detik. Jika pemain langsung menandatangani input dan mengirim sekali, hasilnya 0,25%. Di MagicSVM, [instruksi verifikasi Ed25519](https://solana.com/docs/core/programs/precompiles) menerima pesan sah dan menolak perubahan satu byte pada kedua lapisan. Hasil simulasi jaringan bukan angka kinerja aplikasi.

### Pengalaman bersama, waktu mendengar, dan akses

[Fang, Dong, Zhuang dan Cai (2023)](https://journals.sagepub.com/doi/abs/10.1177/00222429221126990?journalCode=jmxa) membandingkan kupon biasa dan kupon dengan pengalaman yang dikerjakan bersama dalam dua eksperimen laboratorium dan dua eksperimen lapangan. Mereka menemukan bahwa pada situasi yang diuji, kerja sama mengubah efektivitas kupon yang dibagikan. [Ringkasan HKU](https://impact.hkubs.hku.hk/solving-the-coupon-conundrum/) menjelaskan alasannya. Konteksnya perdagangan sosial. Dampak pada penjualan piringan digital belum diketahui. Implikasi untuk demo, ajak teman menyelesaikan sisi B bersama dan biarkan mereka mendengarkan hasilnya. Imbalan selalu terlihat sebelum transaksi.

Di model reservasi lanjutan, aku mengulangi 12.000 simulasi per kondisi. Jika pembeli menggunakan tambahan 16 detik untuk mendengar seluruh sisi B, pada jarak kedatangan rata-rata 25 detik, potensi pembelian yang gagal karena waktu pertimbangan habis mencapai 30,67% dari ronde yang dimulai ketika batas konfirmasi 20 detik. Pada batas 40 detik tinggal 0,36%. Karena itulah rekomendasi akhir menjadi 40 detik dengan tombol pelepasan langsung. Tanpa transaksi yang disetujui, tidak ada debit.

Jalur perlu dapat dibedakan lewat bentuk dan posisi meski dimainkan tanpa audio atau oleh pemain dengan persepsi warna berbeda. Tombol harus cukup besar untuk jari. Hindari kilatan terang berulang. Ini mengikuti panduan W3C mengenai [warna](https://www.w3.org/WAI/WCAG22/Understanding/use-of-color.html), [ukuran sasaran sentuh](https://www.w3.org/WAI/WCAG22/Understanding/target-size-minimum.html) dan [kilatan](https://www.w3.org/WAI/WCAG22/Understanding/three-flashes-or-below-threshold.html).

## Keputusan setelah membandingkan 21 konsep

| Arah | Apa yang terlihat dalam satu permainan | Manfaat transaksi cepat | Kelemahan yang menentukan |
| --- | --- | --- | --- |
| GOING·GONE, proyek lama | Penawaran dan perebutan kartu | Urutan tawaran dan kepemilikan dapat diperiksa | Kemiripan dengan beberapa konsep pemenang dan proyek baru, terutama LastCall |
| Signal Box | Pemilik mengganti harga rel lalu kereta berganti rute | Perhitungan tarif dan pembagian hasil di banyak rel | Strategi tarif yang mirip sering menang dalam model sederhana |
| Second Shift | Rekaman gerak seorang pemain membantu kurir berikutnya menyelesaikan pekerjaan | Kontrak penggunaan dan pembayaran dapat terjadi bersamaan | Satu rute sederhana terlalu sering cukup |
| Restoration Club | Karya tampak utuh setelah dibersihkan bersama | Atribusi tiap sapuan dapat diperiksa | Perlu orang lain untuk merasakan pembagian proses dan hasil |
| Beat the Ask | Setiap nada mengubah harga yang boleh dibayar untuk lagu itu. Setelah dibeli, hasil permainan menjadi aransemen yang bisa didengar | Program menilai ketukan satu per satu, menjaga satu hak beli dan menyelesaikan perpindahan aset serta pembayaran secara bersamaan | Ketepatan waktu sensitif terhadap jaringan. Pemain harus dapat mencoba tanpa suara. Hak kepemilikan perlu bisa dibuktikan setelah keluar dari game |

**Pilihan tim adalah Beat the Ask.** Kalimat yang perlu dibuktikan dalam demo adalah “The market writes Side A. You play the price down. Your take becomes Side B.” Penjual memutuskan batas harga, pembeli tetap bebas menolak, dan pemain yang tidak jadi membeli bisa meninggalkan bagian musik sekaligus membantu calon pemilik berikutnya. Penilaian ini didasarkan pada kesesuaian konsep dan uji kelayakan, tanpa data juri atau janji menang.

Sebuah demo yang meyakinkan harus bisa memperlihatkan orang pertama bermain dan meneruskan hasil, orang kedua mendapat potongan tambahan lalu membeli, kedua saldo berubah dengan benar, penjual menerima bagian yang dijanjikan, dan rekaman masih bisa diputar tanpa situs atau dijual kembali. Halaman bukti harus membedakan data harga langsung dari rekaman historis serta eksekusi lokal dari transaksi devnet publik. Proposal ini baru menjadi fitur ketika teruji di perangkat lunak.

**Keterbatasan.** Satu edisi tunggal berarti satu unit barang yang dapat berpindah, tanpa janji bahwa dua melodi tidak mungkin sama atau pembeli menguasai hak cipta atas bunyi. Tanda tangan membuktikan izin kunci, bukan bahwa ada manusia di balik setiap penekanan tombol. Karena itu penjual selalu memilih harga minimum yang dapat diterima sekalipun pembeli bermain sempurna. Risiko kecurangan, kehilangan penyimpanan lokal, dan kepercayaan pada waktu masuk yang dicatat operator perlu dibedakan dari verifikasi rumus pembayaran.

Sebagai uji terakhir, aku mencoba strategi menekan tombol sama tepat mengikuti tempo di 291 pola awal. Karena setiap tombol selalu dipakai delapan kali, strategi ini mendapat 16 dari 64 poin. Pola naik satu tombol per ketukan mencapai median 14 dan maksimum 28. Bahkan pola delapan ketukan yang dipilih sesudah melihat seluruh lagu, lalu diulang empat kali, hanya mencapai median 34 dan maksimum 54 pada sampel tersebut. Program perlu mencatat percobaan pertama pada tiap nada agar menekan semua tombol sekaligus tidak memperoleh semua poin. Otomatisasi yang membaca seluruh lagu tetap mungkin dan tidak layak dijadikan landasan pembagian hadiah uang nyata.

## Uji demo dan bukti publik · 19 Desember 2026

Urutan demo mengikuti [kriteria Blitz](https://build.magicblock.app/?stage=blitz) dan [tema v11](https://luma.com/9psgd8hp). Juri bisa mencoba mekanik khasnya, melihat dampak harga, lalu memeriksa penggunaan Solana dan MagicBlock. Urutan ini adalah pilihan desain tim. Tidak ada bobot resmi yang dipakai untuk menghitung peluang menang.

1. **Beri juri satu ketukan.** Tekan K pada hitungan keempat atau geser tombol. Nilai pemain pertama berubah dan harga pembeli langsung mengikuti. Dua bukti lokal menunjukkan mengapa selisih 0,25 kredit masuk akal. [Eksperimen CHI 2024 tentang umpan balik permainan](https://hcirxiv.org/2024.chi.757/) mendukung hubungan yang mudah dibaca antara aksi, kualitas hasil, dan respons. Eksperimen itu memakai genre yang berbeda.
2. **Tunjukkan kontribusi tiap pemain.** Pemutaran ulang menyalakan tombol yang benar-benar ditekan, termasuk saat salah. Di struk, harga jika bermain sendiri dapat dibandingkan dengan harga setelah dibantu. Animasi singkat mengarahkan perhatian pada perubahan angka. Teks, nilai, dan bentuk tombol tetap terlihat saat [pengurangan gerak](https://www.w3.org/WAI/WCAG22/Understanding/animation-from-interactions.html) aktif.
3. **Buktikan penjualan dalam satu klik.** Pilih **Verify on Solana** di toko atau **Verifikasi di Solana** di demo. Dua pemain otomatis menandatangani 64 input. [Delegasi dan komit validator](DEVNET.md) membuktikan peran MagicBlock dan penyelesaian transaksi di Solana devnet. Untuk [formulir resmi](https://build.magicblock.app/?stage=blitz#submit), pakai transaksi delegasi piringan dan sertakan alamat program.
