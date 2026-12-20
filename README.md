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

## Portrait ke Landscape (AI Outpaint)

Alur: (1) browser membuat `imageCanvas` 16:9 (foto asli di tengah, latar hitam) dan `maskCanvas` (tengah hitam = dikunci, sisi putih = diisi AI, transisi 4–8 px); (2) keduanya dikirim sebagai PNG base64 ke `api/outpaint.js`, yang memanggil Gradio Space inpainting di Hugging Face; (3) hasil AI digambar ke kanvas final, lalu foto asli digambar ulang di tengah dengan `drawImage()` sehingga piksel subjek 100% asli.

Foto dikirim ke server dan layanan Hugging Face. Tidak ada mode mirror/blur; tersedia juga latar putih/hitam tanpa AI.

Environment Variables Vercel: `HF_TOKEN` (wajib). Opsional: `HF_SPACE_URL` (default Space `Fabrice-TIERCELIN/Inpaint`) dan `HF_SPACE_API` (default `inpaint`). Model `diffusers/stable-diffusion-xl-1.0-inpainting-0.1` tidak tersedia di HF Inference API, sehingga dipanggil lewat Space. Batas fungsi Vercel Hobby 60 detik: bila Space antre atau GPU habis, proses bisa gagal dan perlu diulang.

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
