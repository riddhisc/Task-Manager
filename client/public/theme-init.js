// Applies the saved theme before first paint to avoid a light/dark flash.
// (A separate file, not inline, so it works with the server's Content-Security-Policy.)
try {
  var t = localStorage.getItem('taskme-theme');
  if (!t) t = window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
  document.documentElement.classList.toggle('dark', t === 'dark');
} catch (e) {}
