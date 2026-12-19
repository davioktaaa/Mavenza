# MAVENZA

MAVENZA adalah aplikasi web untuk mengelola dan mengonversi berkas langsung dari browser. Aplikasi menyediakan beberapa alat dokumen dan gambar, penyimpanan lokal, serta fitur AI Outpainting opsional.

## Fitur

- Konversi dan pengolahan dokumen.
- Alat untuk mengolah gambar, termasuk Studio Foto.
- Riwayat dan Vault yang disimpan di browser.
- Instalasi sebagai Progressive Web App (PWA).
- AI Outpainting melalui fal.ai (memerlukan konfigurasi API).

## Teknologi

- HTML, CSS, dan JavaScript
- Vercel Functions
- `@fal-ai/client`
- PDF.js, pdf-lib, jsPDF, JSZip, dan PptxGenJS melalui CDN

## Menjalankan proyek

Proyek ini dirancang untuk di-deploy ke Vercel.

1. Clone repository.
2. Pasang dependensi:

   ```bash
   npm install
   ```

3. Jalankan Vercel CLI untuk pengembangan lokal:

   ```bash
   npx vercel dev
   ```

Atur root directory ke folder proyek yang berisi `index.html`, `package.json`, dan `api/` jika repository memuat folder pembungkus.

## Konfigurasi AI Outpainting

Fitur AI Outpainting memerlukan environment variable `FAL_KEY`.

1. Buat API key melalui dashboard fal.ai.
2. Tambahkan `FAL_KEY` pada **Vercel → Project Settings → Environment Variables**.
3. Redeploy proyek.

Jangan menyimpan API key di source code atau mengunggah file `.env` ke repository. Tanpa konfigurasi ini, fitur lain tetap dapat digunakan dan mode pemrosesan gambar lokal tetap tersedia.

## Privasi dan batasan

- Sebagian besar pemrosesan dilakukan di browser.
- Vault dan riwayat disimpan di penyimpanan browser pada perangkat pengguna; data tersebut bukan sinkronisasi cloud.
- AI Outpainting mengirim gambar ke fal.ai untuk diproses.
- Endpoint Outpainting menerima gambar PNG, JPEG, atau WebP dengan batas payload gambar 3 MB.
- Pembatasan permintaan saat ini bersifat per-instance dan bukan rate limiter terdistribusi.
- Hasil konversi dapat berbeda dari tata letak dokumen sumber, bergantung pada format dan metode konversi.

## Deployment

Deploy folder proyek ke Vercel dengan framework preset **Other**. Pastikan folder yang dipilih sebagai root berisi `index.html`, `package.json`, `vercel.json`, dan direktori `api/`.

## Catatan

Sebelum digunakan secara luas, uji alur konversi, file berukuran besar, kompatibilitas browser, dan endpoint AI pada deployment Vercel yang sebenarnya.
