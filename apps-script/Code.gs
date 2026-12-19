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
  Kuis: ['waktu', 'id_pasien', 'nama', 'kuis', 'soal', 'jawaban', 'benar', 'skor']
};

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
      fatigue_pretest: Number(d.fatigue), pernah_dapat_info: bersih(d.pernah_info),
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
