// Runs before the page draws, so the right colours show from the start
(function () {
  var saved = null; try { saved = localStorage.getItem('theme'); } catch (e) { /* storage is off */ }
  document.documentElement.dataset.theme = saved === 'dark' || saved === 'light' ? saved : matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
})();
