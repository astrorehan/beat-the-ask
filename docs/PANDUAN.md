# Beat the Ask untuk Solana Blitz v11

**Mainkan lagu untuk menawar piringannya.** Satu pemain bisa meninggalkan bagian musik dan potongan harga untuk pemain berikutnya. Kalau akhirnya dibeli, lagu menyimpan permainan mereka berdua. Penjual selalu menentukan batas harga sebelum permainan dimulai.

## Coba dalam satu menit

1. Buka [demo bahasa Indonesia](https://beat-the-ask.vercel.app/?lang=id). Untuk bermain tanpa internet, ekstrak **Beat-the-Ask.zip**, buka **index.html**, lalu pilih **ID**. Tekan **Dengar 96 → 86 cr**. Dengarkan piano pembeli selama empat detik, lalu gitar pemain pertama. Pilih **Pemain saja** untuk mematikan musik pengiring. Ganti antara **Jika solo** dan **Harga duet** tanpa mengubah ketukannya.
2. Tekan **Lagu lengkap · 2:08**. Di pemutar, lompat ke **1:36 Duet**. Matikan baris **Guitar** untuk mendengar pembeli bermain sendiri. Aktifkan lagi dan simpan dengan **Save WAV**. Harga solo 96 kredit adalah simulasi. Pembayaran sebenarnya 86 kredit.
3. Di ZIP pilih **Latihan · 86 cr** untuk melawan pembeli. Di demo yang terhubung ke toko, pilih **Main di toko** untuk membuka tawaran yang tersedia lalu tekan **Start · 16 sec**. Tekan D, F, J, K atau ketuk bentuknya saat mencapai garis putih. Hasil latihan tidak mengubah transaksi.

Demo tersedia dalam bahasa Indonesia dan Inggris. Antarmuka permainan dan pemutar berbahasa Inggris. Berkas HTML dapat berjalan tanpa internet. Tautan ke Solana Explorer membutuhkan koneksi.

### Pilih jalur sesuai kebutuhan

| Tujuan | Cara mencoba |
| --- | --- |
| Mencoba semua lagu | Buka **Beat-the-Ask-Arcade.html** atau **Arcade.html**. Pilih **Play solo** atau **Play duet**. Untuk bermain bergantian, tekan **Pass to Player 2** setelah memperoleh poin. |
| Menyambung dari perangkat lain | Pilih **Share my part**. Salin tautan atau kode, lalu tempel di **My takes → Open code**. Bisa juga kirim berkas asli dari **Save playable PNG** lalu buka lewat **My takes → Open PNG → Add part**. |
| Memeriksa penjualan publik | Buka **Beat-the-Ask-Devnet.html**. **Replay · 32 sec** mengikuti kedua pemain. **Inspect** memperlihatkan tombol, nilai, tanda tangan dan slot MagicBlock. Di demo, **Periksa ketukan** langsung membuka K pada ketukan 22. Keterlambatan 15 ms menentukan nilai 2/2. Waktu 308,78 ms mengukur konfirmasi rollup dari sisi operator. **Beat 86 cr** membuka balapan latihan. |
| Mencoba satu ketukan | Pilih **Coba satu nada** di demo, lalu tekan K pada hitungan keempat atau geser tombol. Penghematan 0,25 kredit berasal dari dua sesi lokal. |
| Memakai toko | Dalam folder **Beat-the-Ask-source**, jalankan `npm ci` dengan Node.js 22.18+ lalu `npm start`. Buka [toko](http://127.0.0.1:4173/). Setelah instalasi, `BTA_OFFLINE=1 npm start` cukup untuk rekaman arsip. |
| Memasang demo di toko | Dengan kedua ZIP diekstrak berdampingan, jalankan `BTA_DEMO=../Beat-the-Ask npm start` dari folder kode. Buka [demo Indonesia](http://127.0.0.1:4173/demo/?lang=id). |
| Saat toko kehabisan stok | **Practice solo** membuka latihan solo. **Play 16s duet** membuka bagian kedua Afterglow dari 108 kredit. Keduanya tetap bisa dimainkan tanpa memesan piringan. |

## Main di toko lokal

- Pilih **Play 16s duet** untuk langsung mengisi bagian piano Afterglow. Setelah selesai, dengarkan kapan gitar pemain pertama masuk dan lihat selisih harga. Latihan ini tetap tersedia saat stok habis.
- Di panel **SOL / USD**, tunggu 32 harga baru lalu tekan **Press & play**. Selama tiga menit, semua tamu di toko yang sama memainkan satu piringan. **Offers** menampilkan hingga tiga penawaran terbaik beserta bukti tiap giliran. Satu pembelian menutup penawaran awal. Jika aliran harga terputus, pembuatan sesi baru berhenti sampai harga kembali segar.
- Buka **Record story → Price history & contributors** untuk melihat harga transaksi dan membandingkan empat ketukan yang sama sebelum dan sesudah rekaman berubah. **Play settings** menampilkan perkiraan jeda input dan audio setelah bermain.
- Untuk menguji MagicBlock di Linux x86-64, jalankan `npm run room -- --rehearse` dari kode sumber sesuai [panduan operator](RUNNING.md#one-edition-room). Buka [ruang latihan](http://127.0.0.1:4174/live.html), main dan teruskan diskon, lalu pindah ke Guest 2 dan beli. Dua validator berjalan lokal. Mode devnet publik perlu izin dan aktivasi terpisah dari terminal.

## Dengarkan hasil permainanmu

Satu babak tetap 16 detik agar mudah dimainkan ulang. **Full song** membuka lagu 2 menit 8 detik. Delapan piringan memiliki aransemen masing-masing. Coba potongan vokal dan gitar di Afterglow, saksofon alto High Tide, dan grand piano Velour. Piringan baru di **Press vinyl** juga mendapat aransemen lengkap sesuai pilihan bunyi.

Pada rekaman duet, dengar melodi pasar di 0:32, pemain pertama di 0:48, pembeli di 1:20, lalu keduanya di 1:36. Tekan **Hear my duet** sesudah bermain untuk melompat ke bagianmu. **Save WAV** pada pemutar lagu menyimpan versi 2:08 dengan pilihan instrumen saat ini. Berkas WAV dan MIDI dalam menu **Download music** mengikuti babak 16 detik.

## Tunjukkan cara harga menjadi lagu

Untuk adu skor di arkade, pilih **Race this take** setelah bermain sendiri atau menyelesaikan duet. Bisa juga buka **My takes → Race**. Tantang teman mengalahkan hargamu di lagu yang sama. Mahkota berpindah ke pemain dengan tawaran terendah. Jika kamu memainkan duet, penantang mendapat bantuan pemain pertama yang sama.

Ketuk sampul atau tombol biru di pemutar untuk mendengarkan lagu. Seret piringan hitam ke kiri atau kanan untuk berpindah ke bagian lain. Perhatikan jarum yang mengikuti posisi lagu. Geser pengatur volume berwarna perak, atau ketuk kenop bulat untuk mematikan suara. Dua tombol hitam memilih piringan sebelum atau sesudahnya.

Pilih piringan dengan tombol panah atau geser sampul utamanya. Saring rak menurut SOL, ETH, atau BTC. **Play all** memutar semua piringan yang lolos saringan satu kali, dimulai dari pilihanmu. Saat mendengarkan, tekan **Prices** atau ikon grafik di layar kecil. Geser penunjuk untuk melihat harga pasar, tombol dan nada pada ketukan yang sama.

Di tantangan, harga terendah menang. Setelah mencetak poin, dengarkan ulang bagianmu. Geser grafik di bawah hasil untuk membandingkan harga kalian di setiap ketukan. Garis utuh menunjukkan tawaranmu, garis putus-putus menunjukkan tawaran lawan. Hasil latihan tidak mengubah pembelian asli.

**Coba dengan data harga asli.** Buka **Beat-the-Ask-Daybreak.html** dan cari **Why this key?**. Pada setiap kelompok delapan harga, dua harga terendah mendapat D, dua berikutnya F, lalu J dan K. Lihat keterangan saat harga sama atau tombol ditukar untuk mencegah tiga pengulangan beruntun. Harga SOL pada rekaman ini bergerak kurang dari satu sen.

Daybreak berasal dari 32 harga baru yang diterima setelah sambungan baca ke MagicBlock Asia sengaja diputus dan dibuka lagi. Pencetakan terjadi di MagicSVM lokal. Jika aliran langsung terhenti ketika kamu menyiapkan piringan, judul dan pilihan musik tetap ada. Tunggu 32 pembacaan baru atau pilih **Archive**.

## Coba berdua di komputer yang sama

Buka **Market floor** di bawah pemutar. Saat toko sepi, pilih **Watch in Guest 2 tab**. Kalau sudah meneruskan diskon, pilih **Finish in Guest 2 tab** di bawah piringanmu. Mulai permainan di tab awal. Di tab kedua, ketukan yang sudah diterima akan mengubah **Offer**. Harga **Public** baru turun setelah pemain pertama meneruskan diskon. Pilih **Watch** untuk menonton, lalu ambil giliran setelah sesi selesai. Toko hanya menghitung sesi aktif. Mode latihan tidak masuk hitungan. Jika kuitansi pemain pertama masih terbuka saat piringan terjual, undangan berganti menjadi rincian penjualan dan tombol untuk mendengar hasilnya.

1. Buka [pemain pertama](http://127.0.0.1:4173/?guest=1&record=1). Pilih piringan yang masih dijual, lalu **Play for less**. Ikuti bentuk saat melewati garis putih. Tiga puluh dua ketukan berlangsung 16 detik.
2. Pada Afterglow yang belum punya pemain pertama, dengarkan **Piano** untuk versi yang bisa kamu beli dan **Guitar** untuk versi yang bisa kamu teruskan. Tekan **Pass it on** jika berhasil mengungguli bantuan yang ada. Hanya skor tertinggi yang diteruskan. Jika skormu lebih tinggi dan kamu memilih untuk meneruskannya, bagian musik dan peluang mendapat imbalan beralih kepadamu. Jika perlu, pilih piringan lain yang belum dijual.
3. Buka [pemain kedua](http://127.0.0.1:4173/?guest=2&record=1) di tab baru. Pilih piringan yang sama, mainkan, dengarkan hasilnya, lalu beli dengan kredit uji. **My records** menyimpan hasil dan pilihan ekspor. Memindahkan berkas musik tidak memindahkan token.
4. Kembali ke pemain pertama. Notifikasi menampilkan bagian musik, penghematan tambahan dan imbalan. Pilih **Hear your duet** atau buka **My records → Sales you helped**. Imbalan bergantung pada penghematan tambahan yang terjadi dan bisa nol. **Open duet** membuka rekaman saat terjual, sekalipun pemilik sudah mengubah musik atau menjualnya kembali. Simpan salinan HTML selagi penjualan masih ada dalam 64 aktivitas terakhir.

**Contoh yang disertakan** memakai dua profil uji otomatis dengan tempo normal. Penjual membuka di 128 dan membatasi harga terendah di 64. Pemain pertama mencetak 40 poin, mendapat tawaran 88 dan memilih lewat. Harga bersama turun ke 108. Pemain kedua mencetak 32 poin dan membayar 86. Tanpa bantuan ia membayar 96. Penjual menerima 85 dan pemain pertama mendapat 1.

**Jika pemain kedua meraih 48 poin**, tawaran pribadinya menjadi 75 kredit. Ia juga bisa meneruskan skor yang lebih tinggi. Harga untuk pemain berikutnya turun dari 108 menjadi 104, selisih 4 kredit. Toko selalu menghitung potongan bersama dari harga awal 128 dan batas minimum 64.

Di **Record story**, pilih kuitansi untuk melihat bukti atau dengarkan versi yang disimpan saat itu. Daftar aktivitas toko memuat 64 peristiwa terakhir. Riwayat setiap piringan tetap memakai kuitansi selama toko menyimpannya. Riwayat dari versi lama dapat memiliki bagian yang belum tertaut.

### Yang berpindah saat piringan dijual

Di demo pilih bagian kepemilikan. Geser dengan tombol panah atau tekan **Beli → Tarik → Kirim → Setor → Tawarkan → Jual lagi**. Di layar ada tiga saldo token. Jumlahnya selalu satu. Setelah token dikirim ke gitaris, pemilik lama tidak bisa menyetorkannya. Gitaris bisa memasukkannya kembali ke toko dan menawarkannya seharga 120 kredit.

Pilih **Dengar setelah dijual lagi**. Pembelian awal senilai 86 kredit menghasilkan duet. Penjualan kedua senilai 120 kredit mempertahankan kedua bagiannya. Keduanya memakai mint devnet yang sama. Buka [transfer SPL](https://explorer.solana.com/tx/4PZr3AmSdNVHCvpMA2VMUr9GQsTRenKqPC33cAfb8Rw2YRHbaF3WacSmyf9rzo4eEW1hnVegJC2ekwxVFjx7akVy?cluster=devnet) dan [penyelesaian penjualan kedua](https://explorer.solana.com/tx/2e6pHRxTTe92bqivkV9UQovnVLRcvW2jB7PX39tueez5RuyS23zwaKJGb2tSY79pdsLxbmRmYkAEVbD5opeDKHiL?cluster=devnet) di Explorer. Gunakan `npm run inspect -- assets/devnet-ownership.json` untuk memeriksa delapan kuitansi dan membandingkan sidik MIDI. Contoh lokal dengan mint lain tersedia di `assets/ownership.json`.

## Pengaruh satu ketukan

Setelah bermain, pilih **One more beat → Compare**. Dengarkan empat ketukan asli, lalu empat ketukan yang sama dengan satu nada tepat waktu. Pada contoh 40 dan 32 poin, mengubah satu Miss menjadi Perfect akan menurunkan harga dari 86 ke 84,63. Hasil itu hanya pratinjau. Penawaran aslinya tetap 86. **Last** dan **Best** membandingkan hasil di perangkat ini untuk kondisi permainan yang sama.

Ketika merekam demo, satu kali tekanan K meleset 166 milidetik pada ketukan ke-16. Hasilnya menjadi 39 poin dan pembeli membayar 86,25 kredit. Saat direkam ulang, tombol itu masuk 45 milidetik sebelum ketukan dan mendapat nilai penuh. Hasilnya menjadi 40 poin dan pembeli membayar 86 kredit. Kedua sesi menggunakan data pasar, aturan penjual dan urutan tombol yang sama. Masing-masing punya toko dan kunci pemain tersendiri.

Di halaman demo, buka **Telusuri tiap ketukan** lalu **Periksa kedua sesi**. Pemeriksaan berlangsung di perangkat sendiri. Geser penunjuk ke ketukan ke-16 dan bandingkan hasil pemain pertama. Pindah ke pembeli lalu ke ketukan terakhir untuk melihat harga akhir.

Pilih **Dengarkan ketukan**. Klik ketiga di setiap sesi menandai saat nada seharusnya dimainkan. Nada rendah menandai waktu tombol masuk setelah koreksi latensi. Kembali ke **Dari 128 ke 86 kredit** untuk mendengar kedua pemain di Sisi B.

Dalam paket kode, jalankan `npm run compare` untuk memeriksa keenam bukti. Perintah ini juga memutar ulang perubahan keadaan melalui program Solana, memeriksa 316 tanda tangan dan menunjukkan satu-satunya perubahan nilai di antara 64 ketukan.

## Bawa pulang dan balas permainannya

Pilih **Share playable card** untuk menyimpan kartu bergambar, menyalin teks ajakan atau membuka menu berbagi perangkat yang mendukungnya. Di pemutar devnet, tombol ini ada di **Save your mix**. Kartu contoh tersedia sebagai **Beat-the-Ask-Afterglow.png**. PNG asli bisa dibuka di pemutar dan diperiksa tanda tangannya.

Jika aplikasi chat mengecilkan gambar, pilih **My takes → Open code → Read QR image** di arkade dan buka gambar tersebut. QR di paket unduhan atau localhost berisi kode latihan. Di alamat HTTPS publik yang didukung, QR bisa langsung membuka arkade. Latihan tidak memindahkan token atau kredit. Kode piringan buatan pemain menyertakan judul, 32 harga dan syarat harga yang dibagikan.

- Di pemutar, pilih **Market** untuk mendengarkan pasar atau **Pass** untuk mendengar pemain pertama. Beralih dari **If solo** ke **Duet** pada ketukan yang sama. Pembeli akan membayar 96 kredit jika bermain sendiri. Dalam duet, harga sebenarnya 86 kredit. Di **Hear each part**, coba **Buyer** dan **Helper**. Tombol WAV dan MIDI mengikuti bagian yang dipilih. Gunakan **Full mix** untuk mengembalikan semua bagian dalam potongan 16 detik.
- Setelah pembelian dikonfirmasi, pilih **Save sleeve PNG** untuk menyimpan sampul yang dapat diputar. Di **My records**, pilih **Duets you bought** untuk memutar rekaman saat dibeli. Riwayat ini mengikuti 64 aktivitas terakhir, jadi simpan salinannya jika ingin mendengarkannya lagi nanti.
- Selesaikan **Beat 86 cr** dengan sedikitnya satu ketukan yang masuk, lalu pilih **Save challenge PNG**. Kirim PNG asli sebagai berkas. Tangkapan layar dan gambar yang dikompresi ulang bisa kehilangan data permainan. Buka dengan **Open file** di pemutar lain untuk membalas.
- Untuk mencobanya sendiri, buka **record/Afterglow.html** dan masukkan **record/Afterglow-Challenge.png** melalui **Open file**. Contoh latihan ini sengaja melewatkan satu dari setiap empat ketukan. Hasilnya 48 poin dengan harga simulasi 75 kredit. Di bawahnya tetap terlihat transaksi asli senilai 86 kredit.
- Hasil tantangan teman bisa diubah oleh pengirim. Pemutar menghitung ulang nilai dan harga simulasi dari ketukannya. Hanya transaksi asal yang memiliki tanda tangan. Untuk berkas dari orang lain, gunakan pemutar tepercaya dan impor PNG asli. Gunakan **My records** untuk PNG bertanda tangan dari toko. Buka PNG latihan arkade melalui **My takes**.

## Bukti dan batas pengukuran

Perintah `npm run evidence` memeriksa ulang enam duet dengan 384 ketukan yang berbeda, dua riwayat penjualan kembali, serta Daybreak. Pada duet devnet, median waktu dari tanda tangan operator ke konfirmasi rollup sebesar 36,93 ms, persentil ke-95 sebesar 99,16 ms dan waktu terlama 308,78 ms. Waktu ini belum mencakup koneksi pemain atau finalitas Solana. Pilih **Verifikasi di Solana → Inspect slowest** untuk membuka ketukan terlama.

Pada tiga uji lokal, balasan HTTP sengaja diputus setelah transaksi selesai. Toko memeriksa persetujuan yang sama dan hanya ada satu tagihan per pembelian. Jika bukti tidak cocok, pemain bisa memeriksa **My records** sebelum mencoba lagi. [Panduan bukti](EVIDENCE.md) mencatat pengukuran dan perintah uji. Tidak ada data dari pemain manusia dalam angka tersebut.

## Status untuk lomba

Untuk mengulang demo dengan transaksi baru di Linux x86-64, jalankan `npx playwright install chromium` setelah `npm ci`, kemudian `BTA_DUET_FILE=duet.json npm run test:duet`. Dua tab otomatis memainkan satu piringan menggunakan keyboard dan layar sentuh. Pengujian menuntut semua 64 ketukan masuk, jadi jalankan tanpa beban komputasi berat lain. Berkas hasil memuat rekaman dan bukti publik. Perintah ini tidak akan menimpa berkas yang sudah ada. [Petunjuk pengujian](RUNNING.md#rehearse-with-two-validators) menjelaskan perangkat yang diperlukan serta pemeriksaan dengan kunci publik toko.

Program Solana sudah dijalankan di MagicSVM dan diuji dengan dua validator lokal terpisah, termasuk delegasi ke MagicBlock, penyelesaian transaksi, dan pemindahan token SPL. Contoh dapat diperiksa dari paket kode dengan `npm run inspect`. Kredit ini tidak punya nilai uang. Operator toko masih dipercaya untuk waktu input. Pemain dapat mengotomatisasi penekanan tombol.

**Proyek belum dikirim ke lomba.** [Programnya](https://explorer.solana.com/address/5Smyi5zdYYnWKL6aP8NH49vu4jgrKkHSjCVP1gdQMrfP?cluster=devnet) sudah aktif di Solana devnet. Gunakan [transaksi delegasi](https://explorer.solana.com/tx/g3WhM2Q6ivFeaxDkwj7XZWogMig3r4KVqgm2eEidZjGWgGaTj4FByo2gu9cddAYTUznKSeRPDHC3bparxadVLNY?cluster=devnet) sebagai bukti integrasi dan [transaksi penyelesaian](https://explorer.solana.com/tx/XyaboTqzVv4CkaE45B2o1YrZhMBvHEHRQfTeP5j3Zn7nXgn1kquaxhzqSSF1yJhxdaSBWhqMkc1DuiHzyMqpx5J?cluster=devnet) untuk menunjukkan hasil penjualan. Jalankan `npm run devnet:verify` untuk membandingkan bukti dengan data jaringan atau `npm run inspect -- assets/devnet-proof.json` untuk memeriksa rekaman tanpa internet. Keduanya dapat dijalankan tanpa kunci pribadi setelah `npm ci`.

[Formulir resmi](https://build.magicblock.app/?stage=blitz#submit) juga meminta tautan aplikasi, repositori dan pitch/demo yang bisa diakses juri. [Demo](https://beat-the-ask.vercel.app/), [arcade](https://beat-the-ask.vercel.app/arcade.html), dan [kode sumber](https://github.com/astrorehan/beat-the-ask) sudah tersedia untuk umum. Buka [toko multipemain](https://beat-the-ask.astro.ai.id/) di dua peramban. Pilih piringan yang sama. Pemain pertama bisa meneruskan diskon ke pemain kedua. Toko menyimpan transaksi di MagicSVM pada VPS dan memakai kredit uji. Transaksi ini tidak dikirim ke devnet. Hanya SOL uji yang dipakai di devnet. Jangan unggah direktori `.local` atau berkas kunci. [Daftar transaksi](DEVNET.md) · [Panduan teknis](RUNNING.md).

[Alasan pemilihan ide dan perbandingan dengan peserta sebelumnya](RISET.md) · [Materi presentasi berbahasa Inggris](PITCH.md) · [Draf formulir lomba](SUBMISSION.md) · [Cara kerja dan batas kepercayaan](PROTOCOL.md)
