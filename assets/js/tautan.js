// Alamat halaman tanpa ".html" (contoh: /dashboard, bukan /dashboard.html).
// Hosting seperti Netlify, Cloudflare Pages, dan Vercel otomatis membuka dashboard.html untuk /dashboard.
// Kalau file dibuka langsung dari folder (file://), ".html" ditambahkan lagi agar link tetap jalan.
// Dimuat di <head> setiap halaman, sebelum config.js.
(function () {
  var lokal = location.protocol === 'file:';

  // Ubah "dashboard#biodata" menjadi "dashboard.html#biodata" (hanya saat file://).
  function tautan(h) {
    if (!lokal || !h || /^(#|[a-z][a-z0-9+.-]*:|\/\/)/i.test(h)) return h;
    var m = h.match(/^([^?#]*)(.*)$/), jalur = m[1];
    if (jalur === '') return h;
    if (jalur === '.' || jalur === './') jalur = 'index.html';
    else if (/\/$/.test(jalur)) jalur += 'index.html';
    else if (!/\.[a-z0-9]+$/i.test(jalur)) jalur += '.html';
    return jalur + m[2];
  }
  window.FatiTautan = tautan;

  if (lokal) {
    // Link yang diklik (termasuk yang dibuat lewat JavaScript) diperbaiki tepat sebelum dibuka.
    window.addEventListener('click', function (e) {
      var a = e.target.closest && e.target.closest('a[href]');
      if (a) a.setAttribute('href', tautan(a.getAttribute('href')));
    }, true);
    document.addEventListener('submit', function (e) {
      var f = e.target;
      if (f.getAttribute && f.getAttribute('action')) f.setAttribute('action', tautan(f.getAttribute('action')));
    }, true);
    return;
  }

  // Alamat lama yang masih ber-.html dirapikan di address bar (tanpa memuat ulang halaman).
  if (/\.html$/.test(location.pathname) && history.replaceState) {
    history.replaceState(history.state, '', location.pathname.replace(/(index)?\.html$/, '') + location.search + location.hash);
  }
})();
