// FatiCare Admin / Peneliti (desain Figma Web-13 s.d. Web-17).
// Data diambil dari Google Sheets lewat Apps Script (aksi adminData).
// Selama FATICARE_API_URL kosong, halaman memakai DATA CONTOH agar desain tetap bisa dilihat.
// Wajib dimuat SETELAH assets/js/config.js. Setiap halaman admin punya <body data-halaman="...">.
(function () {
  var URL = (window.FATICARE_API_URL || '').trim();
  var KUNCI = 'faticare_admin';
  var HARI = ['Min', 'Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab'];
  var BULAN = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
  var BULAN_PANJANG = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];
  var MODUL = ['Kenali Tubuh, Pahami Fatigue', 'Kelola Energi, Nikmati Hari', 'Bergerak Perlahan'];
  var KUIS = ['Pilihan ganda', 'Tebak kata', 'Menjodohkan'];
  var JUMLAH_SOAL = [10, 8, 10]; // Kuis 1: 10 soal, Kuis 2: 8 kata, Kuis 3: 10 pasangan
  var NOTIF = [
    ['notif_kuis_akhir', 'Pengingat kuis akhir minggu', 'Ke pasien · hari ke-7, 14, 21 · pukul 08.00', true],
    ['notif_modul_baru', 'Modul baru terbuka', 'Ke pasien · saat modul minggu berikutnya dibuka', true],
    ['notif_mood', 'Pengingat isi mood harian', 'Ke pasien · setiap hari pukul 19.00', true],
    ['notif_tidak_login', 'Pasien tidak login 3 hari', 'Ke admin/peneliti · otomatis', true],
    ['notif_kuis_belum', 'Pengingat kuis belum dikerjakan', 'Ke pasien · 2 hari setelah kuis dibuka', false]
  ];

  // ---------- Sesi ----------
  function sesi() { try { return JSON.parse(localStorage.getItem(KUNCI)) || null; } catch (e) { return null; } }
  function keluar() { localStorage.removeItem(KUNCI); }

  function kirim(aksi, data) {
    var s = sesi();
    var henti = window.AbortController ? new AbortController() : null;
    var batas = setTimeout(function () { if (henti) henti.abort(); }, 45000);
    return fetch(URL, {
      method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify({ aksi: aksi, data: data || {}, token: s && s.token }),
      signal: henti ? henti.signal : undefined
    }).then(function (r) { return r.text(); })
      .then(function (t) {
        try { return JSON.parse(t); } catch (e) {
          console.error('Balasan Apps Script bukan JSON:', t.slice(0, 500));
          throw { pesan: 'Server Apps Script membalas dengan error. Pastikan Code.gs terbaru sudah di-deploy ulang (Versi baru).' };
        }
      }, function (e) {
        console.error('Gagal menghubungi Apps Script:', e);
        throw { pesan: e && e.name === 'AbortError' ? 'Server terlalu lama merespons. Coba lagi beberapa saat lagi.' : 'Tidak bisa terhubung ke server. Periksa koneksi internet Anda.' };
      })
      .finally(function () { clearTimeout(batas); })
      .then(function (res) {
        if (res && res.perluMasuk) { keluar(); location.replace((window.FatiTautan || String)('admin-masuk')); }
        if (!res || !res.ok) throw res || { pesan: 'Terjadi kesalahan.' };
        return res;
      });
  }

  // ---------- Util ----------
  function esc(v) {
    return String(v === undefined || v === null ? '' : v).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function tgl(v) { var d = v instanceof Date ? v : new Date(v); return isNaN(d) ? null : d; }
  function awalHari(d) { var x = new Date(d); x.setHours(0, 0, 0, 0); return x; }
  function selisihHari(a, b) { return Math.round((awalHari(a) - awalHari(b)) / 864e5); }
  function jam(d) { return String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0'); }
  function jamTitik(d) { return String(d.getHours()).padStart(2, '0') + '.' + String(d.getMinutes()).padStart(2, '0'); }
  function tglPendek(d) { return d.getDate() + ' ' + BULAN[d.getMonth()]; }
  function relatif(v, kini) {
    var d = tgl(v); if (!d) return '–';
    var n = selisihHari(kini, d);
    if (n <= 0) return 'Hari ini ' + jam(d);
    if (n === 1) return 'Kemarin ' + jam(d);
    if (n < 7) return n + ' hari lalu';
    return tglPendek(d);
  }
  function relatifLog(v, kini) {
    var d = tgl(v); var n = selisihHari(kini, d);
    if (n <= 0) return 'Hari ini · ' + jam(d);
    if (n === 1) return 'Kemarin · ' + jam(d);
    return tglPendek(d) + ' · ' + jam(d);
  }
  function angka(v, digit) { return Number(v).toFixed(digit || 0).replace('.', ','); }
  function tanpaAwalan(v, awalan) { return String(v || '').replace(new RegExp('^' + awalan + '\\s*', 'i'), ''); }
  function siklusNo(v) { return (String(v || '').match(/(\d+)/) || [])[1] || ''; }
  function usiaNo(v) { return (String(v || '').match(/(\d+)/) || [])[1] || ''; }
  function kategoriFatigue(v) { v = Number(v); return v <= 3 ? 'Ringan' : v <= 6 ? 'Sedang' : 'Berat'; }
  function nomorKuis(nama) { return Number((String(nama).match(/Kuis\s*(\d)/) || [])[1] || 0); }

  // ---------- Olah data mentah (bentuk balasan aksi adminData) ----------
  function olah(raw) {
    var kini = tgl(raw.sekarang) || new Date();
    var bio = {}; (raw.biodata || []).forEach(function (b) { bio[b.id_pasien] = b; });
    var pengaturan = raw.pengaturan || {};
    var awalDaftar = (raw.pasien || []).map(function (p) { return tgl(p.waktu_daftar); }).filter(Boolean).sort(function (a, b) { return a - b; })[0];
    var mulai = tgl(pengaturan.tanggal_mulai) || awalDaftar || kini;
    mulai = awalHari(mulai);
    var hariKe = Math.max(1, selisihHari(kini, mulai) + 1);
    var mingguAktif = Math.min(3, Math.ceil(hariKe / 7));

    function milik(daftar, id) { return (daftar || []).filter(function (r) { return r.id_pasien === id; }); }
    function urutWaktu(a, b) { return tgl(a.waktu) - tgl(b.waktu); }

    var pasien = (raw.pasien || []).map(function (p) {
      var b = bio[p.id_pasien] || {};
      var login = milik(raw.login, p.id_pasien).sort(urutWaktu);
      var loginTerakhir = tgl(p.login_terakhir) || (login.length ? tgl(login[login.length - 1].waktu) : null);
      var progres = milik(raw.progres, p.id_pasien);
      var status = [1, 2, 3].map(function (m) {
        var selesai = progres.filter(function (r) { return Number(r.modul) === m && r.status === 'selesai'; })[0];
        var dibuka = progres.filter(function (r) { return Number(r.modul) === m && r.status === 'dibuka'; })[0];
        return { modul: m, status: selesai ? 'selesai' : dibuka ? 'dibaca' : 'belum', waktu: selesai ? tgl(selesai.waktu) : dibuka ? tgl(dibuka.waktu) : null };
      });
      var jumlahSelesai = status.filter(function (s) { return s.status === 'selesai'; }).length;
      var moodList = milik(raw.mood, p.id_pasien).sort(urutWaktu);
      var kuis = [1, 2, 3].map(function (n) { return nilaiKuis(milik(raw.kuis, p.id_pasien), n, mingguAktif); });
      var tidakLogin = loginTerakhir ? selisihHari(kini, loginTerakhir) : 99;
      return {
        id: p.id_pasien, nama: b.nama || p.nama, telepon: p.telepon, bio: b,
        usia: usiaNo(b.usia), siklus: siklusNo(b.siklus_kemoterapi),
        kanker: tanpaAwalan(b.jenis_kanker, 'Kanker'), kankerLengkap: b.jenis_kanker || '',
        stadium: tanpaAwalan(b.stadium, 'Stadium'), fatigue: b.fatigue_pretest === '' || b.fatigue_pretest == null ? '' : Number(b.fatigue_pretest),
        info: b.pernah_dapat_info ? (b.pernah_dapat_info === 'Iya' && b.sumber_info ? 'Iya · ' + b.sumber_info : b.pernah_dapat_info) : '–',
        login: login, loginTerakhir: loginTerakhir, tidakLogin: tidakLogin,
        modul: status, jumlahSelesai: jumlahSelesai,
        modulSekarang: jumlahSelesai >= 3 ? null : (status.filter(function (s) { return s.status !== 'selesai'; })[0] || {}).modul,
        mood: moodList, moodTerakhir: moodList.length ? moodList[moodList.length - 1].mood : '',
        kuis: kuis
      };
    });

    return { kini: kini, mulai: mulai, hariKe: hariKe, mingguAktif: mingguAktif, pengaturan: pengaturan, pasien: pasien, raw: raw };
  }

  // Nilai satu kuis untuk satu pasien. Jawaban terakhir per soal yang dihitung.
  function nilaiKuis(baris, n, mingguAktif) {
    var rows = baris.filter(function (r) { return nomorKuis(r.kuis) === n; }).sort(function (a, b) { return tgl(a.waktu) - tgl(b.waktu); });
    var terbuka = n <= mingguAktif;
    if (!rows.length) return { n: n, ada: false, terbuka: terbuka };
    var pertama = tgl(rows[0].waktu);
    if (n === 3) {
      var akhir = rows[rows.length - 1];
      var benar = Number(String(akhir.skor).split('/')[0]) || 0;
      return { n: n, ada: true, terbuka: true, benar: benar, nilai: Math.round(benar / JUMLAH_SOAL[2] * 100), waktu: pertama, salah: [] };
    }
    var perSoal = {};
    rows.forEach(function (r) { perSoal[r.soal] = r; });
    var soal = Object.keys(perSoal);
    var benarN = soal.filter(function (k) { return perSoal[k].benar === 'Ya'; }).length;
    var salah = soal.filter(function (k) { return perSoal[k].benar !== 'Ya'; }).map(function (k) { return (k.match(/Soal\s*(\d+)/) || [])[1] || '?'; });
    return { n: n, ada: true, terbuka: true, benar: benarN, nilai: Math.min(100, Math.round(benarN / JUMLAH_SOAL[n - 1] * 100)), waktu: pertama, salah: salah, perSoal: perSoal };
  }

  // ---------- Data contoh (sesuai desain Figma) ----------
  function dataContoh() {
    var kini = new Date();
    function lalu(hari, j, m) { var d = new Date(kini); d.setDate(d.getDate() - hari); d.setHours(j, m, 0, 0); return d.toISOString(); }
    var mulai = new Date(kini); mulai.setDate(mulai.getDate() - 8);
    var P = [
      ['P1', 'Sari Wulandari', '52 tahun', 'Perempuan', 'Kanker payudara', 'Stadium II', 'Siklus ke-3', 6, 'Iya', 'Tenaga kesehatan', lalu(0, 9, 41), 2, 'Cukup baik', [8, 0], 2024],
      ['P2', 'Budi Santoso', '58 tahun', 'Laki-laki', 'Kanker kolorektal', 'Stadium III', 'Siklus ke-2', 7, 'Iya', 'Sosial media', lalu(0, 9, 58), 3, 'Sangat baik', [9, 7.5], 2023],
      ['P3', 'Rina Astuti', '47 tahun', 'Perempuan', 'Kanker limfoma', 'Stadium II', 'Siklus ke-4', 5, 'Tidak', '', lalu(0, 8, 12), 2, 'Biasa saja', [7, 8], 2025],
      ['P4', 'Dewi Lestari', '44 tahun', 'Perempuan', 'Kanker payudara', 'Stadium I', 'Siklus ke-1', 8, 'Iya', 'Keluarga', lalu(1, 19, 20), 1, 'Kurang baik', [6, 0], 2026],
      ['P5', 'Agus Prasetyo', '61 tahun', 'Laki-laki', 'Kanker nasofaring', 'Stadium III', 'Siklus ke-3', 7, 'Tidak', '', lalu(3, 7, 10), 0, '', [null, 0], 2022]
    ];
    var raw = { sekarang: kini.toISOString(), pasien: [], biodata: [], mood: [], kuis: [], progres: [], login: [], pengaturan: { tanggal_mulai: awalHari(mulai).toISOString() } };
    var salahK1 = { P1: [5, 9], P2: [5], P3: [2, 5, 9], P4: [3, 5, 8, 9], P5: [] };
    var moodHarian = ['Biasa saja', 'Kurang baik', 'Biasa saja', 'Cukup baik', 'Cukup baik', 'Sangat baik', 'Cukup baik'];
    P.forEach(function (p, i) {
      raw.pasien.push({ id_pasien: p[0], nama: p[1], telepon: '08123456789' + i, waktu_daftar: lalu(9, 8, 0), login_terakhir: p[10] });
      raw.biodata.push({ id_pasien: p[0], nama: p[1], usia: p[2], jenis_kelamin: p[3], jenis_kanker: p[4], stadium: p[5], siklus_kemoterapi: p[6], fatigue_pretest: p[7], pernah_dapat_info: p[8], sumber_info: p[9], pejuang_sejak: p[14], alamat: i === 0 ? 'Jl. Melati No. 12, Sleman, Yogyakarta' : 'Yogyakarta' });
      [[1, 20, 30], [6, 8, 15], [7, 19, 2]].forEach(function (l) { raw.login.push({ waktu: lalu(l[0] + i % 2, l[1], l[2]), id_pasien: p[0], nama: p[1] }); });
      raw.login.push({ waktu: p[10], id_pasien: p[0], nama: p[1] });
      for (var m = 1; m <= 3; m++) {
        if (m <= p[11]) raw.progres.push({ waktu: lalu(9 - m * 3, 10, 12), id_pasien: p[0], nama: p[1], modul: m, status: 'selesai' });
        if (m <= p[11] + 1) raw.progres.push({ waktu: lalu(9 - m * 3, 9, 30), id_pasien: p[0], nama: p[1], modul: m, status: 'dibuka' });
      }
      if (p[12]) moodHarian.forEach(function (md, h) { raw.mood.push({ waktu: lalu(6 - h, 19, 0), id_pasien: p[0], nama: p[1], mood: h === 6 ? p[12] : md }); });
      if (p[13][0] !== null) {
        for (var s = 1; s <= 10; s++) raw.kuis.push({ waktu: lalu(7 - (i > 2 ? 1 : 0), 10, 15), id_pasien: p[0], nama: p[1], kuis: 'Kuis 1 · Pilihan ganda', soal: 'Soal ' + s + ' · ' + ['Pengertian fatigue', 'Membagi pekerjaan', 'Menghemat energi', 'Jalan kaki', 'Menjaga kualitas tidur', 'Makan bergizi', 'Minum air', 'Berbagi cerita', 'Manfaat relaksasi napas', 'Istirahat'][s - 1], jawaban: 'A', benar: salahK1[p[0]].indexOf(s) > -1 ? 'Tidak' : 'Ya' });
      }
      if (p[13][1]) {
        var benar2 = Math.round(p[13][1] * 8 / 10);
        for (var t = 1; t <= 8; t++) raw.kuis.push({ waktu: lalu(0, 9, 40), id_pasien: p[0], nama: p[1], kuis: 'Kuis 2 · Tebak kata', soal: 'Soal ' + t, jawaban: 'FATIGUE', benar: t <= benar2 ? 'Ya' : 'Tidak' });
      }
    });
    raw.pengaturan.notif_kuis_belum = 'tidak';
    return raw;
  }

  // ---------- Ekspor CSV (dibuka di Excel) ----------
  function unduhCsv(namaFile, kepala, baris) {
    var sel = function (v) { v = v === undefined || v === null ? '' : String(v); return /[";\n]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v; };
    var isi = 'sep=;\n' + [kepala].concat(baris).map(function (r) { return r.map(sel).join(';'); }).join('\n');
    var blob = new Blob(['\ufeff' + isi], { type: 'text/csv;charset=utf-8' });
    var a = document.createElement('a');
    a.href = URL_OBJ.createObjectURL(blob);
    a.download = namaFile;
    document.body.appendChild(a); a.click(); a.remove();
  }
  var URL_OBJ = window.URL || window.webkitURL;

  // ---------- Kerangka halaman (sidebar) ----------
  var IKON = {
    pantau: '<path d="M18.3 10H15l-2.5 7.5-5-15L5 10H1.7"/>',
    pasien: '<circle cx="7.5" cy="6.7" r="3.3"/><path d="M1.7 17.5v-1.7a3.3 3.3 0 0 1 3.3-3.3h5a3.3 3.3 0 0 1 3.3 3.3v1.7M13.3 3.4a3.3 3.3 0 0 1 0 6.5M18.3 17.5v-1.7a3.3 3.3 0 0 0-2.5-3.2"/>',
    kuis: '<path d="M5 7.5H3.8a2 2 0 0 1 0-4H5M15 7.5h1.3a2 2 0 0 0 0-4H15M3.3 18.3h13.4M8.3 12.2v1.9c0 .5-.4.9-.8 1.1-1 .4-1.7 1.7-1.7 3.1M11.7 12.2v1.9c0 .5.4.9.8 1.1 1 .4 1.7 1.7 1.7 3.1M15 1.7H5v5.8a5 5 0 0 0 10 0Z"/>',
    jadwal: '<rect x="2.5" y="3.3" width="15" height="14.2" rx="2"/><path d="M13.3 1.7v3.3M6.7 1.7v3.3M2.5 8.3h15M10 11.7v2.5"/>',
    unduh: '<path d="M14 10v2.7A1.3 1.3 0 0 1 12.7 14H3.3A1.3 1.3 0 0 1 2 12.7V10M4.7 6.7 8 10l3.3-3.3M8 10V2"/>',
    keluar: '<path d="M7.5 17.5H4.2a1.7 1.7 0 0 1-1.7-1.7V4.2a1.7 1.7 0 0 1 1.7-1.7h3.3M13.3 14.2 17.5 10l-4.2-4.2M17.5 10h-10"/>'
  };
  function ikon(nama, ukuran, warna) {
    var u = ukuran || 20;
    return '<svg width="' + u + '" height="' + u + '" viewBox="0 0 20 20" fill="none" stroke="' + (warna || 'currentColor') + '" stroke-width="1.67" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + IKON[nama] + '</svg>';
  }
  function ikonUnduh() {
    return '<svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + IKON.unduh + '</svg>';
  }

  function sidebar(aktif) {
    var menu = [['pantau', 'admin', 'Pemantauan pasien'], ['pasien', 'admin-pasien', 'Daftar pasien'], ['kuis', 'admin-kuis', 'Hasil kuis mingguan'], ['jadwal', 'admin-jadwal', 'Jadwal & notifikasi']];
    var nama = (sesi() && sesi().admin && sesi().admin.nama) || (URL ? '' : 'Mode contoh');
    var link = function (m, kecil) {
      var on = m[0] === aktif;
      return '<a href="' + m[1] + '"' + (on ? ' aria-current="page"' : '') + ' class="' + (kecil ? 'shrink-0 ' : 'w-full ') + 'flex items-center gap-3 px-3.5 py-3 rounded-xl text-sm whitespace-nowrap transition ' +
        (on ? 'bg-teal-soft text-teal-dark font-bold' : 'text-ink-2 font-semibold hover:bg-cream') + '">' + ikon(m[0]) + '<span>' + m[2] + '</span></a>';
    };
    var logo = '<a href="admin" class="flex items-center gap-2 pl-2 pb-6"><img src="assets/img/web/pita-kanker-sidebar.svg" alt="" width="30" height="42" /><span class="text-lg font-extrabold">FatiCare Admin</span></a>';
    var keluarBtn = '<a href="admin-masuk" data-admin-keluar class="flex items-center gap-3 px-3.5 py-3 rounded-xl text-sm font-semibold text-ink-2 hover:bg-cream transition">' + ikon('keluar') + '<span>Keluar</span></a>';
    return '<nav class="hidden lg:flex web-sidebar shrink-0 w-[240px] bg-white flex-col gap-1.5 px-4 pt-6 pb-6" aria-label="Menu admin">' + logo +
      menu.map(function (m) { return link(m); }).join('') +
      '<div class="mt-auto flex flex-col gap-1">' + (nama ? '<p class="px-3.5 text-xs text-ink-2">' + esc(nama) + '</p>' : '') + keluarBtn + '</div></nav>' +
      // Menu ringkas untuk layar kecil
      '<div class="lg:hidden sticky top-0 z-20 bg-white border-b border-line"><div class="flex items-center justify-between px-4 pt-3"><a href="admin" class="flex items-center gap-2"><img src="assets/img/web/pita-kanker-sidebar.svg" alt="" width="20" height="28" /><span class="font-extrabold">FatiCare Admin</span></a>' +
      '<a href="admin-masuk" data-admin-keluar class="text-sm font-bold text-red">Keluar</a></div>' +
      '<nav class="flex gap-1 overflow-x-auto px-3 py-2" aria-label="Menu admin">' + menu.map(function (m) { return link(m, true); }).join('') + '</nav></div>';
  }

  function kerangka(aktif, judul, sub) {
    var wadah = document.querySelector('[data-admin-app]');
    wadah.innerHTML =
      '<div class="web-skala min-h-dvh flex flex-col lg:flex-row items-stretch bg-latar">' + sidebar(aktif) +
      '<main class="relative flex-1 min-w-0 flex flex-col gap-6 px-5 lg:px-10 pt-7 lg:pt-9 pb-10">' +
      '<div class="absolute inset-x-0 top-0 h-[158px] bg-teal rounded-b-[32px]" aria-hidden="true"></div>' +
      '<div class="relative flex flex-col gap-1.5 text-white"><h1 class="text-[28px] lg:text-[34px] font-extrabold leading-tight" data-judul>' + esc(judul) + '</h1>' +
      '<p class="text-base lg:text-[17px]" data-sub>' + esc(sub || '') + '</p></div>' +
      '<div class="relative flex flex-col gap-6" data-isi><div class="bg-white rounded-[22px] p-6 text-ink-2">Memuat data…</div></div>' +
      '</main></div>';
    wadah.querySelectorAll('[data-admin-keluar]').forEach(function (a) { a.addEventListener('click', keluar); });
    return wadah.querySelector('[data-isi]');
  }

  function bannerContoh() {
    return URL ? '' : '<div class="bg-lavender-soft border border-lavender rounded-2xl px-4 py-3 text-sm"><b>Mode contoh.</b> Database Google Sheets belum dihubungkan (isi <code>FATICARE_API_URL</code> di assets/js/config.js), jadi halaman ini menampilkan data contoh.</div>';
  }

  // ---------- Komponen ----------
  function kartuStat(warna, label, nilai, ket) {
    return '<div class="' + warna + ' rounded-[20px] px-5 py-[18px] flex flex-col gap-1.5"><p class="text-[13px] font-semibold">' + label + '</p>' +
      '<p class="text-[30px] font-extrabold leading-tight">' + nilai + '</p><p class="text-xs text-ink-2">' + ket + '</p></div>';
  }
  function kartu(isi, kelas) { return '<section class="min-w-0 bg-white rounded-[22px] px-5 py-[18px] ' + (kelas || '') + '">' + isi + '</section>'; }
  function tombolUnduh(attr, teks, putih) {
    return '<button type="button" ' + attr + ' class="shrink-0 h-9 px-4 rounded-xl flex items-center gap-2 text-[13px] font-bold transition ' +
      (putih ? 'bg-white border border-line text-teal-dark hover:bg-teal-soft' : 'bg-teal text-white hover:brightness-95') + '">' + ikonUnduh() + (teks || 'Unduh Excel') + '</button>';
  }
  function tabel(kolom, baris, kosong, lebar) {
    var kepala = '<tr>' + kolom.map(function (k) { return '<th scope="col" class="px-3 py-3 text-left text-xs font-semibold text-ink-2 whitespace-nowrap first:rounded-l-xl last:rounded-r-xl ' + (k.w || '') + '">' + k.t + '</th>'; }).join('') + '</tr>';
    var isi = baris.length ? baris.map(function (r) {
      return '<tr>' + r.map(function (c, i) { return '<td class="px-3 py-3 text-sm align-top ' + (kolom[i].c || '') + '">' + c + '</td>'; }).join('') + '</tr>';
    }).join('') : '<tr><td colspan="' + kolom.length + '" class="px-3 py-6 text-sm text-ink-2 text-center">' + (kosong || 'Belum ada data.') + '</td></tr>';
    return '<div class="overflow-x-auto"><table class="w-full ' + (lebar || 'min-w-[900px]') + ' border-separate border-spacing-0"><thead class="bg-paper">' + kepala + '</thead><tbody>' + isi + '</tbody></table></div>';
  }
  function linkDetail(id) { return '<a href="admin-detail?id=' + encodeURIComponent(id) + '" class="text-red hover:underline whitespace-nowrap">Detail →</a>'; }
  function teksKuis(k) {
    if (k.ada) return String(k.nilai);
    if (!k.terbuka) return '<span class="text-abu">Terkunci</span>';
    return '<span class="text-red">Belum</span>';
  }
  function teksProgres(p) { return p.jumlahSelesai + '/3 · ' + (p.modulSekarang ? 'Modul ' + p.modulSekarang : 'Selesai'); }

  // ---------- Halaman ----------
  var HALAMAN = {};

  HALAMAN.pantau = function (d, isi) {
    var total = d.pasien.length;
    var loginHariIni = d.pasien.filter(function (p) { return p.loginTerakhir && selisihHari(d.kini, p.loginTerakhir) === 0; }).length;
    var rataProgres = total ? d.pasien.reduce(function (a, p) { return a + p.jumlahSelesai; }, 0) / total : 0;
    var m = d.mingguAktif;
    var kerjaMinggu = d.pasien.filter(function (p) { return p.kuis[m - 1].ada; }).length;
    var k1 = d.pasien.filter(function (p) { return p.kuis[0].ada; });
    var rataK1 = k1.length ? Math.round(k1.reduce(function (a, p) { return a + p.kuis[0].nilai; }, 0) / k1.length) : 0;
    document.querySelector('[data-sub]').textContent = 'Intervensi 3 minggu · ' + total + ' pasien terdaftar · data login, progres modul, mood, dan kuis tercatat otomatis';

    var baris = d.pasien.map(function (p) {
      return ['<span class="font-semibold">' + esc(p.nama) + (p.siklus ? ' · siklus ' + esc(p.siklus) : '') + '</span>',
        '<span class="' + (p.tidakLogin >= 3 ? 'text-red' : '') + '">' + esc(relatif(p.loginTerakhir, d.kini)) + '</span>',
        esc(teksProgres(p)), esc(p.moodTerakhir || '–'), esc(p.fatigue === '' ? '–' : p.fatigue),
        teksKuis(p.kuis[0]), teksKuis(p.kuis[1]), teksKuis(p.kuis[2]), linkDetail(p.id)];
    });

    // Log aktivitas: login, materi selesai, kuis dikerjakan
    var log = [];
    (d.raw.login || []).forEach(function (r) { log.push({ w: tgl(r.waktu), t: esc(r.nama) + ' login' }); });
    (d.raw.progres || []).forEach(function (r) { if (r.status === 'selesai') log.push({ w: tgl(r.waktu), t: esc(r.nama) + ' menyelesaikan Modul ' + r.modul + ' · ' + MODUL[r.modul - 1] }); });
    d.pasien.forEach(function (p) { p.kuis.forEach(function (k) { if (k.ada) log.push({ w: k.waktu, t: esc(p.nama) + ' mengerjakan Kuis Minggu ' + k.n + ' · nilai ' + k.nilai + '/100' }); }); });
    log = log.filter(function (l) { return l.w; }).sort(function (a, b) { return b.w - a.w; }).slice(0, 8);

    isi.innerHTML = bannerContoh() +
      '<div class="grid grid-cols-2 xl:grid-cols-4 gap-4">' +
      kartuStat('bg-teal-soft', 'Login hari ini', loginHariIni + ' / ' + total, 'pasien') +
      kartuStat('bg-lavender-soft', 'Rata-rata progres materi', angka(rataProgres, 1) + ' / 3', 'modul selesai') +
      kartuStat('bg-red-soft', 'Kuis Minggu ' + m + ' dikerjakan', kerjaMinggu + ' / ' + total, 'pasien') +
      kartuStat('bg-[#feeee8]', 'Rata-rata nilai Kuis 1', (k1.length ? rataK1 : '–') + ' / 100', k1.length + ' pasien') + '</div>' +
      kartu('<div class="flex items-center justify-between gap-4 pb-2"><h2 class="text-lg font-extrabold">Ringkasan pasien</h2>' + tombolUnduh('data-unduh') + '</div>' +
        tabel([{ t: 'Pasien', w: 'w-[210px]' }, { t: 'Login terakhir' }, { t: 'Progres materi' }, { t: 'Mood' }, { t: 'Fatigue pretest' }, { t: 'Kuis 1' }, { t: 'Kuis 2' }, { t: 'Kuis 3' }, { t: '', c: 'text-right' }], baris, 'Belum ada pasien yang mendaftar.')) +
      kartu('<h2 class="text-lg font-extrabold pb-2.5">Log aktivitas terbaru</h2>' +
        (log.length ? '<ul class="flex flex-col gap-2.5">' + log.map(function (l) {
          var lbl = selisihHari(d.kini, l.w) === 0 ? jam(l.w) : tglPendek(l.w) + ' ' + jam(l.w);
          return '<li class="flex gap-4 text-sm"><span class="shrink-0 min-w-[42px] font-bold text-teal-dark">' + lbl + '</span><span>' + l.t + '</span></li>';
        }).join('') + '</ul>' : '<p class="text-sm text-ink-2">Belum ada aktivitas.</p>'));

    isi.querySelector('[data-unduh]').addEventListener('click', function () {
      unduhCsv('faticare-pemantauan-pasien.csv', ['Pasien', 'Siklus', 'Login terakhir', 'Modul selesai', 'Modul sekarang', 'Mood terakhir', 'Fatigue pretest', 'Kuis 1', 'Kuis 2', 'Kuis 3'],
        d.pasien.map(function (p) {
          var k = function (x) { return x.ada ? x.nilai : x.terbuka ? 'Belum' : 'Terkunci'; };
          return [p.nama, p.siklus, p.loginTerakhir ? p.loginTerakhir.toLocaleString('id-ID') : '', p.jumlahSelesai, p.modulSekarang || 'Selesai', p.moodTerakhir, p.fatigue, k(p.kuis[0]), k(p.kuis[1]), k(p.kuis[2])];
        }));
    });
  };

  HALAMAN.pasien = function (d, isi) {
    var jenis = []; d.pasien.forEach(function (p) { if (p.kankerLengkap && jenis.indexOf(p.kankerLengkap) < 0) jenis.push(p.kankerLengkap); });
    var pilih = function (attr, label, opsi) {
      return '<label class="relative shrink-0"><span class="sr-only">' + label + '</span><select ' + attr + ' class="appearance-none h-[43px] pl-4 pr-10 rounded-[14px] bg-white text-[15px] font-semibold outline-none border border-white focus:border-teal">' +
        '<option value="">' + label + '</option>' + opsi.map(function (o) { return '<option value="' + esc(o[0]) + '">' + esc(o[1]) + '</option>'; }).join('') + '</select>' +
        '<img src="assets/img/web/biodata-icon-chev.svg" alt="" width="16" height="16" class="pointer-events-none absolute right-3.5 top-1/2 -translate-y-1/2" /></label>';
    };
    isi.innerHTML = bannerContoh() +
      '<div class="flex flex-wrap gap-3"><label class="flex-1 min-w-[240px] h-[43px] bg-white rounded-[14px] flex items-center gap-2.5 px-[18px]">' +
      '<img src="assets/img/web/icon-search.svg" alt="" width="18" height="18" /><span class="sr-only">Cari nama pasien</span><input type="search" data-cari placeholder="Cari nama pasien…" class="flex-1 min-w-0 bg-transparent text-[15px] outline-none placeholder:text-abu" /></label>' +
      pilih('data-f-status', 'Semua status', [['aktif', 'Aktif'], ['tidak', 'Tidak login ≥ 3 hari']]) +
      pilih('data-f-kanker', 'Semua jenis kanker', jenis.map(function (j) { return [j, j]; })) + '</div>' +
      kartu('<div class="flex items-center justify-between gap-4 pb-2"><h2 class="text-lg font-extrabold" data-jumlah></h2>' + tombolUnduh('data-unduh') + '</div><div data-tabel></div><p class="pt-3 text-[13px] text-ink-2" data-ket></p>');

    var cari = isi.querySelector('[data-cari]'), fs = isi.querySelector('[data-f-status]'), fk = isi.querySelector('[data-f-kanker]');
    function saring() {
      var q = cari.value.trim().toLowerCase();
      return d.pasien.filter(function (p) {
        return (!q || p.nama.toLowerCase().indexOf(q) > -1) &&
          (!fs.value || (fs.value === 'aktif' ? p.tidakLogin < 3 : p.tidakLogin >= 3)) &&
          (!fk.value || p.kankerLengkap === fk.value);
      });
    }
    function render() {
      var daftar = saring();
      isi.querySelector('[data-jumlah]').textContent = d.pasien.length + ' pasien terdaftar';
      isi.querySelector('[data-tabel]').innerHTML = tabel(
        [{ t: 'Pasien' }, { t: 'Usia' }, { t: 'Jenis kanker' }, { t: 'Stadium' }, { t: 'Siklus' }, { t: 'Fatigue pretest' }, { t: 'Info manajemen kelelahan' }, { t: 'Minggu' }, { t: 'Status' }, { t: '', c: 'text-right' }],
        daftar.map(function (p) {
          return ['<span class="font-semibold">' + esc(p.nama) + '</span>', esc(p.usia || '–'), esc(p.kanker || '–'), esc(p.stadium || '–'), esc(p.siklus || '–'), esc(p.fatigue === '' ? '–' : p.fatigue), esc(p.info),
            'Minggu ' + d.mingguAktif, p.tidakLogin >= 3 ? '<span class="text-red whitespace-nowrap">Tidak login ' + (p.tidakLogin >= 99 ? 'sama sekali' : p.tidakLogin + ' hari') + '</span>' : '<span class="text-teal-dark">Aktif</span>', linkDetail(p.id)];
        }), d.pasien.length ? 'Tidak ada pasien yang cocok dengan pencarian.' : 'Belum ada pasien yang mendaftar.');
      isi.querySelector('[data-ket]').textContent = 'Menampilkan ' + daftar.length + ' dari ' + d.pasien.length + ' pasien';
    }
    [cari, fs, fk].forEach(function (el) { el.addEventListener('input', render); });
    render();
    isi.querySelector('[data-unduh]').addEventListener('click', function () {
      unduhCsv('faticare-daftar-pasien.csv', ['ID', 'Nama', 'Nomor HP', 'Usia', 'Jenis kelamin', 'Alamat', 'Pejuang sejak', 'Jenis kanker', 'Stadium', 'Siklus kemoterapi', 'Fatigue pretest', 'Pernah dapat info', 'Sumber info', 'Sumber lain', 'Status'],
        saring().map(function (p) {
          var b = p.bio;
          return [p.id, p.nama, p.telepon, b.usia, b.jenis_kelamin, b.alamat, b.pejuang_sejak, b.jenis_kanker, b.stadium, b.siklus_kemoterapi, b.fatigue_pretest, b.pernah_dapat_info, b.sumber_info, b.sumber_lain, p.tidakLogin >= 3 ? 'Tidak login ' + p.tidakLogin + ' hari' : 'Aktif'];
        }));
    });
  };

  HALAMAN.detail = function (d, isi) {
    var id = new URLSearchParams(location.search).get('id');
    var p = d.pasien.filter(function (x) { return x.id === id; })[0];
    if (!p) { isi.innerHTML = kartu('<p class="text-ink-2">Pasien tidak ditemukan. <a href="admin-pasien" class="text-red font-bold">Kembali ke daftar pasien</a></p>'); return; }
    document.title = p.nama + ' · FatiCare Admin';
    document.querySelector('[data-judul]').textContent = p.nama;
    document.querySelector('[data-sub]').textContent = 'Pasien' + (p.usia ? ' · ' + p.usia + ' tahun' : '') + ' · Minggu ' + d.mingguAktif + ' intervensi (hari ke-' + Math.min(d.hariKe, 21) + ' dari 21)';
    var b = p.bio;
    var baris = function (k, v) { return '<div class="flex justify-between gap-6 text-sm"><dt class="text-ink-2">' + k + '</dt><dd class="font-semibold text-right">' + esc(v === undefined || v === '' ? '–' : v) + '</dd></div>'; };
    var fatigue = b.fatigue_pretest == null || b.fatigue_pretest === '' ? '' : b.fatigue_pretest + ' · ' + kategoriFatigue(b.fatigue_pretest);
    var login = p.login.slice().reverse().slice(0, 6);
    var gaya = { selesai: ['Selesai', 'bg-teal-soft text-teal-dark', 'bg-teal-soft text-teal-dark'], dibaca: ['Sedang dibaca', 'bg-[#feeee8] text-orange-dark', 'bg-[#feeee8] text-orange-dark'], belum: ['Belum dibuka', 'bg-cream text-ink-2', 'bg-cream text-ink-2'] };
    var warnaKuis = function (k) { return k.ada ? 'bg-teal-soft' : k.terbuka ? 'bg-lavender-soft' : 'bg-cream'; };
    var moodWarna = function (m) { return /buruk|kurang/i.test(m) ? 'bg-red-soft' : /baik/i.test(m) ? 'bg-teal-soft' : 'bg-cream'; };
    var hari7 = [];
    for (var i = 6; i >= 0; i--) {
      var h = new Date(d.kini); h.setDate(h.getDate() - i);
      var hariIni = p.mood.filter(function (m) { return selisihHari(h, tgl(m.waktu)) === 0; });
      hari7.push({ h: h, mood: hariIni.length ? hariIni[hariIni.length - 1].mood : '' });
    }
    isi.innerHTML = bannerContoh() +
      '<div class="grid lg:grid-cols-[400px_1fr] gap-5 items-start"><div class="flex flex-col gap-5">' +
      kartu('<h2 class="text-lg font-extrabold pb-3">Biodata &amp; pretest</h2><dl class="flex flex-col gap-2.5">' +
        baris('Jenis kelamin', b.jenis_kelamin) + baris('Usia', b.usia) + baris('Nomor HP', p.telepon) + baris('Pejuang kanker sejak', b.pejuang_sejak) + baris('Alamat', b.alamat) +
        baris('Jenis kanker', b.jenis_kanker) + baris('Stadium', b.stadium) + baris('Siklus kemoterapi', p.siklus ? 'Ke-' + p.siklus : '') + baris('Fatigue saat pretest', fatigue) +
        baris('Pernah dapat info manajemen kelelahan', b.pernah_dapat_info) + baris('Sumber informasi', [b.sumber_info, b.sumber_lain].filter(Boolean).join(', ')) + '</dl>' +
        (b.id_pasien ? '' : '<p class="pt-3 text-sm text-red">Pasien belum mengisi biodata.</p>')) +
      kartu('<h2 class="text-lg font-extrabold pb-3">Riwayat login</h2>' + (login.length ? '<ul class="flex flex-col gap-2.5 text-sm">' + login.map(function (l) { return '<li>' + esc(relatifLog(l.waktu, d.kini)) + '</li>'; }).join('') + '</ul>' : '<p class="text-sm text-ink-2">Belum ada riwayat login.</p>')) +
      '</div><div class="flex flex-col gap-5">' +
      kartu('<h2 class="text-lg font-extrabold pb-3">Progres modul (' + p.jumlahSelesai + ' dari 3)</h2><div class="flex flex-col gap-3">' + p.modul.map(function (m) {
        var g = gaya[m.status];
        return '<div class="bg-paper rounded-[14px] px-3.5 py-3 flex items-center gap-3"><span class="size-8 rounded-[10px] flex items-center justify-center text-sm font-extrabold ' + g[2] + '">' + m.modul + '</span>' +
          '<span class="flex-1 min-w-0 text-[15px] font-semibold">Modul ' + m.modul + '. ' + MODUL[m.modul - 1] + '</span>' +
          '<span class="rounded-lg px-2 py-1 text-xs font-bold ' + g[1] + '">' + g[0] + '</span><span class="w-[86px] text-right text-xs text-ink-2">' + (m.status === 'selesai' && m.waktu ? tglPendek(m.waktu) + ', ' + jam(m.waktu) : '—') + '</span></div>';
      }).join('') + '</div>') +
      kartu('<h2 class="text-lg font-extrabold pb-3">Nilai kuis mingguan</h2><div class="grid sm:grid-cols-3 gap-3">' + p.kuis.map(function (k) {
        return '<div class="' + warnaKuis(k) + ' rounded-[16px] px-4 py-3.5 flex flex-col gap-1"><p class="text-[13px] font-semibold">Minggu ' + k.n + ' · ' + KUIS[k.n - 1] + '</p>' +
          '<p class="text-[26px] font-extrabold">' + (k.ada ? k.nilai + ' /100' : k.terbuka ? '0 /100' : '—') + '</p>' +
          '<p class="text-xs ' + (k.ada ? 'text-ink-2' : k.terbuka ? 'text-orange-dark' : 'text-ink-2') + '">' + (k.ada ? 'Selesai · ' + tglPendek(k.waktu) : k.terbuka ? 'Belum dikerjakan' : 'Terkunci') + '</p></div>';
      }).join('') + '</div>') +
      kartu('<h2 class="text-lg font-extrabold pb-3">Mood 7 hari terakhir</h2><div class="grid grid-cols-7 gap-2">' + hari7.map(function (x) {
        return '<div class="' + (x.mood ? moodWarna(x.mood) : 'bg-cream') + ' rounded-xl px-1 py-2 text-center"><p class="text-xs text-ink-2">' + HARI[x.h.getDay()] + '</p><p class="text-xs font-bold leading-tight">' + esc(x.mood || '–') + '</p></div>';
      }).join('') + '</div>') +
      '<div>' + tombolUnduh('data-unduh', 'Unduh data pasien', true) + '</div></div></div>';

    isi.querySelector('[data-unduh]').addEventListener('click', function () {
      var r = [['Nama', p.nama], ['Nomor HP', p.telepon]];
      ['usia', 'jenis_kelamin', 'alamat', 'pejuang_sejak', 'jenis_kanker', 'stadium', 'siklus_kemoterapi', 'fatigue_pretest', 'pernah_dapat_info', 'sumber_info', 'sumber_lain'].forEach(function (k) { r.push([k.replace(/_/g, ' '), b[k]]); });
      p.modul.forEach(function (m) { r.push(['Modul ' + m.modul, gaya[m.status][0] + (m.waktu ? ' · ' + m.waktu.toLocaleString('id-ID') : '')]); });
      p.kuis.forEach(function (k) { r.push(['Kuis ' + k.n, k.ada ? k.nilai : k.terbuka ? 'Belum' : 'Terkunci']); });
      p.mood.forEach(function (m) { r.push(['Mood ' + tgl(m.waktu).toLocaleString('id-ID'), m.mood]); });
      p.login.forEach(function (l) { r.push(['Login', tgl(l.waktu).toLocaleString('id-ID')]); });
      unduhCsv('faticare-' + p.nama.toLowerCase().replace(/[^a-z0-9]+/g, '-') + '.csv', ['Data', 'Nilai'], r);
    });
  };

  HALAMAN.kuis = function (d, isi) {
    var pilihan = Number(new URLSearchParams(location.search).get('minggu')) || Math.max(1, Math.min(d.mingguAktif, 3));
    function render(n) {
      var total = d.pasien.length;
      var sudah = d.pasien.filter(function (p) { return p.kuis[n - 1].ada; });
      var nilai = sudah.map(function (p) { return p.kuis[n - 1].nilai; });
      var maks = nilai.length ? Math.max.apply(null, nilai) : null, min = nilai.length ? Math.min.apply(null, nilai) : null;
      var rata = nilai.length ? Math.round(nilai.reduce(function (a, b) { return a + b; }, 0) / nilai.length) : null;
      var tab = [1, 2, 3].map(function (m) {
        var kunci = m > d.mingguAktif && !d.pasien.some(function (p) { return p.kuis[m - 1].ada; });
        var on = m === n;
        return '<button type="button" data-tab="' + m + '"' + (kunci ? ' disabled' : '') + ' class="h-10 px-[18px] rounded-full text-sm font-bold transition ' +
          (on ? 'bg-teal-soft text-teal-dark border-2 border-teal' : kunci ? 'bg-white text-abu' : 'bg-white text-ink hover:bg-cream') + '">Minggu ' + m + ' · ' + KUIS[m - 1] + (kunci ? ' <span class="ml-1 text-xs font-medium">Terkunci</span>' : '') + '</button>';
      }).join('');
      // Soal yang paling sering salah (Minggu 1 & 2 dicatat per soal)
      var stat = {};
      sudah.forEach(function (p) {
        var ps = p.kuis[n - 1].perSoal || {};
        Object.keys(ps).forEach(function (s) { stat[s] = stat[s] || { b: 0, t: 0 }; stat[s].t++; if (ps[s].benar === 'Ya') stat[s].b++; });
      });
      var soal = Object.keys(stat).map(function (s) { return { s: s, p: Math.round(stat[s].b / stat[s].t * 100) }; }).sort(function (a, b) { return a.p - b.p; }).slice(0, 4);
      isi.innerHTML = bannerContoh() + '<div class="flex flex-wrap gap-2">' + tab + '</div>' +
        '<div class="grid grid-cols-2 xl:grid-cols-4 gap-4">' +
        kartuStat('bg-teal-soft', 'Dikerjakan', sudah.length + ' / ' + total, 'pasien') +
        kartuStat('bg-lavender-soft', 'Rata-rata nilai', (rata === null ? '–' : rata) + ' / 100', 'Kuis ' + n) +
        kartuStat('bg-[#feeee8]', 'Nilai tertinggi', maks === null ? '–' : maks, nilai.filter(function (v) { return v === maks; }).length + ' pasien') +
        kartuStat('bg-red-soft', 'Nilai terendah', min === null ? '–' : min, nilai.filter(function (v) { return v === min; }).length + ' pasien') + '</div>' +
        '<div class="grid xl:grid-cols-[1fr_380px] gap-5 items-start">' +
        kartu('<div class="flex items-center justify-between gap-4 pb-2"><h2 class="text-lg font-extrabold">Nilai per pasien · Minggu ' + n + '</h2>' + tombolUnduh('data-unduh') + '</div>' +
          tabel([{ t: 'Pasien' }, { t: 'Tanggal' }, { t: 'Benar' }, { t: 'Nilai' }, { t: 'Soal salah' }, { t: '', c: 'text-right' }],
            sudah.map(function (p) {
              var k = p.kuis[n - 1];
              return ['<span class="font-semibold">' + esc(p.nama) + '</span>', tglPendek(k.waktu) + ', ' + jam(k.waktu), k.benar + '/' + JUMLAH_SOAL[n - 1],
                '<span class="' + (k.nilai < 70 ? 'text-red' : '') + '">' + k.nilai + '</span>', esc(k.salah && k.salah.length ? k.salah.join(', ') : '—'), linkDetail(p.id)];
            }), 'Belum ada pasien yang mengerjakan kuis ini.', 'min-w-[520px]')) +
        kartu('<h2 class="text-lg font-extrabold pb-3">Soal yang paling sering salah</h2>' + (soal.length ? '<div class="flex flex-col gap-3.5">' + soal.map(function (x) {
          var merah = x.p < 70;
          return '<div class="flex flex-col gap-1.5"><div class="flex justify-between gap-3 text-sm"><span class="font-semibold">' + esc(x.s) + '</span><span class="shrink-0 text-xs font-bold ' + (merah ? 'text-red' : 'text-teal-dark') + '">' + x.p + '% benar</span></div>' +
            '<div class="h-2 rounded bg-cream overflow-hidden"><div class="h-full rounded ' + (merah ? 'bg-red' : 'bg-teal') + '" style="width:' + x.p + '%"></div></div></div>';
        }).join('') + '<p class="text-xs text-ink-2">Gunakan data ini untuk menentukan materi yang perlu diulas bersama pasien.</p></div>' : '<p class="text-sm text-ink-2">' + (n === 3 ? 'Kuis menjodohkan dicatat sebagai skor total, tanpa rincian per soal.' : 'Belum ada jawaban.') + '</p>')) + '</div>';
      isi.querySelectorAll('[data-tab]').forEach(function (t) {
        t.addEventListener('click', function () { history.replaceState(null, '', '?minggu=' + t.dataset.tab); render(Number(t.dataset.tab)); });
      });
      isi.querySelector('[data-unduh]').addEventListener('click', function () {
        unduhCsv('faticare-kuis-minggu-' + n + '.csv', ['Pasien', 'Tanggal', 'Benar', 'Nilai', 'Soal salah'],
          sudah.map(function (p) { var k = p.kuis[n - 1]; return [p.nama, k.waktu.toLocaleString('id-ID'), k.benar + '/' + JUMLAH_SOAL[n - 1], k.nilai, (k.salah || []).join(', ')]; }));
      });
    }
    render(pilihan);
  };

  HALAMAN.jadwal = function (d, isi) {
    var aturan = {};
    NOTIF.forEach(function (n) { var v = d.pengaturan[n[0]]; aturan[n[0]] = v === undefined || v === '' ? n[3] : v === 'ya' || v === true; });
    function tambahHari(t, n) { var x = new Date(t); x.setDate(x.getDate() + n); return x; }
    function rentang(a, b) { return a.getMonth() === b.getMonth() ? a.getDate() + '–' + b.getDate() + ' ' + BULAN[b.getMonth()] : tglPendek(a) + ' – ' + tglPendek(b); }
    var mulai = d.mulai, total = d.pasien.length;
    var minggu = [1, 2, 3].map(function (m) {
      var a = tambahHari(mulai, (m - 1) * 7), b = tambahHari(mulai, m * 7 - 1);
      var st = m < d.mingguAktif || (m === d.mingguAktif && d.hariKe > 21) ? ['Selesai', 'bg-teal-soft', 'text-teal-dark'] : m === d.mingguAktif ? ['Berjalan', 'bg-lavender-soft', 'text-orange-dark'] : ['Akan datang', 'bg-cream', 'text-ink-2'];
      return '<div class="' + st[1] + ' rounded-[20px] px-[18px] py-4 flex flex-col gap-2"><div class="flex justify-between gap-2"><p class="text-lg font-extrabold">Minggu ' + m + '</p><p class="text-[13px] font-bold ' + st[2] + '">' + st[0] + '</p></div>' +
        '<p class="text-sm">' + rentang(a, b) + '</p><ul class="text-sm flex flex-col gap-1"><li>• Modul ' + m + ' dibuka hari ke-' + ((m - 1) * 7 + 1) + '</li><li>• Kuis ' + m + ' dibuka hari ke-' + (m * 7) + '</li></ul></div>';
    }).join('');
    // Notifikasi yang dijadwalkan sistem (sudah lewat), terbaru di atas
    var kejadian = [];
    for (var m = 1; m <= 3; m++) {
      var buka = tambahHari(mulai, (m - 1) * 7); buka.setHours(8, 0, 0, 0);
      var kuis = tambahHari(mulai, m * 7 - 1); kuis.setHours(8, 0, 0, 0);
      if (aturan.notif_modul_baru) kejadian.push({ w: buka, t: 'Modul ' + m + ' sudah bisa dibaca', k: 'Ke ' + total + ' pasien' });
      if (aturan.notif_kuis_akhir) kejadian.push({ w: kuis, t: 'Kuis Minggu ' + m + ' sudah dibuka', k: 'Ke ' + total + ' pasien' });
      if (aturan.notif_kuis_belum) { var ing = tambahHari(kuis, 2); kejadian.push({ w: ing, t: 'Pengingat Kuis Minggu ' + m + ' belum dikerjakan', k: 'Ke ' + d.pasien.filter(function (p) { return !p.kuis[m - 1].ada; }).length + ' pasien' }); }
    }
    if (aturan.notif_tidak_login) d.pasien.forEach(function (p) {
      if (p.tidakLogin >= 3 && p.tidakLogin < 99) { var w = tambahHari(p.loginTerakhir, 3); w.setHours(9, 0, 0, 0); kejadian.push({ w: w, t: p.nama + ' tidak login ' + p.tidakLogin + ' hari', k: 'Ke admin' }); }
    });
    kejadian = kejadian.filter(function (k) { return k.w <= d.kini; }).sort(function (a, b) { return b.w - a.w; }).slice(0, 6);

    isi.innerHTML = bannerContoh() +
      kartu('<div class="flex items-start justify-between gap-4"><div class="flex flex-col gap-2"><h2 class="text-xl font-extrabold">Jadwal intervensi 3 minggu</h2>' +
        '<p class="text-[13px] text-ink-2">Tanggal mulai kelompok: ' + mulai.getDate() + ' ' + BULAN_PANJANG[mulai.getMonth()] + ' ' + mulai.getFullYear() + ' · ' + total + ' pasien</p></div>' +
        '<button type="button" data-ubah class="shrink-0 h-9 px-4 rounded-xl border border-line bg-white flex items-center gap-2 text-[13px] font-bold text-teal-dark hover:bg-teal-soft transition">' + ikon('jadwal', 16) + 'Ubah tanggal mulai</button></div>' +
        '<form data-form-mulai style="display:none" class="mt-3 flex flex-wrap items-center gap-2"><label class="text-sm font-semibold" for="tgl-mulai">Tanggal mulai baru</label><input id="tgl-mulai" type="date" required class="h-10 px-3 rounded-xl border-2 border-line text-sm outline-none focus:border-teal" />' +
        '<button type="submit" class="h-10 px-4 rounded-xl bg-teal text-white text-sm font-bold">Simpan</button><button type="button" data-batal class="h-10 px-4 rounded-xl border border-line text-sm font-bold">Batal</button><span data-pesan class="text-sm"></span></form>' +
        '<div class="mt-4 grid md:grid-cols-3 gap-4">' + minggu + '</div>') +
      '<div class="grid xl:grid-cols-[1fr_420px] gap-5 items-start">' +
      kartu('<h2 class="text-xl font-extrabold pb-3">Notifikasi otomatis</h2><div class="flex flex-col gap-3">' + NOTIF.map(function (n) {
        return '<label class="bg-paper rounded-[14px] px-3.5 py-3 flex items-center gap-4 cursor-pointer"><span class="flex-1 min-w-0 flex flex-col gap-0.5"><span class="text-sm font-semibold">' + n[1] + '</span><span class="text-xs text-ink-2">' + n[2] + '</span></span>' +
          '<input type="checkbox" data-notif="' + n[0] + '" class="peer sr-only"' + (aturan[n[0]] ? ' checked' : '') + ' />' +
          '<span class="relative shrink-0 w-11 h-6 rounded-full bg-line peer-checked:bg-teal transition after:content-[\'\'] after:absolute after:top-0.5 after:left-0.5 after:size-5 after:rounded-full after:bg-white after:shadow after:transition peer-checked:after:translate-x-5 peer-focus-visible:outline peer-focus-visible:outline-2 peer-focus-visible:outline-teal-dark"></span></label>';
      }).join('') + '</div><p class="pt-3 text-xs text-ink-2">Pengaturan disimpan ke tab Pengaturan di Google Sheets.</p>') +
      kartu('<h2 class="text-xl font-extrabold pb-3">Notifikasi terkirim</h2>' + (kejadian.length ? '<ul class="flex flex-col gap-3">' + kejadian.map(function (k) {
        return '<li class="flex flex-col"><span class="text-[13px] font-bold text-teal-dark">' + tglPendek(k.w) + ' ' + jamTitik(k.w) + '</span><span class="text-sm font-semibold">' + esc(k.t) + '</span><span class="text-xs text-ink-2">' + esc(k.k) + '</span></li>';
      }).join('') + '</ul>' : '<p class="text-sm text-ink-2">Belum ada notifikasi.</p>')) + '</div>';

    var form = isi.querySelector('[data-form-mulai]'), input = form.querySelector('input'), pesan = form.querySelector('[data-pesan]');
    var iso = function (t) { return t.getFullYear() + '-' + String(t.getMonth() + 1).padStart(2, '0') + '-' + String(t.getDate()).padStart(2, '0'); };
    isi.querySelector('[data-ubah]').addEventListener('click', function () { form.style.display = ''; input.value = iso(mulai); input.focus(); });
    form.querySelector('[data-batal]').addEventListener('click', function () { form.style.display = 'none'; });
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      simpan({ tanggal_mulai: input.value }, pesan).then(function () { d.raw.pengaturan.tanggal_mulai = input.value + 'T00:00:00'; mulaiUlang(d.raw); });
    });
    isi.querySelectorAll('[data-notif]').forEach(function (cb) {
      cb.addEventListener('change', function () {
        var data = {}; data[cb.dataset.notif] = cb.checked;
        simpan(data).then(function () { d.raw.pengaturan[cb.dataset.notif] = cb.checked ? 'ya' : 'tidak'; mulaiUlang(d.raw); })
          .catch(function () { cb.checked = !cb.checked; });
      });
    });
  };

  function simpan(data, pesan) {
    if (!URL) { if (pesan) pesan.textContent = ''; toast('Mode contoh: perubahan tidak disimpan.'); return Promise.resolve(); }
    if (pesan) pesan.textContent = 'Menyimpan…';
    return kirim('simpanPengaturan', data).then(function () { toast('Tersimpan'); }).catch(function (err) {
      if (pesan) pesan.textContent = err.pesan || 'Gagal menyimpan.'; else toast(err.pesan || 'Gagal menyimpan.');
      throw err;
    });
  }

  function toast(teks) {
    var t = document.querySelector('[data-toast]');
    if (!t) {
      t = document.createElement('div'); t.setAttribute('data-toast', ''); t.setAttribute('role', 'status');
      t.className = 'fixed left-1/2 bottom-8 -translate-x-1/2 z-50 px-5 py-3 rounded-2xl bg-ink text-white text-sm font-bold shadow-lg transition-opacity duration-300 opacity-0 pointer-events-none';
      document.body.appendChild(t);
    }
    t.textContent = teks; t.classList.remove('opacity-0');
    clearTimeout(t._t); t._t = setTimeout(function () { t.classList.add('opacity-0'); }, 2400);
  }

  // ---------- Mulai ----------
  var JUDUL = {
    pantau: ['Pemantauan pasien', 'Intervensi 3 minggu · data login, progres modul, mood, dan kuis tercatat otomatis'],
    pasien: ['Daftar pasien', 'Biodata pasien yang terdaftar di FatiCare beserta data pretest.'],
    detail: ['Detail pasien', ''],
    kuis: ['Hasil kuis mingguan', 'Nilai tiap minggu tersimpan sebagai riwayat dan tidak tertimpa kuis berikutnya.'],
    jadwal: ['Jadwal & notifikasi', 'Atur kapan modul dan kuis terbuka, serta notifikasi yang dikirim ke pasien.']
  };
  var halaman, isiEl;
  function mulaiUlang(raw) {
    var aktif = halaman === 'detail' ? 'pasien' : halaman;
    var sub = document.querySelector('[data-sub]') ? document.querySelector('[data-sub]').textContent : JUDUL[halaman][1];
    isiEl = kerangka(aktif, JUDUL[halaman][0], sub);
    HALAMAN[halaman](olah(raw), isiEl);
  }

  function mulai() {
    halaman = document.body.dataset.halaman;
    if (halaman === 'masuk') return halamanMasuk();
    if (URL && !sesi()) { location.replace((window.FatiTautan || String)('admin-masuk')); return; }
    isiEl = kerangka(halaman === 'detail' ? 'pasien' : halaman, JUDUL[halaman][0], JUDUL[halaman][1]);
    var lama = setTimeout(function () {
      var m = isiEl.querySelector('p, div'); if (m && /Memuat/.test(isiEl.textContent)) isiEl.firstChild.textContent = 'Memuat data… (server Google kadang butuh 10–20 detik saat pertama dibuka)';
    }, 6000);
    (URL ? kirim('adminData') : Promise.resolve(dataContoh())).then(function (raw) {
      clearTimeout(lama);
      HALAMAN[halaman](olah(raw), isiEl);
    }).catch(function (err) {
      clearTimeout(lama);
      console.error(err);
      isiEl.innerHTML = kartu('<p class="text-red font-semibold">' + esc((err && err.pesan) || 'Data tidak bisa dimuat. ' + ((err && err.message) || '')) + '</p>' +
        '<button type="button" onclick="location.reload()" class="mt-3 h-10 px-4 rounded-xl bg-teal text-white text-sm font-bold">Coba lagi</button>');
    });
  }

  function halamanMasuk() {
    var form = document.querySelector('[data-form-admin]');
    var pesan = form.querySelector('[data-pesan]');
    if (!URL) pesan.innerHTML = '<span class="text-ink-2">Database belum dihubungkan. <a href="admin" class="font-bold text-teal-dark underline">Lihat mode contoh</a></span>';
    if (URL && sesi()) location.replace((window.FatiTautan || String)('admin'));
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      if (!URL) { location.href = (window.FatiTautan || String)('admin'); return; }
      var tombol = form.querySelector('[type=submit]');
      tombol.disabled = true; tombol.textContent = 'Memeriksa…'; pesan.textContent = '';
      kirim('masukAdmin', { username: form.username.value, sandi: form.sandi.value }).then(function (res) {
        localStorage.setItem(KUNCI, JSON.stringify({ token: res.token, admin: res.admin }));
        location.href = (window.FatiTautan || String)('admin');
      }).catch(function (err) {
        tombol.disabled = false; tombol.textContent = 'Masuk';
        pesan.innerHTML = '<span class="text-red">' + esc(err.pesan || 'Gagal masuk.') + '</span>';
      });
    });
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', mulai);
  else mulai();
})();
