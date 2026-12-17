// Konfigurasi Tailwind (Play CDN). Token diambil dari Figma Variables "Fati Care V2".
// Wajib dimuat SETELAH <script src="https://cdn.tailwindcss.com"></script>.
tailwind.config = {
  theme: {
    extend: {
      fontFamily: {
        sans: ['"Plus Jakarta Sans"', 'system-ui', 'sans-serif'],
      },
      colors: {
        // merek/*
        teal: '#03aed2',
        lavender: '#f8de22', // nama di Figma "lavender", warnanya kuning
        red: '#d12052',
        orange: '#f45b26',
        cream: '#f5f5f4',
        // netral/*
        white: '#ffffff',
        abu: '#b5afaa',
        line: '#e7e5e4',
        paper: '#fafaf9',
        ink: '#3b2416',
        'ink-2': '#6e5444',
        'teal-dark': '#02799a',
        'teal-soft': '#e6f7fb',
        'red-soft': '#fbe9ee',
        'red-dark': '#8e1236',
        'orange-dark': '#a8380f',
        'lavender-soft': '#fef9db',
        'lavender-light': '#fbeb7a',
        latar: '#fbecd9', // netral/latar-halaman
      },
    },
  },
};

// Skala tampilan Website (lihat .web-skala di assets/css/app.css).
// Lebar desain Figma 1440px: di layar lebih sempit, tampilan diperkecil sebanding
// (paling kecil 80%); di layar 1440px ke atas tetap ukuran asli.
(function () {
  var LEBAR_DESAIN = 1440, SKALA_MIN = 0.8;
  function atur() {
    var s = Math.min(1, Math.max(SKALA_MIN, window.innerWidth / LEBAR_DESAIN));
    document.documentElement.style.setProperty('--skala', s.toFixed(4));
  }
  atur();
  window.addEventListener('resize', atur);
})();
