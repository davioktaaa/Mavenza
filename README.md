# MAVENZA

MAVENZA adalah aplikasi web untuk mengolah dokumen, PDF, gambar, dan video langsung dari browser. Berkas kerja diproses di perangkat pengguna; fitur AI tertentu memakai endpoint serverless di Vercel.

## Menjalankan secara lokal

```bash
npm install
npm run check
npx vercel dev
```

Aplikasi menggunakan fungsi serverless Vercel pada folder `api/`. Untuk menguji endpoint tersebut secara lokal, jalankan melalui Vercel CLI (`vercel dev`), bukan server statis biasa.

## Deploy ke Vercel

1. Impor repository ini ke Vercel.
2. Pilih framework preset **Other**.
3. Tambahkan environment variable yang dibutuhkan:
   - `GEMINI_API_KEY` (opsional, tier gratis Google AI Studio) untuk pemeriksaan koneksi Gemini.
4. Deploy ulang setelah mengubah environment variable.

API key hanya dibaca oleh fungsi server. Jangan menaruh key di `index.html`, file konfigurasi publik, atau commit Git. Fitur non-AI tetap dapat digunakan tanpa kedua key tersebut. Gemini memakai model `gemini-3.5-flash-lite` untuk tes koneksi. Tes koneksi mencoba ulang gangguan sementara; kesalahan key, kuota, atau akses model tetap perlu diperbaiki di akun penyedia.

## Portrait ke Landscape (Smart Extend lokal)

- **Smart Extend lokal:** gratis tanpa batas, API key, atau unggah server. Foto sumber ditempatkan kembali di tengah pada ukuran piksel aslinya, tanpa crop, filter, resize, atau transparansi. Hanya ruang kiri dan kanan yang dibuat dari pantulan pola tepi foto; hasil diekspor sebagai PNG.
- **Batasan penting:** fitur ini adalah pemrosesan gambar lokal, bukan AI generatif. Ia tidak memahami adegan atau menciptakan objek/detail baru secara semantik. Pantulan dapat terlihat sebagai pengulangan/terbalik pada latar kompleks, rambut, teks, atau objek yang menyentuh tepi foto. Fitur ini tidak dapat menciptakan detail baru atau menjamin sambungan semantik sempurna. Tidak ada layanan AI generatif yang dapat dijanjikan gratis tanpa batas.
- Jika foto sumber sudah memiliki rasio landscape 16:9 atau lebih lebar, MAVENZA menyimpannya apa adanya agar tidak memotong atau mengubah foto.
- Mode latar blur/putih/hitam tersedia sebagai alternatif, tetapi foto akan diperkecil agar muat pada kanvas 16:9. Gunakan Smart Extend bila prioritasnya mempertahankan sumber utuh.

## Mengatur tampilan

Buka **Pengaturan → Atur tampilan workspace** untuk:
- Menyusun ulang bagian dasbor dengan tombol naik/turun.
- Menyembunyikan atau menampilkan kembali bagian dasbor.
- Mengatur urutan kartu alat dan menyembunyikan alat yang tidak digunakan.
- Menambahkan bagian dasbor sendiri, lalu mengubah judul dan isinya langsung dari panel atau menghapusnya.
- Menyimpan atau memulihkan susunan bawaan.

Preferensi tampilan disimpan di penyimpanan lokal browser pada perangkat tersebut. Preferensi tidak otomatis berpindah ke perangkat lain.

## Panel pilihan berkas

Setiap kali pengguna memilih berkas pada alat, panel pilihan menampilkan daftar berkas yang akan diproses. Gambar ditampilkan sebagai thumbnail; berkas lain ditampilkan dengan nama dan ukuran. Pengguna dapat membatalkan satu berkas dari daftar atau membatalkan seluruh pilihan sebelum menekan tombol proses.

## Penyimpanan dan privasi

Vault, hasil tersimpan, dan riwayat menggunakan IndexedDB pada browser yang sedang dipakai. Data tidak otomatis tersinkron ke perangkat lain dan dapat terhapus jika data situs dibersihkan. Buat cadangan sebelum menghapus data browser.

## Pemeriksaan

`npm run check` memeriksa JSON konfigurasi dan sintaks JavaScript secara lokal. Pemeriksaan ini bukan pengganti pengujian browser, uji integrasi layanan AI, atau audit keamanan sebelum produksi. Ketersediaan layanan eksternal, kuota, batas penggunaan akun, dan kapasitas Vercel tidak dapat dijamin oleh kode aplikasi; aplikasi menampilkan pesan kesalahan yang lebih jelas dan tidak menyimpan API key di browser.
