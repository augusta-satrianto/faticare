/**
 * FatiCare — backend Google Sheets (Google Apps Script).
 *
 * Cara pasang: buka Google Sheet "Faticare" → Ekstensi → Apps Script,
 * tempel seluruh isi file ini, lalu Deploy sebagai Web App
 * (Jalankan sebagai: Saya, Akses: Siapa saja). Langkah lengkap ada di
 * apps-script/CARA-DEPLOY.md.
 *
 * Website mengirim POST berisi JSON {aksi, data, token} dengan
 * Content-Type text/plain (agar tidak kena CORS preflight).
 * Balasan selalu JSON: {ok: true, ...} atau {ok: false, pesan: "..."}.
 */

var KOLOM = {
  Pasien: ['id_pasien', 'waktu_daftar', 'nama', 'telepon', 'sandi_hash', 'salt', 'token', 'login_terakhir'],
  Biodata: ['id_pasien', 'diperbarui', 'nama', 'usia', 'pejuang_sejak', 'jenis_kelamin', 'alamat', 'jenis_kanker',
    'stadium', 'siklus_kemoterapi', 'fatigue_pretest', 'pernah_dapat_info', 'sumber_info', 'sumber_lain'],
  Mood: ['waktu', 'id_pasien', 'nama', 'mood'],
  Kuis: ['waktu', 'id_pasien', 'nama', 'kuis', 'soal', 'jawaban', 'benar', 'skor'],
  Login: ['waktu', 'id_pasien', 'nama'],
  Progres: ['waktu', 'id_pasien', 'nama', 'modul', 'status'],
  Admin: ['username', 'nama', 'sandi_hash', 'salt', 'token', 'login_terakhir'],
  Pengaturan: ['kunci', 'nilai']
};

/* ---------- Membuat akun admin/peneliti ----------
 * Ubah 3 baris di bawah, lalu di editor Apps Script pilih fungsi "buatAdmin"
 * dan klik Jalankan. Kalau username sudah ada, kata sandinya diganti.
 * Setelah selesai, kosongkan lagi ADMIN_SANDI agar tidak tersimpan di sini. */
var ADMIN_USERNAME = 'admin';
var ADMIN_NAMA = 'Admin FatiCare';
var ADMIN_SANDI = '';

function buatAdmin() {
  if (String(ADMIN_SANDI).length < 8) throw new Error('Isi ADMIN_SANDI minimal 8 karakter terlebih dahulu.');
  var sh = lembar('Admin'), ada = cari(sh, 'username', ADMIN_USERNAME), salt = Utilities.getUuid();
  var isi = { username: ADMIN_USERNAME, nama: ADMIN_NAMA, sandi_hash: hash(salt, ADMIN_SANDI), salt: salt, token: '' };
  if (ada) ubah(sh, ada._baris, isi); else tambah(sh, isi);
  Logger.log('Akun admin "' + ADMIN_USERNAME + '" siap dipakai.');
}

function doGet() {
  return balas({ ok: true, pesan: 'FatiCare API aktif' });
}

function doPost(e) {
  var lock = LockService.getScriptLock();
  try {
    lock.waitLock(20000);
    var req = JSON.parse((e && e.postData && e.postData.contents) || '{}');
    var aksi = AKSI[req.aksi];
    if (!aksi) return balas({ ok: false, pesan: 'Aksi tidak dikenal.' });
    return balas(aksi(req.data || {}, req.token || ''));
  } catch (err) {
    return balas({ ok: false, pesan: 'Terjadi kesalahan di server: ' + err.message });
  } finally {
    lock.releaseLock();
  }
}

