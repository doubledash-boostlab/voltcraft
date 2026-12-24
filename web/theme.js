// Pasang tema sebelum halaman digambar: 'light', 'dark' (bawaan), atau 'system' (ikut perangkat).
(() => {
  const light = matchMedia('(prefers-color-scheme: light)');
  window.applyTheme = () => {
    const choice = localStorage.getItem('vc_theme') || 'dark';
    document.documentElement.dataset.theme = choice === 'system' ? (light.matches ? 'light' : 'dark') : choice;
  };
  light.addEventListener('change', window.applyTheme);
  addEventListener('storage', window.applyTheme);
  window.applyTheme();
})();
