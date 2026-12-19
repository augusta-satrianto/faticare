# Menghubungkan FatiCare ke Google Sheets

Database FatiCare adalah Google Sheet **Faticare** dengan 8 tab:

| Tab | Isi |
| --- | --- |
| `Pasien` | Akun: id, nama, nomor HP, kata sandi (sudah di-*hash*, tidak bisa dibaca), token sesi |
| `Biodata` | Satu baris per pasien, diperbarui setiap kali biodata disimpan |
| `Mood` | Satu baris setiap kali pasien memilih "Mood hari ini" |
| `Kuis` | Jawaban kuis: Kuis 1 per jawaban, Kuis 2 per tebakan, Kuis 3 skor menjodohkan |
| `Login` | Satu baris setiap kali pasien masuk atau mendaftar |
| `Progres` | Modul yang dibuka dan diselesaikan pasien |
| `Admin` | Akun admin/peneliti (kata sandi sudah di-*hash*) |
| `Pengaturan` | Tanggal mulai intervensi dan pengaturan notifikasi dari halaman admin |

Kalau ada tab yang belum ada, Apps Script akan membuatnya sendiri beserta judul kolomnya.

Website tidak bisa menulis ke Sheet secara langsung. Perantaranya adalah **Google Apps Script**
(`apps-script/Code.gs`) yang dipasang di Sheet tersebut.

## 1. Pasang Apps Script (sekali saja)

1. Buka Google Sheet **Faticare**.
2. Menu **Ekstensi → Apps Script**. Tab baru akan terbuka.
3. Di file `Code.gs`, hapus semua isinya, lalu tempel **seluruh isi** `apps-script/Code.gs` dari proyek ini.
4. Klik ikon **Simpan** (disket).

## 2. Deploy sebagai Web App

1. Klik **Terapkan (Deploy) → Deployment baru (New deployment)**.
2. Klik ikon roda gigi di samping "Pilih jenis", lalu pilih **Aplikasi web (Web app)**.
3. Isi:
   - **Deskripsi**: `FatiCare API`
   - **Jalankan sebagai (Execute as)**: **Saya** (akun Google pemilik Sheet)
   - **Siapa yang memiliki akses (Who has access)**: **Siapa saja (Anyone)**
4. Klik **Terapkan (Deploy)**.
5. Google akan meminta izin: **Otorisasi akses**, lalu pilih akun Anda.
   Kalau muncul "Google belum memverifikasi aplikasi ini", klik **Lanjutan → Buka FatiCare (tidak aman)**.
   Ini wajar, karena skripnya milik Anda sendiri.
6. Salin **URL aplikasi web**. Bentuknya `https://script.google.com/macros/s/XXXX/exec`.

> "Siapa saja" artinya website bisa mengirim data ke skrip. Isi Sheet **tidak** ikut terbuka untuk umum.
> Sheet tetap hanya bisa dibuka oleh orang yang Anda beri akses.

## 3. Tempel URL ke website

Buka `assets/js/config.js`, lalu isi URL tadi:

```js
window.FATICARE_API_URL = 'https://script.google.com/macros/s/XXXX/exec';
```

Cara mengecek: buka URL tersebut di browser. Kalau muncul `{"ok":true,"pesan":"FatiCare API aktif"}`,
berarti skrip sudah berjalan.

## 4. Kalau `Code.gs` diubah

Perubahan baru berlaku setelah deploy ulang:
**Terapkan → Kelola deployment → ikon pensil → Versi: Versi baru → Terapkan**.
URL-nya tetap sama, jadi `config.js` tidak perlu diubah.

## 5. Membuat akun admin

Halaman admin ada di `admin-masuk.html` (misalnya `https://namaweb.pages.dev/admin-masuk.html`).
Akun admin tidak bisa dibuat dari website, supaya pasien tidak bisa mendaftar sebagai admin.

1. Di editor Apps Script, cari baris berikut di bagian atas `Code.gs`:
   ```js
   var ADMIN_USERNAME = 'admin';
   var ADMIN_NAMA = 'Admin FatiCare';
   var ADMIN_SANDI = '';
   ```
