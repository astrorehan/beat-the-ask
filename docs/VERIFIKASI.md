# Beat the Ask · Panduan paket rilis

**Untuk melihat inti permainan dalam beberapa detik**, ekstrak seluruh **Beat-the-Ask.zip**, buka **index.html** di peramban desktop, pilih **ID**, lalu tekan **Dengar 96 → 86 cr**. Dengarkan piano pembeli. Setelah empat detik, gitar pemain pertama masuk. Tekan **Pemain saja** untuk mematikan musik pengiring. Pilih **Jika solo** dan **Harga duet** untuk mematikan dan menyalakan gitar. Permainan pembeli sama, tetapi kontribusi gitaris menghemat 10 kredit. Angka 96 adalah perhitungan jika bermain sendiri. Pembelian yang tercatat senilai 86 kredit.

| Tujuan | Berkas dan langkah |
| --- | --- |
| Mendengar lagu lengkap | Pilih **Lagu lengkap · 2:08**. Di pemutar, tekan **1:36 Duet**. Tombol **Guitar** dan **Grand piano** mengatur bagian yang terdengar dan yang ikut disimpan melalui **Save WAV**. |
| Melihat bukti devnet | Buka **Beat-the-Ask-Devnet.html**. Pilih **Replay · 32 sec** untuk mengikuti kedua pemain. Di demo, tekan **Periksa ketukan** untuk menelusuri K pada ketukan 22, nilai 2/2 dan konfirmasi rollup 308,78 ms. |
| Langsung bermain | Buka **Beat-the-Ask-Arcade.html** di peramban desktop. Pilih piringan, tekan **Play solo** atau **Play duet**, lalu tekan D, F, J, K atau ketuk bentuknya pada garis putih. |
| Bergantian di dua perangkat | Pilih **Share my part**, lalu salin tautan atau kodenya. Tempel di **My takes → Open code**. Jika memakai **Save playable PNG**, buka berkas asli lewat **My takes → Open PNG → Add part**. |
| Melawan pembeli | Buka **Beat-86.html** lalu pilih **Beat 86 cr**. Kedua pemain memulai dari 108 kredit. Harga terendah menang. |
| Mengikuti satu token | Di bagian kepemilikan dalam **index.html**, pilih langkah 1 sampai 6. Buka **Dengar setelah dijual lagi**. Duet aslinya terjual 86 kredit, lalu piringan berpindah dompet dan terjual lagi seharga 120. Ini sesi validator lokal yang terpisah. |
| Menelusuri data pasar | Buka **Beat-the-Ask-Daybreak.html**. Di bagian **Why this key?**, pilih salah satu pembacaan harga untuk melihat peringkat, tombol, dan nadanya. |
| Mencoba demo interaktif | Ekstrak **Beat-the-Ask.zip**, buka **index.html**, lalu pilih **ID**. Dengarkan melodi pasar, permainan pertama, pembeli solo, dan duet. Pilih **Periksa kedua sesi** untuk membandingkan harga pada setiap ketukan. |
| Menjalankan toko | Ekstrak **Beat-the-Ask-source.zip**. Gunakan Node.js 22.18 atau lebih baru. Jalankan `npm ci` dan `npm start`, kemudian buka [toko lokal](http://127.0.0.1:4173/). Tekan **Play for less** untuk mencoba menawar. **Practice solo** dan **Practice duet** membuka latihan tanpa transaksi. |
| Mempresentasikan proyek | Buka **Beat-the-Ask-Pitch-ID.pdf** atau **Beat-the-Ask-Pitch-EN.pdf** untuk ringkasan satu halaman. |

## Penjualan di Solana devnet

Pilih **If solo** lalu **Duet** untuk membandingkan permainan pembeli dengan dan tanpa pemain pertama pada ketukan yang sama. Harga simulasi solo 96 kredit dan harga jual sebenarnya 86 kredit. Pilih **Inspect** untuk melihat tombol, tanda tangan, dan slot MagicBlock pada tiap ketukan. Waktu operator dihitung dari penandatanganan hingga konfirmasi rollup, tanpa waktu finalitas Solana.

[Delegasi ke MagicBlock](https://explorer.solana.com/tx/g3WhM2Q6ivFeaxDkwj7XZWogMig3r4KVqgm2eEidZjGWgGaTj4FByo2gu9cddAYTUznKSeRPDHC3bparxadVLNY?cluster=devnet) dan [penyelesaian penjualan](https://explorer.solana.com/tx/XyaboTqzVv4CkaE45B2o1YrZhMBvHEHRQfTeP5j3Zn7nXgn1kquaxhzqSSF1yJhxdaSBWhqMkc1DuiHzyMqpx5J?cluster=devnet) tercatat di Solana devnet. Dua pemain otomatis menandatangani 64 ketukan. Pembeli membayar 86 kredit uji. Penjual menerima 85 dan pemain pertama menerima 1. Pembeli memegang hak atas satu token SPL yang disimpan oleh program.

Pilih **Dengar setelah dijual lagi** di bagian kepemilikan. [Transfer SPL](https://explorer.solana.com/tx/4PZr3AmSdNVHCvpMA2VMUr9GQsTRenKqPC33cAfb8Rw2YRHbaF3WacSmyf9rzo4eEW1hnVegJC2ekwxVFjx7akVy?cluster=devnet) membawa unit itu ke dompet pemain pertama. Setelah disetor dan ditawarkan lagi, [penjualan kedua](https://explorer.solana.com/tx/2e6pHRxTTe92bqivkV9UQovnVLRcvW2jB7PX39tueez5RuyS23zwaKJGb2tSY79pdsLxbmRmYkAEVbD5opeDKHiL?cluster=devnet) senilai 120 kredit kembali tercatat pada mint yang sama. Dua bagian musik tetap utuh.

Setelah `npm ci`, jalankan `npm run inspect -- assets/devnet-proof.json` dari paket kode untuk memeriksa 158 tanda tangan dan memutar ulang transaksi tanpa internet. Jalankan `npm run devnet:verify` untuk membandingkan hasilnya dengan data publik Solana. Kedua perintah hanya membaca data. Kunci pribadi dan dompet tidak diperlukan.

Pilih **158 signatures checked offline** lalu **Inspect slowest**. Ketukan K ke-22 oleh pemain pertama mendapat 2/2, dengan selisih 15 ms setelah koreksi. Operator mencatat median 36,93 ms, persentil ke-95 sebesar 99,16 ms, dan waktu terlama 308,78 ms untuk 64 konfirmasi rollup. Waktu konfirmasi dan ketepatan bermain adalah dua pengukuran terpisah.

Riwayat devnet mencakup 199 pemeriksaan tanda tangan dan 82 eksekusi ulang transaksi dalam delapan kuitansi. Penelusuran RPC memeriksa finalitas 14 transaksi Solana dan 77 transaksi rollup, termasuk 64 ketukan. Hitungan pemeriksaan tanda tangan dapat mencakup transaksi persiapan yang sama dalam beberapa kuitansi.

Untuk memeriksa kartu contoh, buka **Beat-the-Ask-Afterglow.png** di pemutar. Untuk menantang harga permainan 86 kredit, baca gambar itu di arkade melalui **My takes → Open code → Read QR image**. Tantangan tidak menambah transaksi baru.

## Periksa seluruh bukti tanpa internet

Ekstrak **Beat-the-Ask-source.zip**. Setelah `npm ci`, jalankan ini dari folder kode.

```sh
npm run evidence
npm run inspect -- assets/devnet-ownership.json
npm run inspect -- assets/ownership.json
npm run inspect -- assets/daybreak.json
```

Perintah pertama memeriksa 384 ketukan dari enam duet bertanda tangan. Satu duet direkam di devnet dan lima di validator lokal. Perintah kedua (devnet) dan ketiga (lokal) masing-masing mengikuti satu unit SPL dari pembelian, penarikan, transfer ke pemain pertama, penyetoran, hingga penjualan kembali. Sidik MIDI Sisi B tetap sama. Perintah keempat memeriksa 32 kutipan SOL/USD yang direkam setelah koneksi harga sengaja diputus dan tersambung kembali. Daybreak dicetak di MagicSVM lokal dan belum terjual.

Gangguan jaringan bisa diuji ulang dengan `npm run test:lost-sale` dan `npm run test:feed-break`. Pengujian pertama membutuhkan Chromium dan dua validator lokal di Linux x86-64. Pengujian kedua membaca data harga dari internet. Kuitansi membuktikan hasil transaksi. Untuk mengamati pemutusan sambungan, jalankan skrip pengujiannya. Metode dan batasan pengukuran tercantum di **docs/EVIDENCE.md**.

## Rekaman lokal pembanding

**Beat-86.html** menggunakan rekaman dua profil peramban dalam **duet-verifikasi.json**. Rekaman itu terpisah dari dua sesi yang dibandingkan di demo. Ketiganya menggunakan tamu otomatis, kredit uji dan validator lokal. Pemain pertama meraih 40 poin pada rekaman ini. Pembeli meraih 32 poin, membayar 86 kredit dan mendapat satu piringan. Penjual menerima 85 kredit dan pemain pertama menerima 1 kredit.

Dari folder rilis di Linux, jalankan `sha256sum -c SHA256SUMS`. Jalankan perintah yang sama di dalam setiap folder hasil ekstrak. Untuk memutar ulang transaksi, jalankan ini dari folder kode setelah `npm ci`, dengan berkas rilis di folder induk.

```sh
npm run inspect -- ../Beat-86.html
npm run inspect -- ../duet-verifikasi.json
npm run compare
```

Dua perintah pertama memeriksa 158 tanda tangan, 64 input dan tiga transaksi validator untuk rekaman yang sama. Perintah terakhir memeriksa 316 tanda tangan dari dua sesi lain. Pada ketukan ke-16, perbedaan satu nilai mengubah harga pembeli dari 86,25 menjadi 86 kredit.

PNG arkade berisi latihan tanpa tanda tangan. Untuk membuka PNG pembelian bertanda tangan, gunakan **Open file** di pemutar atau **My records** di toko. Gunakan berkas HTML hanya dari sumber tepercaya. Simpan hasil permainan sebelum menutup tab.

Toko dan latihan berjalan secara lokal. Rekaman devnet terpisah dari rekaman pembanding. Operator mencatat waktu input, sehingga tanda tangan tidak membuktikan bahwa manusia memainkan setiap nada. Lihat **docs/DEVNET.md**, **docs/RUNNING.md** dan **docs/SUBMISSION.md** dalam paket kode.