var AKSI = {
  daftar: function (d) {
    var nama = bersih(d.nama), telepon = bersihTelepon(d.telepon), sandi = String(d.sandi || '');
    if (!nama || !telepon || sandi.length < 6) return { ok: false, pesan: 'Nama, nomor HP, dan kata sandi (min. 6 karakter) wajib diisi.' };
    var sh = lembar('Pasien'), baris = semua(sh);
    for (var i = 0; i < baris.length; i++) {
      if (bersihTelepon(baris[i].telepon) === telepon) return { ok: false, pesan: 'Nomor HP ini sudah terdaftar. Silakan masuk.' };
      if (sama(baris[i].nama, nama)) return { ok: false, pesan: 'Nama ini sudah terdaftar. Gunakan nama lengkap yang berbeda atau silakan masuk.' };
    }
    var id = 'P' + Utilities.formatDate(new Date(), 'Asia/Jakarta', 'yyMMddHHmmss') + Math.floor(Math.random() * 90 + 10);
    var salt = Utilities.getUuid(), token = Utilities.getUuid(), kini = new Date();
    tambah(sh, { id_pasien: id, waktu_daftar: kini, nama: nama, telepon: "'" + telepon, sandi_hash: hash(salt, sandi), salt: salt, token: token, login_terakhir: kini });
    tambah(lembar('Login'), { waktu: kini, id_pasien: id, nama: nama });
    return { ok: true, token: token, pasien: { id: id, nama: nama, telepon: telepon } };
  },

  masuk: function (d) {
    var kunci = bersih(d.nama), sandi = String(d.sandi || '');
    if (!kunci || !sandi) return { ok: false, pesan: 'Nama dan kata sandi wajib diisi.' };
    var sh = lembar('Pasien'), baris = semua(sh);
    for (var i = 0; i < baris.length; i++) {
      var p = baris[i];
      var cocok = sama(p.nama, kunci) || (bersihTelepon(kunci) && bersihTelepon(p.telepon) === bersihTelepon(kunci));
      if (cocok && hash(p.salt, sandi) === p.sandi_hash) {
        var token = Utilities.getUuid();
        ubah(sh, p._baris, { token: token, login_terakhir: new Date() });
        tambah(lembar('Login'), { waktu: new Date(), id_pasien: p.id_pasien, nama: p.nama });
        return { ok: true, token: token, pasien: { id: p.id_pasien, nama: p.nama, telepon: String(p.telepon) } };
      }
    }
    return { ok: false, pesan: 'Nama atau kata sandi salah.' };
  },

  ambilBiodata: function (d, token) {
    var p = pasienDariToken(token);
    if (!p) return tokenSalah();
    var b = cari(lembar('Biodata'), 'id_pasien', p.id_pasien);
    return { ok: true, pasien: { id: p.id_pasien, nama: p.nama, telepon: String(p.telepon) }, biodata: b ? tanpaMeta(b) : null };
  },

  simpanBiodata: function (d, token) {
    var p = pasienDariToken(token);
    if (!p) return tokenSalah();
    var isi = {
      id_pasien: p.id_pasien, diperbarui: new Date(), nama: bersih(d.nama) || p.nama, usia: bersih(d.usia),
      pejuang_sejak: bersih(d.sejak), jenis_kelamin: bersih(d.kelamin), alamat: bersih(d.alamat),
      jenis_kanker: bersih(d.kanker), stadium: bersih(d.stadium), siklus_kemoterapi: bersih(d.siklus),
      fatigue_pretest: d.fatigue === '' || d.fatigue == null || isNaN(Number(d.fatigue)) ? '' : Number(d.fatigue), pernah_dapat_info: bersih(d.pernah_info),
      sumber_info: [].concat(d.sumber || []).join(', '), sumber_lain: bersih(d.sumber_lain)
    };
    var sh = lembar('Biodata'), ada = cari(sh, 'id_pasien', p.id_pasien);
    if (ada) ubah(sh, ada._baris, isi); else tambah(sh, isi);
    return { ok: true };
  },

  simpanMood: function (d, token) {
    var p = pasienDariToken(token);
    if (!p) return tokenSalah();
    tambah(lembar('Mood'), { waktu: new Date(), id_pasien: p.id_pasien, nama: p.nama, mood: bersih(d.mood) });
    return { ok: true };
  },

  catatModul: function (d, token) {
    var p = pasienDariToken(token);
    if (!p) return tokenSalah();
    var modul = Number(d.modul), status = d.status === 'selesai' ? 'selesai' : 'dibuka';
    if (!(modul >= 1 && modul <= 3)) return { ok: false, pesan: 'Modul tidak dikenal.' };
    // Catat sekali saja per modul & status
    var sudah = semua(lembar('Progres')).some(function (r) { return r.id_pasien === p.id_pasien && Number(r.modul) === modul && r.status === status; });
    if (!sudah) tambah(lembar('Progres'), { waktu: new Date(), id_pasien: p.id_pasien, nama: p.nama, modul: modul, status: status });
    return { ok: true };
  },

  /* ---------- Admin / peneliti ---------- */
  masukAdmin: function (d) {
    var u = bersih(d.username), sandi = String(d.sandi || '');
    var sh = lembar('Admin'), a = semua(sh).filter(function (r) { return sama(r.username, u); })[0];
    if (!a || !sandi || hash(a.salt, sandi) !== a.sandi_hash) return { ok: false, pesan: 'Username atau kata sandi salah.' };
    var token = 'A-' + Utilities.getUuid();
    ubah(sh, a._baris, { token: token, login_terakhir: new Date() });
    return { ok: true, token: token, admin: { username: a.username, nama: a.nama } };
  },

  adminData: function (d, token) {
    if (!adminDariToken(token)) return tokenSalahAdmin();
    var pasien = semua(lembar('Pasien')).map(function (r) {
      return { id_pasien: r.id_pasien, waktu_daftar: iso(r.waktu_daftar), nama: r.nama, telepon: String(r.telepon), login_terakhir: iso(r.login_terakhir) };
    });
    var ambil = function (nama) { return semua(lembar(nama)).map(tanpaMeta); };
    var pengaturan = {};
    semua(lembar('Pengaturan')).forEach(function (r) { pengaturan[r.kunci] = r.nilai instanceof Date ? iso(r.nilai) : r.nilai; });
    return {
      ok: true, sekarang: iso(new Date()), pasien: pasien, biodata: ambil('Biodata'), mood: ambil('Mood'),
      kuis: ambil('Kuis'), progres: ambil('Progres'), login: ambil('Login'), pengaturan: pengaturan
    };
  },

  simpanPengaturan: function (d, token) {
    if (!adminDariToken(token)) return tokenSalahAdmin();
    var sh = lembar('Pengaturan');
    Object.keys(d || {}).forEach(function (k) {
      var nilai = typeof d[k] === 'boolean' ? (d[k] ? 'ya' : 'tidak') : "'" + bersih(d[k]);
      var ada = cari(sh, 'kunci', k);
      if (ada) ubah(sh, ada._baris, { nilai: nilai }); else tambah(sh, { kunci: k, nilai: nilai });
    });
    return { ok: true };
  },

  simpanKuis: function (d, token) {
    var p = pasienDariToken(token);
    if (!p) return tokenSalah();
    tambah(lembar('Kuis'), {
      waktu: new Date(), id_pasien: p.id_pasien, nama: p.nama, kuis: bersih(d.kuis), soal: bersih(d.soal),
      jawaban: bersih(d.jawaban), benar: d.benar === true ? 'Ya' : d.benar === false ? 'Tidak' : '', skor: d.skor === undefined ? '' : d.skor
    });
    return { ok: true };
  }
};