2. Isi `ADMIN_SANDI` dengan kata sandi (minimal 8 karakter). Username dan nama boleh diganti.
3. Klik **Simpan**. Di daftar fungsi di toolbar (sebelah tombol **Debug**), pilih **buatAdmin**, lalu klik **Jalankan**.
4. Kalau berhasil, akun muncul di tab `Admin`.
5. **Kosongkan lagi** `ADMIN_SANDI` (`''`), lalu klik **Simpan**, supaya kata sandi tidak tertinggal di kode.

Untuk akun admin kedua, ganti `ADMIN_USERNAME` dan ulangi langkahnya. Kalau username sudah ada,
langkah ini mengganti kata sandinya (berguna kalau admin lupa kata sandi).

Langkah ini tidak perlu deploy ulang. Tapi setelah `Code.gs` versi baru ditempel, deploy ulang tetap wajib (lihat langkah 4).

## Halaman admin

| Halaman | Isi |
| --- | --- |
| `admin.html` | Pemantauan pasien: login hari ini, progres materi, nilai kuis, log aktivitas |
| `admin-pasien.html` | Daftar pasien dengan pencarian dan filter, plus tombol **Unduh Excel** |
| `admin-detail.html` | Detail satu pasien: biodata, riwayat login, progres modul, nilai kuis, mood 7 hari |
| `admin-kuis.html` | Hasil kuis per minggu dan soal yang paling sering salah |
| `admin-jadwal.html` | Tanggal mulai intervensi, jadwal buka modul/kuis, dan pengaturan notifikasi |

- **Minggu intervensi** dihitung dari tanggal mulai di halaman Jadwal. Kalau belum diatur, dipakai tanggal
  pendaftaran pasien pertama. Modul N dibuka hari ke-(7×(N−1)+1), Kuis N dibuka hari ke-7N.
- **Nilai kuis** memakai jawaban terakhir tiap soal. Kuis 1 dari 10 soal, Kuis 2 dari 8 kata, Kuis 3 dari 10 pasangan.
- **Unduh Excel** menghasilkan file `.csv` yang langsung bisa dibuka di Excel.
- **Notifikasi**: halaman Jadwal baru **menyimpan pengaturannya** dan menampilkan daftar notifikasi sesuai jadwal.
  Belum ada pesan yang benar-benar dikirim ke HP pasien (WhatsApp/SMS/push). Fitur itu perlu layanan tambahan.
- Selama `FATICARE_API_URL` kosong, halaman admin menampilkan **data contoh** agar desainnya tetap bisa dilihat.

## Yang disimpan dari website

- **Daftar**: membuat baris di tab `Pasien`. Nama dan nomor HP tidak boleh sama dengan pasien lain.
- **Masuk**: memakai nama lengkap (atau nomor HP) dan kata sandi.
- **Biodata** (halaman HP dan dialog desktop): terisi otomatis dari Sheet, lalu disimpan ke tab `Biodata`.
  Data ini juga muncul di Beranda dan halaman Akun.
- **Mood hari ini** di Beranda: disimpan ke tab `Mood`.
- **Kuis 1, 2, 3**: jawaban dan skor disimpan ke tab `Kuis`.
- **Materi 1–3**: saat dibuka dan saat selesai dicatat ke tab `Progres`.
- **Masuk/Daftar**: setiap login dicatat ke tab `Login`.
- **Keluar dari akun** (halaman Akun): menghapus sesi di perangkat tersebut.

Selama `FATICARE_API_URL` masih kosong, website tetap bisa dibuka seperti prototipe, tetapi data tidak disimpan.

## Catatan keamanan

- Isinya data kesehatan pasien. Bagikan Sheet hanya ke tim peneliti/perawat yang memang perlu.
- Kolom `sandi_hash` dan `salt` jangan diubah. Kalau pasien lupa kata sandi, hapus barisnya di tab `Pasien`
  (dan di tab `Biodata` kalau perlu), lalu minta pasien mendaftar ulang.
- Bagikan link `admin-masuk.html` hanya ke tim. Admin bisa melihat data semua pasien.
- Jangan ubah nama tab atau urutan judul kolom di baris pertama. Kolom baru boleh ditambahkan di sebelah kanan.
