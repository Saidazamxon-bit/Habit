// Runs before the first paint so the chosen theme never flashes.
(function () {
  var t = 'dark';
  try { t = localStorage.getItem('habit.theme') || 'dark'; } catch (e) {}
  if (t === 'system') t = matchMedia('(prefers-color-scheme: light)').matches ? 'light' : 'dark';
  document.documentElement.dataset.theme = t;
})();