/* ---------- Bantuan ---------- */

function balas(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}

function lembar(nama) {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sh = ss.getSheetByName(nama) || ss.insertSheet(nama);
  if (sh.getLastRow() === 0) {
    sh.appendRow(KOLOM[nama]);
    sh.setFrozenRows(1);
  }
  return sh;
}

function semua(sh) {
  var nilai = sh.getDataRange().getValues();
  var kepala = nilai.shift();
  return nilai.map(function (r, i) {
    var o = { _baris: i + 2 };
    kepala.forEach(function (k, j) { o[k] = r[j]; });
    return o;
  });
}

function cari(sh, kolom, nilai) {
  var baris = semua(sh);
  for (var i = 0; i < baris.length; i++) if (String(baris[i][kolom]) === String(nilai)) return baris[i];
  return null;
}

function tambah(sh, obj) {
  var kepala = sh.getRange(1, 1, 1, sh.getLastColumn()).getValues()[0];
  sh.appendRow(kepala.map(function (k) { return obj[k] === undefined ? '' : obj[k]; }));
}

function ubah(sh, baris, obj) {
  var kepala = sh.getRange(1, 1, 1, sh.getLastColumn()).getValues()[0];
  var rentang = sh.getRange(baris, 1, 1, kepala.length);
  var lama = rentang.getValues()[0];
  rentang.setValues([kepala.map(function (k, j) { return obj[k] === undefined ? lama[j] : obj[k]; })]);
}

function pasienDariToken(token) {
  if (!token) return null;
  return cari(lembar('Pasien'), 'token', token);
}

function adminDariToken(token) {
  if (!token || String(token).indexOf('A-') !== 0) return null;
  return cari(lembar('Admin'), 'token', token);
}

function tokenSalahAdmin() {
  return { ok: false, perluMasuk: true, pesan: 'Sesi admin sudah berakhir. Silakan masuk lagi.' };
}

function iso(v) { return v instanceof Date ? v.toISOString() : (v === undefined ? '' : v); }

function tokenSalah() {
  return { ok: false, perluMasuk: true, pesan: 'Sesi Anda sudah berakhir. Silakan masuk lagi.' };
}

function tanpaMeta(o) {
  var hasil = {};
  Object.keys(o).forEach(function (k) {
    if (k.charAt(0) === '_') return;
    hasil[k] = o[k] instanceof Date ? o[k].toISOString() : o[k];
  });
  return hasil;
}

function hash(salt, sandi) {
  var b = Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, salt + ':' + sandi, Utilities.Charset.UTF_8);
  return b.map(function (x) { return ('0' + (x & 0xff).toString(16)).slice(-2); }).join('');
}

function bersih(v) { return v === undefined || v === null ? '' : String(v).trim(); }
function bersihTelepon(v) { return bersih(v).replace(/[^0-9]/g, ''); }
function sama(a, b) { return bersih(a).toLowerCase() === bersih(b).toLowerCase(); }
