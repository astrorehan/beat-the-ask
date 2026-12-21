# Rekam Beat the Ask dalam satu menit

Gunakan satu salinan **Beat-the-Ask.zip** untuk semua pengambilan gambar. Ekstrak ZIP sekali. Buka **Beat-the-Ask/index.html** di Chrome atau Edge. Pilih **EN** agar nama tombol sesuai dengan tabel. Demo ini memakai rekaman transaksi devnet. Semua langkah di bawah bisa berjalan tanpa internet.

## Sebelum mulai

1. Pilih jendela 16:9. Tekan **Ctrl + 0** untuk mengatur skala ke 100%. Tekan **F11** untuk layar penuh.
2. Aktifkan perekaman suara aplikasi. Rekam uji coba delapan detik. Pastikan piano terdengar lebih dulu dan gitar masuk pada detik keempat.
3. Buka kembali **index.html** dari folder yang sama. Mulai dari bagian atas halaman. Tutup notifikasi. Biarkan tombol **Hear 96 → 86 cr** terlihat.

## Urutan layar dan narasi

| Detik | Tindakan | Contoh narasi |
| --- | --- | --- |
| 0–10 | Pilih **Hear 96 → 86 cr**, lalu **Players only**. Beri jeda saat gitar masuk. | “Ini piano pembeli. Dengar gitarnya? Pemain pertama batal membeli, tapi meninggalkan musik dan potongan harga.” |
| 10–20 | Pilih **If solo**, lalu **Duet sale**. Tunjukkan pembagian 85 dan 1. | “Kalau main sendiri, pembeli akan membayar 96 kredit. Dengan gitar tadi, harganya 86. Penjual dapat 85 kredit. Gitaris dapat satu.” |
| 20–34 | Tekan **Esc**. Pilih **MagicBlock devnet** di atas tombol putar. Tunjukkan garis **One beat**. | “Dalam uji devnet ini, dua pemain otomatis menandatangani 64 ketukan. Semua konfirmasi MagicBlock lebih cepat dari satu ketukan, yaitu 500 milidetik. Operator mencatat median sekitar 37 milidetik.” |
| 34–46 | Pilih **Inspect tap**. Tunjukkan **15 ms late** dan **308.78 ms**. Tekan **Play from here**. | “Ini konfirmasi terlama, hampir 309 milidetik. Tombol K hanya terlambat 15 milidetik. Pemain tetap dapat dua poin. Lihat harganya turun.” |
| 46–56 | Tekan **Alt + ←** untuk kembali. Pilih **Follow the token** di atas grafik. Klik **Withdraw → Send → Return → List → Resell**. | “Solana mencatat perpindahan satu token ini ke gitaris. Pembeli lalu membelinya kembali seharga 120 kredit. Duetnya tetap sama.” |
| 56–60 | Tekan **Ctrl + Home**. Arahkan penunjuk ke **Practice · 86 cr**. | “Bisakah kamu menawar lebih rendah dari 86?” |

## Jika ada waktu tambahan

- **Tunjukkan semua ketukan.** Pilih **MagicBlock devnet → View all taps**. Pilih satu batang untuk membuka tanda tangan. **Replay · 32 sec** memutar kedua giliran.
- **Mainkan satu giliran.** Pilih **Practice · 86 cr**. Tekan **D F J K** saat bentuk melintasi garis putih. Latihan ini tidak mengirim transaksi.
- **Jelaskan pengukuran.** Operator mengukur waktu sejak ia menandatangani transaksi hingga menerima konfirmasi rollup. Persentil ke-95 sebesar **99,16 ms**. Angka ini tidak mencakup koneksi pemain atau finalitas Solana. Biaya jaringan untuk 64 transaksi ketukan tersebut berjumlah **0 lamport**. Transaksi dasar Solana memiliki biaya terpisah.
- **Saat membuka toko lokal**, sebut angka **MagicSVM** sebagai waktu eksekusi lokal. Gunakan rekaman devnet untuk menunjukkan waktu konfirmasi MagicBlock Asia.

Untuk mengulang, buka lagi **index.html** dari salinan yang sama. Untuk memulihkan salinan, ekstrak ZIP ke folder baru. Simpan ZIP asli sampai proses penyuntingan selesai.
