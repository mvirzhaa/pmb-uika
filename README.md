# Pusat Data PMB UIKA (Node.js + PostgreSQL)

## Menjalankan (Docker)
    cp .env.example .env      # ganti semua sandi
    docker compose up -d --build
Halaman depan: http://server:3000 (hanya tombol unduh). Admin: http://server:3000/admin
Tabel dan data 2017-2026 dimuat otomatis saat pertama dijalankan.

## Tanpa Docker
Perlu Node 20+, PostgreSQL, LibreOffice Impress, poppler-utils, font Carlito/Calibri.
    npm ci
    export DATABASE_URL=postgres://user:sandi@localhost:5432/pmb ADMIN_PASSWORD=... SESSION_SECRET=...
    npm start

## Menambah tahun
1. Admin > "Tambah tahun berikutnya".
2. Isi angka tiap fakultas (dan PPG).
3. Isi tanggal data, centang "terbit". Dokumen memuat 10 tahun terbit terakhir.

## Jalur PMB
Setiap jalur S1 berkategori reguler atau beasiswa. Awal: Reguler, Kerjasama = reguler; Beasiswa KIP, Beasiswa Lain = beasiswa.

## Peran
- **Admin** (dari .env): semua fitur, termasuk master data prodi dan jalur, akun operator, dan log.
- **Operator** (dibuat admin): input data, PPG, tambah dan terbitkan tahun. Tanpa akses prodi, jalur, akun, dan log.

## Log perubahan
Menu admin "Log perubahan": login dan setiap perubahan data (nilai lama → baru), dikelompokkan per hari (WIB).
Aplikasi tidak menyediakan ubah/hapus log, dan trigger database menolaknya.
Untuk memperbarui instalasi lama: ganti kode lalu `docker compose up -d --build`. Tabel baru dibuat otomatis, data tetap.

## Laporan harian (tab publik)
Total, grafik garis (harian/mingguan/bulanan), rekap dan rincian per prodi untuk tahun berjalan, termasuk tahun yang belum terbit.
Nama pengguna tidak ditampilkan. PPG tidak termasuk. Data sebelum pencatatan aktif tidak memiliki riwayat harian.

## Sub-folder
Bila alamatnya https://domain/data, isi BASE_PATH=/data di .env.

## Slide prodi baru (slide 26-31)
Tabel dan grafik untuk S1/D4, S2, S3. Prodi baru = pertama punya mahasiswa setelah 2018.
Strata dibaca dari nama prodi: memuat "S2" atau "S3", selain itu S1/D4.

## Catatan
- PPTX dibuat dari template/template.pptx. PDF dikonversi LibreOffice; HTML berisi gambar halaman PDF.
- Fakultas baru memerlukan perubahan template. Prodi baru bisa ditambah dari admin (maks. 12 per fakultas); periksa tata letaknya.
- Pakai HTTPS di server publik dan cadangkan database (pg_dump).
- `npm test` (dengan DATABASE_URL berisi data awal) membandingkan hasil dengan template.
