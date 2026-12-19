// FatiCare ↔ Google Sheets (lewat Google Apps Script Web App).
// Wajib dimuat SETELAH assets/js/config.js.
//
// Yang ditangani otomatis di setiap halaman:
//   form[data-api="daftar"|"masuk"]  → buat akun / masuk, simpan sesi, lalu buka action form
//   form[data-api="biodata"]         → isi otomatis dari Sheet & simpan ke tab Biodata
//   [data-pasien="nama"|"sapaan"|"ringkas"], [data-bio="kolom"] → diisi data pasien
//   [data-skala-mood] (klik emotikon) → simpan ke tab Mood
//   a[data-keluar]                   → hapus sesi
// Halaman kuis memanggil FatiAPI.simpanKuis({...}) sendiri.
(function () {
  var KUNCI_SESI = 'faticare_sesi';
  var URL = (window.FATICARE_API_URL || '').trim();

  function sesi() {
    try { return JSON.parse(localStorage.getItem(KUNCI_SESI)) || null; } catch (e) { return null; }
  }
  function simpanSesi(s) { localStorage.setItem(KUNCI_SESI, JSON.stringify(s)); }
  function hapusSesi() { localStorage.removeItem(KUNCI_SESI); }

  function kirim(aksi, data) {
    if (!URL) return Promise.reject({ offline: true, pesan: 'Database belum dihubungkan (FATICARE_API_URL kosong).' });
    var s = sesi();
    return fetch(URL, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify({ aksi: aksi, data: data || {}, token: s && s.token })
    })
      .then(function (r) { return r.json(); })
      .catch(function () { throw { pesan: 'Tidak bisa terhubung ke server. Periksa koneksi internet Anda.' }; })
      .then(function (res) {
        if (res && res.perluMasuk) hapusSesi();
        if (!res || !res.ok) throw res || { pesan: 'Terjadi kesalahan.' };
        return res;
      });
  }

  // ---------- Umum: pesan & status tombol ----------
  function pesanForm(form, teks, jenis) {
    var el = form.querySelector('[data-api-pesan]');
    if (!el) {
      el = document.createElement('p');
      el.setAttribute('data-api-pesan', '');
      el.setAttribute('role', 'alert');
      var tombol = form.querySelector('[type="submit"]');
      (tombol ? tombol.parentNode : form).insertBefore(el, tombol || null);
    }
    el.className = 'rounded-xl px-3.5 py-2.5 text-sm font-semibold ' +
      (jenis === 'ok' ? 'bg-teal-soft text-teal-dark' : 'bg-red-soft text-red-dark');
    el.textContent = teks;
    el.hidden = !teks;
  }
  function sibuk(form, ya, teksSibuk) {
    var tombol = form.querySelector('[type="submit"]');
    if (!tombol) return;
    if (ya) { tombol.dataset.teksAsli = tombol.innerHTML; tombol.textContent = teksSibuk || 'Menyimpan…'; }
    else if (tombol.dataset.teksAsli) tombol.innerHTML = tombol.dataset.teksAsli;
    tombol.disabled = ya;
    tombol.classList.toggle('opacity-60', ya);
  }
  function toast(teks) {
    var t = document.querySelector('[data-api-toast]');
    if (!t) {
      t = document.createElement('div');
      t.setAttribute('data-api-toast', '');
      t.setAttribute('role', 'status');
      t.className = 'fixed left-1/2 bottom-24 lg:bottom-8 -translate-x-1/2 z-[120] max-w-[90vw] px-5 py-3 rounded-2xl bg-ink text-white text-sm font-bold shadow-lg transition-opacity duration-300 opacity-0 pointer-events-none';
      document.body.appendChild(t);
    }
    t.textContent = teks;
    t.classList.remove('opacity-0');
    clearTimeout(t._t);
    t._t = setTimeout(function () { t.classList.add('opacity-0'); }, 2600);
  }

  // ---------- Biodata: baca & isi formulir ----------
  var PETA_BIO = {
    nama: 'nama', usia: 'usia', sejak: 'pejuang_sejak', kelamin: 'jenis_kelamin', alamat: 'alamat',
    kanker: 'jenis_kanker', stadium: 'stadium', siklus: 'siklus_kemoterapi', fatigue: 'fatigue_pretest',
    pernah_info: 'pernah_dapat_info', sumber: 'sumber_info', sumber_lain: 'sumber_lain'
  };

  function bacaForm(form) {
    var fd = new FormData(form), data = {};
    Object.keys(PETA_BIO).forEach(function (k) {
      data[k] = k === 'sumber' ? fd.getAll(k) : fd.get(k);
    });
    return data;
  }

  function isiForm(form, bio, pasien) {
    var nilai = {};
    Object.keys(PETA_BIO).forEach(function (k) { nilai[k] = bio ? bio[PETA_BIO[k]] : undefined; });
    if (!bio) {
      // Belum pernah mengisi: kosongkan contoh data desain, nama diambil dari akun.
      nilai = { nama: pasien && pasien.nama, usia: '', alamat: '' };
    }
    Object.keys(nilai).forEach(function (k) {
      var v = nilai[k];
      if (v === undefined || v === null) return;
      form.querySelectorAll('[name="' + k + '"]').forEach(function (el) {
        if (el.type === 'radio') el.checked = String(el.value) === String(v);
        else if (el.type === 'checkbox') el.checked = String(v).split(/\s*,\s*/).indexOf(el.value) > -1;
        else {
          el.value = v;
          if (el.type === 'range') el.dispatchEvent(new Event('input', { bubbles: true }));
        }
      });
    });
  }

  var cacheBio = null;
  function ambilBiodata() {
    if (!cacheBio) cacheBio = kirim('ambilBiodata').catch(function (e) { cacheBio = null; throw e; });
    return cacheBio;
  }

  // ---------- Isi tampilan dengan data pasien ----------
  function tampilkanPasien() {
    var s = sesi();
    if (!s || !s.pasien) return;
    function isi(bio) {
      var nama = (bio && bio.nama) || s.pasien.nama;
      var depan = String(nama).split(' ')[0];
      var gelar = bio && bio.jenis_kelamin === 'Perempuan' ? 'Ibu ' : bio && bio.jenis_kelamin === 'Laki-laki' ? 'Bapak ' : '';
      document.querySelectorAll('[data-pasien="nama"]').forEach(function (el) { el.textContent = nama; });
      document.querySelectorAll('[data-pasien="sapaan"]').forEach(function (el) { el.textContent = 'Selamat datang, ' + gelar + depan; });
      document.querySelectorAll('[data-pasien="ringkas"]').forEach(function (el) {
        var bagian = [];
        if (bio && bio.usia) bagian.push(bio.usia);
        if (bio && bio.pejuang_sejak) bagian.push('pejuang sejak ' + bio.pejuang_sejak);
        el.textContent = bagian.length ? bagian.join(el.dataset.pemisah || ', ') : 'Lengkapi biodata Anda';
      });
      var data = Object.assign({ telepon: s.pasien.telepon }, bio || {});
      if (data.fatigue_pretest !== undefined && data.fatigue_pretest !== '') data.fatigue_pretest = Number(data.fatigue_pretest).toFixed(2);
      document.querySelectorAll('[data-bio]').forEach(function (el) {
        var v = data[el.dataset.bio];
        el.textContent = v === undefined || v === '' ? '–' : v;
      });
    }
    isi(null);
    if (URL && document.querySelector('[data-pasien="ringkas"], [data-pasien="sapaan"], [data-bio]')) {
      ambilBiodata().then(function (res) { isi(res.biodata); }).catch(function () {});
    }
  }

  // ---------- Pemasangan per halaman ----------
  function pasang() {
    // Daftar & Masuk
    document.querySelectorAll('form[data-api="daftar"], form[data-api="masuk"]').forEach(function (form) {
      form.addEventListener('submit', function (e) {
        e.preventDefault();
        // Prototipe (database belum dihubungkan): langsung pindah halaman,
        // tanpa membawa isi form (termasuk kata sandi) ke alamat URL.
        if (!URL) { location.href = (window.FatiTautan || String)(form.getAttribute('action') || 'dashboard'); return; }
        var aksi = form.dataset.api, fd = new FormData(form);
        var data = { nama: fd.get('nama'), sandi: fd.get('sandi'), telepon: fd.get('telepon') };
        pesanForm(form, '');
        sibuk(form, true, aksi === 'daftar' ? 'Membuat akun…' : 'Memeriksa…');
        kirim(aksi, data).then(function (res) {
          simpanSesi({ token: res.token, pasien: res.pasien });
          location.href = (window.FatiTautan || String)(form.getAttribute('action') || 'dashboard');
        }).catch(function (err) {
          sibuk(form, false);
          pesanForm(form, err.pesan || 'Terjadi kesalahan.');
        });
      });
    });

    // Biodata (halaman HP & dialog desktop memakai fungsi yang sama)
    document.querySelectorAll('form[data-api="biodata"]').forEach(siapkanBiodata);

    // Mood hari ini
    document.querySelectorAll('[data-skala-mood]').forEach(function (grup) {
      grup.addEventListener('click', function (e) {
        var btn = e.target.closest('button[data-label]');
        if (!btn || !URL || !sesi()) return;
        clearTimeout(grup._t);
        grup._t = setTimeout(function () {
          kirim('simpanMood', { mood: btn.dataset.label })
            .then(function () { toast('Mood hari ini tersimpan'); })
            .catch(function (err) { toast(err.pesan || 'Mood belum tersimpan'); });
        }, 600);
      });
    });

    // Keluar
    document.querySelectorAll('a[data-keluar]').forEach(function (a) {
      a.addEventListener('click', hapusSesi);
    });

    tampilkanPasien();
  }

  function siapkanBiodata(form) {
    if (form.dataset.apiSiap) return;
    form.dataset.apiSiap = '1';
    if (URL && sesi()) {
      ambilBiodata().then(function (res) { isiForm(form, res.biodata, res.pasien); }).catch(function () {});
    }
    form.addEventListener('submit', function (e) {
      if (!URL) {
        // Prototipe: jangan kirim data pribadi lewat URL; dialog desktop menutup sendiri.
        if (!form.hasAttribute('data-biodata-form')) { e.preventDefault(); location.href = (window.FatiTautan || String)(form.getAttribute('action') || 'dashboard'); }
        return;
      }
      e.preventDefault();
      e.stopImmediatePropagation();
      if (!sesi()) { pesanForm(form, 'Silakan masuk terlebih dahulu agar biodata bisa disimpan.'); return; }
      pesanForm(form, '');
      sibuk(form, true);
      kirim('simpanBiodata', bacaForm(form)).then(function () {
        sibuk(form, false);
        cacheBio = null;
        tampilkanPasien();
        form.dispatchEvent(new CustomEvent('biodata-tersimpan'));
      }).catch(function (err) {
        sibuk(form, false);
        pesanForm(form, err.pesan || 'Biodata belum tersimpan.');
      });
    }, true);
  }

  window.FatiAPI = {
    aktif: !!URL,
    sesi: sesi,
    keluar: hapusSesi,
    kirim: kirim,
    toast: toast,
    siapkanBiodata: siapkanBiodata,
    catatModul: function (modul, status) {
      if (!URL || !sesi()) return Promise.resolve(null);
      return kirim('catatModul', { modul: modul, status: status || 'dibuka' }).catch(function () { return null; });
    },
    simpanKuis: function (data) {
      if (!URL || !sesi()) return Promise.resolve(null);
      return kirim('simpanKuis', data).catch(function () { return null; });
    }
  };

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', pasang);
  else pasang();
})();
